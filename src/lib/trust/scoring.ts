import type { SellerProfile } from "@/lib/domain";
import { evaluateTransactionLimit, type TransactionExposure } from "@/lib/trust/transaction-limits";

export type TrustInputs = {
  steamProfileScore: number;
  ownershipVerificationScore: number;
  phoneVerificationScore: number;
  paymentIdentityScore: number;
  finalizedDealScore: number;
  disputeScore: number;
  adminReviewScore: number;
};

export const TRUST_SCORE_MODEL_VERSION = "seller-trust-v1";

export type SellerTrustReason = {
  code: string;
  label: string;
  detail: string;
  points: number;
  tone: "POSITIVE" | "CAUTION" | "RISK";
};

export type SellerTrustEvaluation = {
  score: number;
  modelVersion: string;
  inputs: TrustInputs & { rollbackReports: number; isBanned: boolean };
  reasons: SellerTrustReason[];
  inputFingerprint: string;
};

export function calculateSellerTrustScore(input: TrustInputs) {
  return Math.round(
    input.steamProfileScore * 0.15 +
      input.ownershipVerificationScore * 0.2 +
      input.phoneVerificationScore * 0.1 +
      input.paymentIdentityScore * 0.15 +
      input.finalizedDealScore * 0.2 +
      input.disputeScore * 0.15 +
      input.adminReviewScore * 0.05,
  );
}

export function getTrustLabel(score: number) {
  if (score >= 85) return "Trusted";
  if (score >= 70) return "Good";
  if (score >= 50) return "Caution";
  if (score >= 30) return "High Risk";
  return "Avoid";
}

export function sellerToTrustInputs(seller: SellerProfile, ownershipVerified = true): TrustInputs {
  return {
    steamProfileScore: 86,
    ownershipVerificationScore: ownershipVerified ? 100 : 0,
    phoneVerificationScore: seller.phoneVerified ? 100 : 0,
    paymentIdentityScore:
      seller.upiStatus === "PARTNER_VERIFIED"
        ? 100
        : seller.upiStatus === "BUYER_CONFIRMED_MATCH"
          ? 78
          : seller.upiStatus === "UPI_DECLARED"
            ? 62
            : 0,
    finalizedDealScore: Math.min(100, seller.finalizedDeals * 4),
    disputeScore: seller.disputeCount === 0 ? 100 : Math.max(0, 100 - seller.disputeCount * 35),
    adminReviewScore: seller.adminReviewed ? 100 : 20,
  };
}

