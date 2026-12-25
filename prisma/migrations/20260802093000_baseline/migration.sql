-- CreateSchema
CREATE SCHEMA IF NOT EXISTS "public";

-- CreateEnum
CREATE TYPE "UserRole" AS ENUM ('BUYER', 'SELLER', 'ADMIN');

-- CreateEnum
CREATE TYPE "TrustTier" AS ENUM ('T0_UNVERIFIED', 'T1_BASIC', 'T2_UPI_DECLARED', 'T3_TRUSTED_SELLER', 'T4_HIGH_VALUE_SELLER');

-- CreateEnum
CREATE TYPE "ListingStatus" AS ENUM ('ACTIVE', 'FROZEN', 'CANCELLED', 'SOLD', 'STALE');

-- CreateEnum
CREATE TYPE "DealStatus" AS ENUM ('CREATED', 'TERMS_CONFIRMED', 'RISK_ACCEPTED', 'PAYMENT_PROOF_UPLOADED', 'SELLER_CONFIRMED_PAYMENT', 'TRADE_SENT', 'RECEIVED_TRADE_PROTECTED', 'FINALIZED', 'DISPUTED', 'CANCELLED');

-- CreateEnum
CREATE TYPE "Verdict" AS ENUM ('GOOD_DEAL', 'FAIR_DEAL', 'NEGOTIATE', 'HIGH_RISK', 'HARD_AVOID');

-- CreateEnum
CREATE TYPE "Confidence" AS ENUM ('HIGH', 'MEDIUM', 'LOW', 'UNKNOWN');

-- CreateEnum
CREATE TYPE "LiquidityGrade" AS ENUM ('A', 'B', 'C', 'D', 'SPECIALIST');

-- CreateEnum
CREATE TYPE "PaymentIdentityStatus" AS ENUM ('NOT_DECLARED', 'UPI_DECLARED', 'BUYER_CONFIRMED_MATCH', 'PARTNER_VERIFIED');

-- CreateEnum
CREATE TYPE "DisputeStatus" AS ENUM ('OPEN', 'UNDER_REVIEW', 'RESOLVED');

-- CreateEnum
CREATE TYPE "EvidenceType" AS ENUM ('PAYMENT_PROOF', 'TRADE_PROOF', 'DISPUTE_EVIDENCE');

-- CreateEnum
CREATE TYPE "PaymentProofReviewStatus" AS ENUM ('PENDING_SELLER', 'SELLER_CONFIRMED', 'SELLER_REJECTED', 'ADMIN_REVIEW');

-- CreateEnum
CREATE TYPE "ConsultationStatus" AS ENUM ('REQUESTED', 'SCREENING', 'SCHEDULED', 'REPRESENTATIVE_REVIEW', 'ACCEPTED', 'DECLINED', 'CLOSED');

-- CreateEnum
CREATE TYPE "RepresentativeTradeSessionStatus" AS ENUM ('DRAFT', 'PARTIES_INVITED', 'TERMS_LOCKED', 'READY_TO_EXECUTE', 'COMPLETED', 'CANCELLED');

-- CreateEnum
CREATE TYPE "OperationalAlertSeverity" AS ENUM ('INFO', 'ACTION', 'RISK');

-- CreateEnum
CREATE TYPE "OperationalAlertAudience" AS ENUM ('ADMIN', 'BUYER', 'SELLER', 'REPRESENTATIVE');

-- CreateEnum
CREATE TYPE "OperationalAlertStatus" AS ENUM ('OPEN', 'ACKNOWLEDGED', 'RESOLVED');

-- CreateEnum
CREATE TYPE "AlertDeliveryChannel" AS ENUM ('IN_APP', 'EMAIL', 'WHATSAPP', 'TELEGRAM');

-- CreateEnum
CREATE TYPE "AlertDeliveryStatus" AS ENUM ('PENDING', 'SENT', 'FAILED', 'SKIPPED');

