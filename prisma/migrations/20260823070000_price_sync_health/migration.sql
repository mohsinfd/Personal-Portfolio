-- CreateEnum
CREATE TYPE "PriceSyncRunStatus" AS ENUM ('RUNNING', 'SUCCESS', 'PARTIAL', 'FAILED', 'SKIPPED');

-- CreateTable
CREATE TABLE "PriceSyncRun" (
    "id" TEXT NOT NULL,
    "status" "PriceSyncRunStatus" NOT NULL DEFAULT 'RUNNING',
    "startedAt" TIMESTAMP(3) NOT NULL,
    "completedAt" TIMESTAMP(3),
    "trackedItemCount" INTEGER NOT NULL DEFAULT 0,
    "providerCount" INTEGER NOT NULL DEFAULT 0,
    "successfulProviderCount" INTEGER NOT NULL DEFAULT 0,
    "fetchedObservationCount" INTEGER NOT NULL DEFAULT 0,
    "insertedObservationCount" INTEGER NOT NULL DEFAULT 0,
    "refreshedListingCount" INTEGER NOT NULL DEFAULT 0,
    "skippedDuplicateCount" INTEGER NOT NULL DEFAULT 0,
    "deletedExpiredCount" INTEGER NOT NULL DEFAULT 0,
    "providerResultsJson" JSONB NOT NULL DEFAULT '[]',
    "warningsJson" JSONB NOT NULL DEFAULT '[]',
    "errorMessage" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "PriceSyncRun_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "PriceSyncRun_startedAt_idx" ON "PriceSyncRun"("startedAt");

-- CreateIndex
CREATE INDEX "PriceSyncRun_status_startedAt_idx" ON "PriceSyncRun"("status", "startedAt");
