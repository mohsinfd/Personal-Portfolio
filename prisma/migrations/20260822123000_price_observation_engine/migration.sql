-- CreateEnum
CREATE TYPE "PriceMarketKind" AS ENUM ('STEAM_MARKET', 'GLOBAL_CASH', 'INDIA_CASH', 'COMMUNITY_INDEX', 'MANUAL');

-- AlterTable
ALTER TABLE "Listing"
ADD COLUMN "priceObservedAt" TIMESTAMP(3),
ADD COLUMN "priceSourceCount" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN "priceObservationCount" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN "pricingRationaleJson" JSONB NOT NULL DEFAULT '[]';

-- AlterTable
ALTER TABLE "PriceObservation"
ADD COLUMN "market" "PriceMarketKind" NOT NULL DEFAULT 'MANUAL',
ADD COLUMN "reliability" INTEGER NOT NULL DEFAULT 50,
ADD COLUMN "liquidityGrade" "LiquidityGrade" NOT NULL DEFAULT 'D';

-- AddConstraint
ALTER TABLE "PriceObservation"
ADD CONSTRAINT "PriceObservation_priceInr_positive" CHECK ("priceInr" > 0),
ADD CONSTRAINT "PriceObservation_reliability_range" CHECK ("reliability" BETWEEN 1 AND 100);

-- CreateIndex
CREATE INDEX "PriceObservation_marketHashName_observedAt_idx" ON "PriceObservation"("marketHashName", "observedAt");

-- CreateIndex
CREATE INDEX "PriceObservation_source_observedAt_idx" ON "PriceObservation"("source", "observedAt");
