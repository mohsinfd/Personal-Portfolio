import type { SellerProfile } from "@/lib/domain";

export type TransactionLimitTierCode =
  | "TL0_NEW"
  | "TL1_STEAM_LINKED"
  | "TL2_UPI_DECLARED"
  | "TL3_CLEAN_START"
  | "TL4_RELIABLE"
  | "TL5_PROVEN"
  | "TL6_TRUSTED"
  | "TL7_HIGH_VALUE"
  | "TL8_MANUAL_HIGH_VALUE";

export type TransactionExposure = {
  activeListingValueInr?: number;
  liveDealValueInr?: number;
  openDealCount?: number;
};

export type TransactionLimitMode = "LISTING" | "DEAL";

export type TransactionLimitTier = {
  code: TransactionLimitTierCode;
  label: string;
  maxSingleDirectP2PInr: number;
  maxActiveExposureInr: number;
  maxOpenDeals: number;
  minimumTrustScore: number;
  minimumFinalizedDeals: number;
  requiresPhoneVerified?: boolean;
  requiresUpiDeclared?: boolean;
  requiresBuyerConfirmedUpi?: boolean;
  requiresPartnerVerified?: boolean;
  requiresAdminReviewed?: boolean;
  maximumDisputeCount: number;
  maximumRollbackReports: number;
};

export const recommendedUpiSingleTransferCeilingInr = 100000;

export const transactionLimitTiers: TransactionLimitTier[] = [
  {
    code: "TL0_NEW",
    label: "New account",
    maxSingleDirectP2PInr: 1000,
    maxActiveExposureInr: 1000,
    maxOpenDeals: 1,
    minimumTrustScore: 0,
    minimumFinalizedDeals: 0,
    maximumDisputeCount: 0,
    maximumRollbackReports: 0,
  },
  {
    code: "TL1_STEAM_LINKED",
    label: "Steam linked",
    maxSingleDirectP2PInr: 2500,
    maxActiveExposureInr: 5000,
    maxOpenDeals: 1,
    minimumTrustScore: 30,
    minimumFinalizedDeals: 0,
    maximumDisputeCount: 0,
    maximumRollbackReports: 0,
  },
  {
    code: "TL2_UPI_DECLARED",
    label: "UPI declared",
    maxSingleDirectP2PInr: 7500,
    maxActiveExposureInr: 15000,
    maxOpenDeals: 2,
    minimumTrustScore: 45,
    minimumFinalizedDeals: 0,
    requiresUpiDeclared: true,
    maximumDisputeCount: 0,
    maximumRollbackReports: 0,
  },
  {
    code: "TL3_CLEAN_START",
    label: "Clean start",
    maxSingleDirectP2PInr: 15000,
    maxActiveExposureInr: 30000,
    maxOpenDeals: 3,
    minimumTrustScore: 55,
    minimumFinalizedDeals: 2,
    requiresPhoneVerified: true,
    requiresUpiDeclared: true,
    maximumDisputeCount: 0,
    maximumRollbackReports: 0,
  },
  {
    code: "TL4_RELIABLE",
    label: "Reliable seller",
    maxSingleDirectP2PInr: 30000,
    maxActiveExposureInr: 75000,
    maxOpenDeals: 4,
    minimumTrustScore: 65,
    minimumFinalizedDeals: 5,
    requiresPhoneVerified: true,
    requiresUpiDeclared: true,
    maximumDisputeCount: 0,
    maximumRollbackReports: 0,
  },
  {
    code: "TL5_PROVEN",
    label: "Proven seller",
    maxSingleDirectP2PInr: 50000,
    maxActiveExposureInr: 125000,
    maxOpenDeals: 5,
    minimumTrustScore: 75,
    minimumFinalizedDeals: 10,
    requiresPhoneVerified: true,
    requiresUpiDeclared: true,
    requiresAdminReviewed: true,
    maximumDisputeCount: 0,
    maximumRollbackReports: 0,
  },
  {
    code: "TL6_TRUSTED",
    label: "Trusted desk",
    maxSingleDirectP2PInr: 75000,
    maxActiveExposureInr: 200000,
    maxOpenDeals: 5,
    minimumTrustScore: 82,
    minimumFinalizedDeals: 20,
    requiresPhoneVerified: true,
    requiresUpiDeclared: true,
    requiresAdminReviewed: true,
    maximumDisputeCount: 0,
    maximumRollbackReports: 0,
  },
  {
    code: "TL7_HIGH_VALUE",
    label: "High value",
    maxSingleDirectP2PInr: recommendedUpiSingleTransferCeilingInr,
    maxActiveExposureInr: 300000,
    maxOpenDeals: 4,
    minimumTrustScore: 88,
    minimumFinalizedDeals: 40,
    requiresPhoneVerified: true,
    requiresBuyerConfirmedUpi: true,
    requiresAdminReviewed: true,
    maximumDisputeCount: 0,
    maximumRollbackReports: 0,
  },
  {
    code: "TL8_MANUAL_HIGH_VALUE",
    label: "Manual high value",
    maxSingleDirectP2PInr: 200000,
    maxActiveExposureInr: 500000,
    maxOpenDeals: 3,
    minimumTrustScore: 94,
    minimumFinalizedDeals: 75,
    requiresPhoneVerified: true,
    requiresPartnerVerified: true,
    requiresAdminReviewed: true,
    maximumDisputeCount: 0,
    maximumRollbackReports: 0,
  },
];