export function evaluateSellerTrust(seller: SellerProfile, ownershipVerified: boolean): SellerTrustEvaluation {
  const trustInputs = sellerToTrustInputs(seller, ownershipVerified);
  const rollbackPenalty = Math.min(60, seller.rollbackReports * 20);
  const calculatedScore = Math.max(0, Math.min(100, calculateSellerTrustScore(trustInputs) - rollbackPenalty));
  const score = seller.isBanned ? 0 : calculatedScore;
  const inputs = { ...trustInputs, rollbackReports: seller.rollbackReports, isBanned: seller.isBanned };
  const reasons: SellerTrustReason[] = [
    reason("STEAM_CONNECTED", "Steam connected", "Steam identity is linked to this seller profile.", weighted(trustInputs.steamProfileScore, 0.15), "POSITIVE"),
    ownershipVerified
      ? reason("OWNERSHIP_VERIFIED", "Item ownership verified", "At least one exact CS2 asset has passed ownership verification.", 20, "POSITIVE")
      : reason("OWNERSHIP_UNVERIFIED", "No verified item ownership", "No exact CS2 asset currently supports this trust score.", 0, "CAUTION"),
    seller.phoneVerified
      ? reason("PHONE_VERIFIED", "Phone verified", "A verified phone signal is present.", 10, "POSITIVE")
      : reason("PHONE_UNVERIFIED", "Phone not verified", "No verified phone signal is present.", 0, "CAUTION"),
    seller.upiStatus === "NOT_DECLARED"
      ? reason("PAYMENT_UNDECLARED", "Payment identity not declared", "UPI identity has not been declared or independently checked.", 0, "RISK")
      : reason("PAYMENT_IDENTITY", paymentIdentityLabel(seller.upiStatus), paymentIdentityDetail(seller.upiStatus), weighted(trustInputs.paymentIdentityScore, 0.15), seller.upiStatus === "UPI_DECLARED" ? "CAUTION" : "POSITIVE"),
    reason("FINALIZED_HISTORY", "Finalized deal history", `${seller.finalizedDeals} deal${seller.finalizedDeals === 1 ? "" : "s"} finalized after protection expiry.`, weighted(trustInputs.finalizedDealScore, 0.2), seller.finalizedDeals > 0 ? "POSITIVE" : "CAUTION"),
    seller.disputeCount === 0
      ? reason("CLEAN_DISPUTE_HISTORY", "No recorded seller-fault disputes", "No seller-fault dispute strikes are recorded.", 15, "POSITIVE")
      : reason("DISPUTE_HISTORY", "Seller-fault disputes recorded", `${seller.disputeCount} seller-fault dispute strike${seller.disputeCount === 1 ? "" : "s"} reduce trust.`, weighted(trustInputs.disputeScore, 0.15), "RISK"),
    seller.adminReviewed
      ? reason("ADMIN_REVIEWED", "Admin reviewed", "Trust operations has reviewed this seller.", 5, "POSITIVE")
      : reason("ADMIN_NOT_REVIEWED", "Admin review pending", "Trust operations has not reviewed this seller.", 1, "CAUTION"),
  ];

  if (seller.rollbackReports > 0) {
    reasons.push(reason("ROLLBACK_REPORTS", "Steam rollback reports", `${seller.rollbackReports} rollback report${seller.rollbackReports === 1 ? "" : "s"} apply a ${rollbackPenalty}-point penalty.`, -rollbackPenalty, "RISK"));
  }
  if (seller.isBanned) {
    reasons.push(reason("SELLER_BANNED", "Seller suspended", "A manual suspension overrides the calculated score to zero.", -calculatedScore, "RISK"));
  }
  const visibleReasonTotal = reasons.reduce((sum, item) => sum + item.points, 0);
  if (visibleReasonTotal !== score) {
    reasons.push(reason("POLICY_ROUNDING", "Policy rounding adjustment", "Aligns individually rounded signal contributions with the final weighted score.", score - visibleReasonTotal, "CAUTION"));
  }

  return {
    score,
    modelVersion: TRUST_SCORE_MODEL_VERSION,
    inputs,
    reasons,
    inputFingerprint: JSON.stringify({ modelVersion: TRUST_SCORE_MODEL_VERSION, inputs }),
  };
}

function weighted(score: number, weight: number) {
  return Math.round(score * weight);
}

function reason(code: string, label: string, detail: string, points: number, tone: SellerTrustReason["tone"]): SellerTrustReason {
  return { code, label, detail, points, tone };
}

function paymentIdentityLabel(status: SellerProfile["upiStatus"]) {
  if (status === "PARTNER_VERIFIED") return "Payment identity partner verified";
  if (status === "BUYER_CONFIRMED_MATCH") return "Payment identity buyer confirmed";
  return "UPI declared";
}

function paymentIdentityDetail(status: SellerProfile["upiStatus"]) {
  if (status === "PARTNER_VERIFIED") return "A configured verification partner checked the payment identity.";
  if (status === "BUYER_CONFIRMED_MATCH") return "A completed buyer check matched the payment identity.";
  return "UPI is declared but not independently verified.";
}

export function canSellerCreateListing(seller: SellerProfile, askingPriceInr: number, exposure?: TransactionExposure) {
  const result = evaluateTransactionLimit(seller, askingPriceInr, "LISTING", exposure);
  return {
    allowed: result.allowed,
    reason: result.allowed ? "Seller is within current direct P2P listing limits." : result.reason,
    tier: result.tier,
    projectedExposureInr: result.projectedExposureInr,
  };
}

export function canSellerOpenDeal(seller: SellerProfile, agreedPriceInr: number, exposure?: TransactionExposure) {
  const result = evaluateTransactionLimit(seller, agreedPriceInr, "DEAL", exposure);
  return {
    allowed: result.allowed,
    reason: result.allowed ? "Seller is within current direct P2P deal limits." : result.reason,
    tier: result.tier,
    projectedExposureInr: result.projectedExposureInr,
  };
}
