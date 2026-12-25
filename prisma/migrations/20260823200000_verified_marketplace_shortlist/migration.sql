CREATE TABLE "ListingShortlist" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "listingId" TEXT NOT NULL,
    "askingPriceInrSnapshot" INTEGER NOT NULL,
    "listingStatusSnapshot" "ListingStatus" NOT NULL,
    "ownershipVerificationStatusSnapshot" "ListingOwnershipVerificationStatus" NOT NULL,
    "ownershipVerifiedAtSnapshot" TIMESTAMP(3) NOT NULL,
    "lastAlertFingerprint" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ListingShortlist_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "ListingShortlist_userId_listingId_key" ON "ListingShortlist"("userId", "listingId");
CREATE INDEX "ListingShortlist_listingId_idx" ON "ListingShortlist"("listingId");
CREATE INDEX "ListingShortlist_userId_createdAt_idx" ON "ListingShortlist"("userId", "createdAt");

ALTER TABLE "ListingShortlist" ADD CONSTRAINT "ListingShortlist_userId_fkey"
FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "ListingShortlist" ADD CONSTRAINT "ListingShortlist_listingId_fkey"
FOREIGN KEY ("listingId") REFERENCES "Listing"("id") ON DELETE CASCADE ON UPDATE CASCADE;