export type TransactionLimitPolicy = {
  tier: TransactionLimitTier;
  baseTier: TransactionLimitTier;
  maxSingleDirectP2PInr: number;
  maxActiveExposureInr: number;
  maxOpenDeals: number;
  hasManualOverride: boolean;
  reviewNote?: string;
  reviewedAt?: Date;
};

export function getSellerTransactionLimitTier(seller: SellerProfile) {
  return getSellerTransactionLimitPolicy(seller).tier;
}

export function getSellerTransactionLimitPolicy(seller: SellerProfile): TransactionLimitPolicy {
  const baseTier = getSellerAutomaticTransactionLimitTier(seller);
  const overrideTier = getTransactionLimitTierByCode(seller.transactionLimitTierOverride);
  const tier = overrideTier ?? baseTier;
  const maxSingleDirectP2PInr = seller.manualMaxSingleDirectP2PInr ?? tier.maxSingleDirectP2PInr;
  const maxActiveExposureInr = seller.manualMaxActiveExposureInr ?? tier.maxActiveExposureInr;

  return {
    tier,
    baseTier,
    maxSingleDirectP2PInr: Math.max(0, maxSingleDirectP2PInr),
    maxActiveExposureInr: Math.max(0, maxActiveExposureInr),
    maxOpenDeals: tier.maxOpenDeals,
    hasManualOverride: Boolean(overrideTier || seller.manualMaxSingleDirectP2PInr || seller.manualMaxActiveExposureInr),
    reviewNote: seller.transactionLimitNote ?? undefined,
    reviewedAt: seller.transactionLimitReviewedAt ?? undefined,
  };
}

export function getTransactionLimitTierByCode(code: string | null | undefined) {
  return transactionLimitTiers.find((tier) => tier.code === code);
}

export function isTransactionLimitTierCode(code: string): code is TransactionLimitTierCode {
  return Boolean(getTransactionLimitTierByCode(code));
}

function getSellerAutomaticTransactionLimitTier(seller: SellerProfile) {
  if (seller.isBanned) return transactionLimitTiers[0];

  return [...transactionLimitTiers].reverse().find((tier) => sellerMeetsTier(seller, tier)) ?? transactionLimitTiers[0];
}

export function evaluateTransactionLimit(
  seller: SellerProfile,
  amountInr: number,
  mode: TransactionLimitMode,
  exposure: TransactionExposure = {},
) {
  if (seller.isBanned) {
    return {
      allowed: false,
      reason: "Banned seller cannot transact.",
      tier: transactionLimitTiers[0],
      projectedExposureInr: 0,
    };
  }

  const policy = getSellerTransactionLimitPolicy(seller);
  const activeListingValueInr = exposure.activeListingValueInr ?? 0;
  const liveDealValueInr = exposure.liveDealValueInr ?? 0;
  const openDealCount = exposure.openDealCount ?? 0;
  const projectedExposureInr =
    mode === "LISTING" ? activeListingValueInr + liveDealValueInr + amountInr : liveDealValueInr + amountInr;

  if (amountInr > policy.maxSingleDirectP2PInr) {
    return {
      allowed: false,
      reason: `${policy.tier.label} limit allows direct P2P deals up to INR ${policy.maxSingleDirectP2PInr}.`,
      tier: policy.tier,
      policy,
      projectedExposureInr,
    };
  }

  if (projectedExposureInr > policy.maxActiveExposureInr) {
    return {
      allowed: false,
      reason: `${policy.tier.label} active exposure cap is INR ${policy.maxActiveExposureInr}.`,
      tier: policy.tier,
      policy,
      projectedExposureInr,
    };
  }

  if (mode === "DEAL" && openDealCount >= policy.maxOpenDeals) {
    return {
      allowed: false,
      reason: `${policy.tier.label} can have only ${policy.maxOpenDeals} open deal room${policy.maxOpenDeals === 1 ? "" : "s"}.`,
      tier: policy.tier,
      policy,
      projectedExposureInr,
    };
  }

  return {
    allowed: true,
    reason: `${policy.tier.label} is within direct P2P transaction limits.`,
    tier: policy.tier,
    policy,
    projectedExposureInr,
  };
}

function sellerMeetsTier(seller: SellerProfile, tier: TransactionLimitTier) {
  if (seller.trustScore < tier.minimumTrustScore) return false;
  if (seller.finalizedDeals < tier.minimumFinalizedDeals) return false;
  if (seller.disputeCount > tier.maximumDisputeCount) return false;
  if (seller.rollbackReports > tier.maximumRollbackReports) return false;
  if (tier.requiresPhoneVerified && !seller.phoneVerified) return false;
  if (tier.requiresUpiDeclared && seller.upiStatus === "NOT_DECLARED") return false;
  if (tier.requiresBuyerConfirmedUpi && !["BUYER_CONFIRMED_MATCH", "PARTNER_VERIFIED"].includes(seller.upiStatus)) return false;
  if (tier.requiresPartnerVerified && seller.upiStatus !== "PARTNER_VERIFIED") return false;
  if (tier.requiresAdminReviewed && !seller.adminReviewed) return false;
  return true;
}
