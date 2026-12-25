CREATE TYPE "ListingOfferStatus" AS ENUM (
    'OPEN',
    'AWAITING_BUYER',
    'REJECTED',
    'WITHDRAWN',
    'EXPIRED',
    'MANUAL_REVIEW',
    'CONVERTED'
);

CREATE TYPE "OfferActorRole" AS ENUM ('BUYER', 'SELLER', 'ADMIN', 'SYSTEM');

ALTER TYPE "ListingOwnershipVerificationTrigger" ADD VALUE IF NOT EXISTS 'OFFER_ACCEPT';

CREATE TABLE "ListingOffer" (
    "id" TEXT NOT NULL,
    "listingId" TEXT NOT NULL,
    "buyerId" TEXT NOT NULL,
    "sellerId" TEXT NOT NULL,
    "status" "ListingOfferStatus" NOT NULL DEFAULT 'OPEN',
    "currentAmountInr" INTEGER NOT NULL,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "dealId" TEXT,
    "acceptedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ListingOffer_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "ListingOfferEvent" (
    "id" TEXT NOT NULL,
    "offerId" TEXT NOT NULL,
    "actorUserId" TEXT,
    "actorRole" "OfferActorRole" NOT NULL,
    "type" TEXT NOT NULL,
    "fromStatus" "ListingOfferStatus",
    "toStatus" "ListingOfferStatus" NOT NULL,
    "amountInr" INTEGER,
    "note" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ListingOfferEvent_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "ListingOffer_dealId_key" ON "ListingOffer"("dealId");
CREATE INDEX "ListingOffer_buyerId_createdAt_idx" ON "ListingOffer"("buyerId", "createdAt");
CREATE INDEX "ListingOffer_sellerId_status_createdAt_idx" ON "ListingOffer"("sellerId", "status", "createdAt");
CREATE INDEX "ListingOffer_status_expiresAt_idx" ON "ListingOffer"("status", "expiresAt");
CREATE UNIQUE INDEX "ListingOffer_active_buyer_listing_key"
ON "ListingOffer"("buyerId", "listingId")
WHERE "status" IN ('OPEN', 'AWAITING_BUYER', 'MANUAL_REVIEW');
CREATE INDEX "ListingOfferEvent_offerId_createdAt_idx" ON "ListingOfferEvent"("offerId", "createdAt");

ALTER TABLE "ListingOffer" ADD CONSTRAINT "ListingOffer_listingId_fkey"
FOREIGN KEY ("listingId") REFERENCES "Listing"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "ListingOffer" ADD CONSTRAINT "ListingOffer_buyerId_fkey"
FOREIGN KEY ("buyerId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "ListingOffer" ADD CONSTRAINT "ListingOffer_sellerId_fkey"
FOREIGN KEY ("sellerId") REFERENCES "SellerProfile"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "ListingOffer" ADD CONSTRAINT "ListingOffer_dealId_fkey"
FOREIGN KEY ("dealId") REFERENCES "Deal"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "ListingOfferEvent" ADD CONSTRAINT "ListingOfferEvent_offerId_fkey"
FOREIGN KEY ("offerId") REFERENCES "ListingOffer"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "ListingOfferEvent" ADD CONSTRAINT "ListingOfferEvent_actorUserId_fkey"
FOREIGN KEY ("actorUserId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
