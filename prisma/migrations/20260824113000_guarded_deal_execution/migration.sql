ALTER TYPE "ListingStatus" ADD VALUE IF NOT EXISTS 'RESERVED';
ALTER TYPE "ListingOfferStatus" ADD VALUE IF NOT EXISTS 'CLOSED_LISTING_RESERVED';
ALTER TYPE "ListingOwnershipVerificationTrigger" ADD VALUE IF NOT EXISTS 'TRADE_HANDOFF';
ALTER TYPE "ListingOwnershipVerificationTrigger" ADD VALUE IF NOT EXISTS 'BUYER_RECEIPT';
ALTER TYPE "DealStatus" ADD VALUE IF NOT EXISTS 'PAYMENT_PROOF_REJECTED';

ALTER TABLE "Listing"
ADD COLUMN "reservedByDealId" TEXT,
ADD COLUMN "reservationExpiresAt" TIMESTAMP(3);

ALTER TABLE "Deal"
ADD COLUMN "expectedAssetId" TEXT,
ADD COLUMN "reservationExpiresAt" TIMESTAMP(3),
ADD COLUMN "reservationReleasedAt" TIMESTAMP(3),
ADD COLUMN "cancelledAt" TIMESTAMP(3),
ADD COLUMN "cancelledByUserId" TEXT,
ADD COLUMN "cancellationReason" TEXT,
ADD COLUMN "tradeOfferUrl" TEXT,
ADD COLUMN "tradeOfferId" TEXT,
ADD COLUMN "tradeSubmittedAssetId" TEXT,
ADD COLUMN "receivedAssetId" TEXT,
ADD COLUMN "rollbackReportedAt" TIMESTAMP(3),
ADD COLUMN "rollbackReportedByUserId" TEXT,
ADD COLUMN "rollbackReason" TEXT;

UPDATE "Deal" AS deal
SET "expectedAssetId" = listing."assetId"
FROM "Listing" AS listing
WHERE listing."id" = deal."listingId";

ALTER TABLE "Deal" ALTER COLUMN "expectedAssetId" SET NOT NULL;

WITH ranked_live_deals AS (
  SELECT
    deal."id",
    deal."status",
    ROW_NUMBER() OVER (
      PARTITION BY deal."listingId"
      ORDER BY deal."updatedAt" DESC, deal."createdAt" DESC, deal."id" DESC
    ) AS reservation_rank
  FROM "Deal" AS deal
  WHERE deal."status" NOT IN ('FINALIZED', 'CANCELLED')
)
INSERT INTO "DealEvent" ("id", "dealId", "type", "fromStatus", "toStatus", "note", "createdAt")
SELECT
  gen_random_uuid()::text,
  ranked."id",
  'MIGRATION_CONFLICT_CANCELLED',
  ranked."status",
  'CANCELLED',
  'Migration repair cancelled a competing legacy room so one exact asset has one reservation.',
  CURRENT_TIMESTAMP
FROM ranked_live_deals AS ranked
WHERE ranked.reservation_rank > 1;

WITH ranked_live_deals AS (
  SELECT
    deal."id",
    ROW_NUMBER() OVER (
      PARTITION BY deal."listingId"
      ORDER BY deal."updatedAt" DESC, deal."createdAt" DESC, deal."id" DESC
    ) AS reservation_rank
  FROM "Deal" AS deal
  WHERE deal."status" NOT IN ('FINALIZED', 'CANCELLED')
)
UPDATE "Deal" AS deal
SET
  "status" = 'CANCELLED',
  "cancelledAt" = CURRENT_TIMESTAMP,
  "cancellationReason" = 'Migration repair: competing legacy room did not retain the exact-asset reservation.',
  "reservationReleasedAt" = CURRENT_TIMESTAMP
FROM ranked_live_deals AS ranked
WHERE deal."id" = ranked."id" AND ranked.reservation_rank > 1;

WITH reservation_winners AS (
  SELECT DISTINCT ON (deal."listingId")
    deal."id",
    deal."listingId",
    deal."status"
  FROM "Deal" AS deal
  WHERE deal."status" NOT IN ('FINALIZED', 'CANCELLED')
  ORDER BY deal."listingId", deal."updatedAt" DESC, deal."createdAt" DESC, deal."id" DESC
)
UPDATE "Listing" AS listing
SET
  "status" = 'RESERVED',
  "reservedByDealId" = winner."id",
  "reservationExpiresAt" = CASE
    WHEN winner."status" IN ('CREATED', 'TERMS_CONFIRMED') THEN CURRENT_TIMESTAMP + INTERVAL '24 hours'
    WHEN winner."status" = 'RISK_ACCEPTED' THEN CURRENT_TIMESTAMP + INTERVAL '4 hours'
    ELSE NULL
  END
FROM reservation_winners AS winner
WHERE listing."id" = winner."listingId";

UPDATE "Deal" AS deal
SET "reservationExpiresAt" = listing."reservationExpiresAt"
FROM "Listing" AS listing
WHERE listing."reservedByDealId" = deal."id";

CREATE UNIQUE INDEX "Listing_reservedByDealId_key" ON "Listing"("reservedByDealId");
CREATE UNIQUE INDEX "Deal_active_listing_key"
ON "Deal"("listingId")
WHERE "status" NOT IN ('FINALIZED', 'CANCELLED');
CREATE INDEX "Listing_status_reservationExpiresAt_idx" ON "Listing"("status", "reservationExpiresAt");
CREATE INDEX "Deal_status_reservationExpiresAt_idx" ON "Deal"("status", "reservationExpiresAt");
