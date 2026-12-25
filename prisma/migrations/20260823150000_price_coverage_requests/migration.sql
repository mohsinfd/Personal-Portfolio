CREATE TYPE "PriceCoverageRequestStatus" AS ENUM ('PENDING', 'COVERED', 'FAILED', 'EXPIRED');

CREATE TABLE "PriceCoverageRequest" (
    "id" TEXT NOT NULL,
    "marketHashName" TEXT NOT NULL,
    "normalizedMarketHashName" TEXT NOT NULL,
    "status" "PriceCoverageRequestStatus" NOT NULL DEFAULT 'PENDING',
    "requestCount" INTEGER NOT NULL DEFAULT 1,
    "firstRequestedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "lastRequestedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "lastSyncAttemptAt" TIMESTAMP(3),
    "lastObservedAt" TIMESTAMP(3),
    "lastError" TEXT,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "PriceCoverageRequest_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "PriceCoverageRequest_normalizedMarketHashName_key" ON "PriceCoverageRequest"("normalizedMarketHashName");
CREATE INDEX "PriceCoverageRequest_status_lastRequestedAt_idx" ON "PriceCoverageRequest"("status", "lastRequestedAt");
CREATE INDEX "PriceCoverageRequest_expiresAt_idx" ON "PriceCoverageRequest"("expiresAt");
