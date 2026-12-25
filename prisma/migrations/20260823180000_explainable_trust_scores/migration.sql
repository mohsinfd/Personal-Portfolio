CREATE TABLE "TrustScoreSnapshot" (
    "id" TEXT NOT NULL,
    "sellerId" TEXT NOT NULL,
    "score" INTEGER NOT NULL,
    "modelVersion" TEXT NOT NULL,
    "trigger" TEXT NOT NULL,
    "reasonsJson" JSONB NOT NULL,
    "inputsJson" JSONB NOT NULL,
    "inputFingerprint" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "TrustScoreSnapshot_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "TrustScoreSnapshot_sellerId_inputFingerprint_key" ON "TrustScoreSnapshot"("sellerId", "inputFingerprint");
CREATE INDEX "TrustScoreSnapshot_sellerId_createdAt_idx" ON "TrustScoreSnapshot"("sellerId", "createdAt");
CREATE INDEX "TrustScoreSnapshot_createdAt_idx" ON "TrustScoreSnapshot"("createdAt");
ALTER TABLE "TrustScoreSnapshot" ADD CONSTRAINT "TrustScoreSnapshot_sellerId_fkey" FOREIGN KEY ("sellerId") REFERENCES "SellerProfile"("id") ON DELETE CASCADE ON UPDATE CASCADE;