-- CreateTable
CREATE TABLE "User" (
    "id" TEXT NOT NULL,
    "displayName" TEXT NOT NULL,
    "role" "UserRole" NOT NULL DEFAULT 'BUYER',
    "steamId64" TEXT NOT NULL,
    "steamProfileUrl" TEXT NOT NULL,
    "avatarUrl" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "User_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "SellerProfile" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "trustTier" "TrustTier" NOT NULL DEFAULT 'T0_UNVERIFIED',
    "trustScore" INTEGER NOT NULL DEFAULT 0,
    "finalizedDeals" INTEGER NOT NULL DEFAULT 0,
    "disputeCount" INTEGER NOT NULL DEFAULT 0,
    "rollbackReports" INTEGER NOT NULL DEFAULT 0,
    "phoneEncrypted" TEXT,
    "upiEncrypted" TEXT,
    "upiMasked" TEXT,
    "upiStatus" "PaymentIdentityStatus" NOT NULL DEFAULT 'NOT_DECLARED',
    "adminReviewed" BOOLEAN NOT NULL DEFAULT false,
    "isBanned" BOOLEAN NOT NULL DEFAULT false,
    "transactionLimitTierOverride" TEXT,
    "manualMaxSingleDirectP2PInr" INTEGER,
    "manualMaxActiveExposureInr" INTEGER,
    "transactionLimitNote" TEXT,
    "transactionLimitReviewedAt" TIMESTAMP(3),
    "badgesJson" JSONB NOT NULL DEFAULT '[]',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "SellerProfile_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Listing" (
    "id" TEXT NOT NULL,
    "sellerId" TEXT NOT NULL,
    "assetId" TEXT NOT NULL,
    "assetClassId" TEXT,
    "assetInstanceId" TEXT,
    "marketHashName" TEXT NOT NULL,
    "wear" TEXT NOT NULL,
    "floatValue" DOUBLE PRECISION,
    "pattern" TEXT,
    "stickersJson" JSONB NOT NULL DEFAULT '[]',
    "inspectLink" TEXT NOT NULL,
    "imageUrl" TEXT,
    "category" TEXT NOT NULL,
    "askingPriceInr" INTEGER NOT NULL,
    "fairLowInr" INTEGER NOT NULL,
    "fairHighInr" INTEGER NOT NULL,
    "steamReferenceInr" INTEGER NOT NULL,
    "globalCashLowInr" INTEGER NOT NULL,
    "globalCashHighInr" INTEGER NOT NULL,
    "liquidityGrade" "LiquidityGrade" NOT NULL,
    "confidence" "Confidence" NOT NULL,
    "tradable" BOOLEAN,
    "marketable" BOOLEAN,
    "status" "ListingStatus" NOT NULL DEFAULT 'ACTIVE',
    "ownershipVerifiedAt" TIMESTAMP(3) NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Listing_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Deal" (
    "id" TEXT NOT NULL,
    "publicCode" TEXT NOT NULL,
    "listingId" TEXT NOT NULL,
    "buyerId" TEXT NOT NULL,
    "sellerId" TEXT NOT NULL,
    "agreedPriceInr" INTEGER NOT NULL,
    "status" "DealStatus" NOT NULL DEFAULT 'CREATED',
    "safetyScore" INTEGER NOT NULL,
    "verdict" "Verdict" NOT NULL,
    "riskAcceptedAt" TIMESTAMP(3),
    "termsConfirmedAt" TIMESTAMP(3),
    "paymentProofUploadedAt" TIMESTAMP(3),
    "sellerConfirmedPaymentAt" TIMESTAMP(3),
    "tradeSentAt" TIMESTAMP(3),
    "tradeAcceptedAt" TIMESTAMP(3),
    "finalizationAvailableAt" TIMESTAMP(3),
    "finalizedAt" TIMESTAMP(3),
    "disputedAt" TIMESTAMP(3),
    "partnerEscrowOrderId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Deal_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "DealEvent" (
    "id" TEXT NOT NULL,
    "dealId" TEXT NOT NULL,
    "type" TEXT NOT NULL,
    "fromStatus" "DealStatus",
    "toStatus" "DealStatus" NOT NULL,
    "note" TEXT NOT NULL,
    "metadataJson" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "DealEvent_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Evidence" (
    "id" TEXT NOT NULL,
    "dealId" TEXT NOT NULL,
    "type" "EvidenceType" NOT NULL,
    "label" TEXT NOT NULL,
    "storageKey" TEXT,
    "metadataJson" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Evidence_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PaymentProofReview" (
    "id" TEXT NOT NULL,
    "dealId" TEXT NOT NULL,
    "evidenceId" TEXT,
    "status" "PaymentProofReviewStatus" NOT NULL DEFAULT 'PENDING_SELLER',
    "submittedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "reviewedAt" TIMESTAMP(3),
    "reviewerUserId" TEXT,
    "reviewNote" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "PaymentProofReview_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Dispute" (
    "id" TEXT NOT NULL,
    "dealId" TEXT NOT NULL,
    "category" TEXT NOT NULL,
    "status" "DisputeStatus" NOT NULL DEFAULT 'OPEN',
    "summary" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "resolvedAt" TIMESTAMP(3),

    CONSTRAINT "Dispute_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PriceObservation" (
    "id" TEXT NOT NULL,
    "marketHashName" TEXT NOT NULL,
    "priceInr" INTEGER NOT NULL,
    "source" TEXT NOT NULL,
    "confidence" "Confidence" NOT NULL,
    "observedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "metadataJson" JSONB,

    CONSTRAINT "PriceObservation_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "AuditLog" (
    "id" TEXT NOT NULL,
    "actorUserId" TEXT,
    "action" TEXT NOT NULL,
    "entityType" TEXT NOT NULL,
    "entityId" TEXT NOT NULL,
    "beforeJson" JSONB,
    "afterJson" JSONB,
    "reason" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "AuditLog_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "OperationalAlert" (
    "id" TEXT NOT NULL,
    "audience" "OperationalAlertAudience" NOT NULL,
    "userId" TEXT,
    "entityType" TEXT NOT NULL,
    "entityId" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "body" TEXT NOT NULL,
    "severity" "OperationalAlertSeverity" NOT NULL,
    "status" "OperationalAlertStatus" NOT NULL DEFAULT 'OPEN',
    "actionHref" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "acknowledgedAt" TIMESTAMP(3),
    "resolvedAt" TIMESTAMP(3),

    CONSTRAINT "OperationalAlert_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "AlertDelivery" (
    "id" TEXT NOT NULL,
    "alertId" TEXT NOT NULL,
    "channel" "AlertDeliveryChannel" NOT NULL,
    "destination" TEXT NOT NULL,
    "status" "AlertDeliveryStatus" NOT NULL DEFAULT 'PENDING',
    "attemptCount" INTEGER NOT NULL DEFAULT 0,
    "lastError" TEXT,
    "nextAttemptAt" TIMESTAMP(3),
    "sentAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "AlertDelivery_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "HighValueConsultationRequest" (
    "id" TEXT NOT NULL,
    "listingId" TEXT,
    "sellerId" TEXT,
    "requesterRole" TEXT NOT NULL,
    "requesterName" TEXT NOT NULL,
    "contact" TEXT NOT NULL,
    "steamProfileUrl" TEXT,
    "itemName" TEXT NOT NULL,
    "estimatedValueInr" INTEGER NOT NULL,
    "serviceType" TEXT NOT NULL DEFAULT 'REPRESENTATIVE_ASSISTED_ESCROW_CONSULTATION',
    "status" "ConsultationStatus" NOT NULL DEFAULT 'REQUESTED',
    "notes" TEXT,
    "adminNote" TEXT,
    "representativeName" TEXT,
    "serviceFeeInr" INTEGER,
    "representativeChecklistJson" JSONB NOT NULL DEFAULT '[]',
    "reviewedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "HighValueConsultationRequest_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "RepresentativeTradeSession" (
    "id" TEXT NOT NULL,
    "consultationRequestId" TEXT NOT NULL,
    "listingId" TEXT,
    "sellerId" TEXT,
    "itemName" TEXT NOT NULL,
    "estimatedValueInr" INTEGER NOT NULL,
    "representativeName" TEXT NOT NULL,
    "serviceFeeInr" INTEGER,
    "status" "RepresentativeTradeSessionStatus" NOT NULL DEFAULT 'DRAFT',
    "completedStepsJson" JSONB NOT NULL DEFAULT '[]',
    "paymentRoute" TEXT,
    "releasePlan" TEXT,
    "adminNote" TEXT,
    "openedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "completedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "RepresentativeTradeSession_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "User_steamId64_key" ON "User"("steamId64");

-- CreateIndex
CREATE UNIQUE INDEX "SellerProfile_userId_key" ON "SellerProfile"("userId");

-- CreateIndex
CREATE UNIQUE INDEX "Listing_sellerId_assetId_key" ON "Listing"("sellerId", "assetId");

-- CreateIndex
CREATE UNIQUE INDEX "Deal_publicCode_key" ON "Deal"("publicCode");

-- CreateIndex
CREATE INDEX "PaymentProofReview_status_submittedAt_idx" ON "PaymentProofReview"("status", "submittedAt");

-- CreateIndex
CREATE INDEX "PaymentProofReview_dealId_status_idx" ON "PaymentProofReview"("dealId", "status");

-- CreateIndex
CREATE UNIQUE INDEX "Dispute_dealId_key" ON "Dispute"("dealId");

-- CreateIndex
CREATE INDEX "OperationalAlert_audience_status_createdAt_idx" ON "OperationalAlert"("audience", "status", "createdAt");

-- CreateIndex
CREATE INDEX "OperationalAlert_entityType_entityId_idx" ON "OperationalAlert"("entityType", "entityId");

-- CreateIndex
CREATE INDEX "AlertDelivery_alertId_status_idx" ON "AlertDelivery"("alertId", "status");

-- CreateIndex
CREATE INDEX "AlertDelivery_status_nextAttemptAt_idx" ON "AlertDelivery"("status", "nextAttemptAt");

-- CreateIndex
CREATE UNIQUE INDEX "RepresentativeTradeSession_consultationRequestId_key" ON "RepresentativeTradeSession"("consultationRequestId");

-- AddForeignKey
ALTER TABLE "SellerProfile" ADD CONSTRAINT "SellerProfile_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Listing" ADD CONSTRAINT "Listing_sellerId_fkey" FOREIGN KEY ("sellerId") REFERENCES "SellerProfile"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Deal" ADD CONSTRAINT "Deal_listingId_fkey" FOREIGN KEY ("listingId") REFERENCES "Listing"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Deal" ADD CONSTRAINT "Deal_buyerId_fkey" FOREIGN KEY ("buyerId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Deal" ADD CONSTRAINT "Deal_sellerId_fkey" FOREIGN KEY ("sellerId") REFERENCES "SellerProfile"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DealEvent" ADD CONSTRAINT "DealEvent_dealId_fkey" FOREIGN KEY ("dealId") REFERENCES "Deal"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Evidence" ADD CONSTRAINT "Evidence_dealId_fkey" FOREIGN KEY ("dealId") REFERENCES "Deal"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PaymentProofReview" ADD CONSTRAINT "PaymentProofReview_dealId_fkey" FOREIGN KEY ("dealId") REFERENCES "Deal"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PaymentProofReview" ADD CONSTRAINT "PaymentProofReview_evidenceId_fkey" FOREIGN KEY ("evidenceId") REFERENCES "Evidence"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PaymentProofReview" ADD CONSTRAINT "PaymentProofReview_reviewerUserId_fkey" FOREIGN KEY ("reviewerUserId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Dispute" ADD CONSTRAINT "Dispute_dealId_fkey" FOREIGN KEY ("dealId") REFERENCES "Deal"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AuditLog" ADD CONSTRAINT "AuditLog_actorUserId_fkey" FOREIGN KEY ("actorUserId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "OperationalAlert" ADD CONSTRAINT "OperationalAlert_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AlertDelivery" ADD CONSTRAINT "AlertDelivery_alertId_fkey" FOREIGN KEY ("alertId") REFERENCES "OperationalAlert"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "HighValueConsultationRequest" ADD CONSTRAINT "HighValueConsultationRequest_listingId_fkey" FOREIGN KEY ("listingId") REFERENCES "Listing"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "HighValueConsultationRequest" ADD CONSTRAINT "HighValueConsultationRequest_sellerId_fkey" FOREIGN KEY ("sellerId") REFERENCES "SellerProfile"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "RepresentativeTradeSession" ADD CONSTRAINT "RepresentativeTradeSession_consultationRequestId_fkey" FOREIGN KEY ("consultationRequestId") REFERENCES "HighValueConsultationRequest"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "RepresentativeTradeSession" ADD CONSTRAINT "RepresentativeTradeSession_listingId_fkey" FOREIGN KEY ("listingId") REFERENCES "Listing"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "RepresentativeTradeSession" ADD CONSTRAINT "RepresentativeTradeSession_sellerId_fkey" FOREIGN KEY ("sellerId") REFERENCES "SellerProfile"("id") ON DELETE SET NULL ON UPDATE CASCADE;
