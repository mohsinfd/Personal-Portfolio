CREATE TYPE "ListingOwnershipVerificationStatus" AS ENUM ('VERIFIED', 'STALE', 'ASSET_NOT_FOUND', 'ASSET_MISMATCH', 'NOT_TRADABLE', 'INVENTORY_PRIVATE', 'PROVIDER_ERROR');

CREATE TYPE "ListingOwnershipVerificationTrigger" AS ENUM ('LISTING_CREATED', 'SELLER_REFRESH', 'ADMIN_REFRESH', 'DEAL_OPEN', 'PAYMENT_REVEAL', 'STALE_SWEEP');

ALTER TABLE "Listing"
ADD COLUMN "ownershipVerificationStatus" "ListingOwnershipVerificationStatus" NOT NULL DEFAULT 'VERIFIED',
ADD COLUMN "ownershipVerificationFailureReason" TEXT,
ADD COLUMN "ownershipVerificationSource" TEXT DEFAULT 'steam-public';

CREATE TABLE "ListingOwnershipVerification" (
  "id" TEXT NOT NULL,
  "listingId" TEXT NOT NULL,
  "trigger" "ListingOwnershipVerificationTrigger" NOT NULL,
  "status" "ListingOwnershipVerificationStatus" NOT NULL,
  "source" TEXT NOT NULL,
  "expectedAssetId" TEXT NOT NULL,
  "observedAssetId" TEXT,
  "failureReason" TEXT,
  "actorSteamId64" TEXT,
  "checkedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "ListingOwnershipVerification_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "ListingOwnershipVerification_listingId_checkedAt_idx" ON "ListingOwnershipVerification"("listingId", "checkedAt");
CREATE INDEX "ListingOwnershipVerification_status_checkedAt_idx" ON "ListingOwnershipVerification"("status", "checkedAt");

ALTER TABLE "ListingOwnershipVerification"
ADD CONSTRAINT "ListingOwnershipVerification_listingId_fkey"
FOREIGN KEY ("listingId") REFERENCES "Listing"("id") ON DELETE CASCADE ON UPDATE CASCADE;

INSERT INTO "ListingOwnershipVerification" (
  "id",
  "listingId",
  "trigger",
  "status",
  "source",
  "expectedAssetId",
  "observedAssetId",
  "checkedAt"
)
SELECT
  md5(random()::text || clock_timestamp()::text || "id"),
  "id",
  'LISTING_CREATED'::"ListingOwnershipVerificationTrigger",
  'VERIFIED'::"ListingOwnershipVerificationStatus",
  COALESCE("ownershipVerificationSource", 'steam-public'),
  "assetId",
  "assetId",
  "ownershipVerifiedAt"
FROM "Listing";
