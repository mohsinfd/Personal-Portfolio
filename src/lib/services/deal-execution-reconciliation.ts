import type { DealContext } from "@/lib/repositories/types";

export type DealExecutionIssue = {
  dealId: string;
  publicCode: string;
  listingId: string;
  status: DealContext["deal"]["status"];
  kind: "EXPIRED_RESERVATION" | "RESERVATION_MISMATCH" | "PAYMENT_STALLED" | "TRADE_STALLED" | "ROLLBACK_REPORTED";
  detail: string;
  detectedAt: Date;
};

const PAYMENT_REVIEW_STALL_MS = 24 * 60 * 60 * 1000;
const TRADE_HANDOFF_STALL_MS = 2 * 60 * 60 * 1000;
const BUYER_RECEIPT_STALL_MS = 6 * 60 * 60 * 1000;

export function buildDealExecutionIssues(contexts: DealContext[], now = new Date()) {
  return contexts.flatMap((context) => buildDealIssues(context, now));
}

export function getDealExecutionIssueLabel(kind: DealExecutionIssue["kind"]) {
  if (kind === "EXPIRED_RESERVATION") return "Expired reservation";
  if (kind === "RESERVATION_MISMATCH") return "Reservation mismatch";
  if (kind === "PAYMENT_STALLED") return "Payment review stalled";
  if (kind === "TRADE_STALLED") return "Trade handoff stalled";
  return "Rollback reported";
}

function buildDealIssues(context: DealContext, now: Date): DealExecutionIssue[] {
  const { deal, listing } = context;
  if (["FINALIZED", "CANCELLED"].includes(deal.status)) return [];
  const base = {
    dealId: deal.id,
    publicCode: deal.publicCode,
    listingId: listing.id,
    status: deal.status,
  };
  const issues: DealExecutionIssue[] = [];

  if (listing.status !== "RESERVED" || listing.reservedByDealId !== deal.id || listing.item.assetId !== deal.expectedAssetId) {
    issues.push({
      ...base,
      kind: "RESERVATION_MISMATCH",
      detail: "Live room does not exclusively reserve the listing's expected exact asset.",
      detectedAt: now,
    });
  }
  if (
    ["CREATED", "TERMS_CONFIRMED", "RISK_ACCEPTED"].includes(deal.status) &&
    deal.reservationExpiresAt &&
    deal.reservationExpiresAt <= now
  ) {
    issues.push({
      ...base,
      kind: "EXPIRED_RESERVATION",
      detail: "Pre-payment reservation deadline elapsed and the room should be reconciled.",
      detectedAt: deal.reservationExpiresAt,
    });
  }
  if (deal.rollbackReportedAt) {
    issues.push({
      ...base,
      kind: "ROLLBACK_REPORTED",
      detail: deal.rollbackReason ?? "A party reported a Steam Trade Protection reversal.",
      detectedAt: deal.rollbackReportedAt,
    });
  }
  if (deal.status === "PAYMENT_PROOF_REJECTED") {
    issues.push({
      ...base,
      kind: "PAYMENT_STALLED",
      detail: "Seller rejected payment proof; money movement may still require evidence review.",
      detectedAt: latestEventAt(context, "PAYMENT_PROOF_REJECTED"),
    });
  } else if (deal.status === "PAYMENT_PROOF_UPLOADED" && isOlderThan(latestEventAt(context, "PAYMENT_PROOF_UPLOADED"), PAYMENT_REVIEW_STALL_MS, now)) {
    issues.push({
      ...base,
      kind: "PAYMENT_STALLED",
      detail: "Payment proof has waited more than 24 hours for seller confirmation.",
      detectedAt: latestEventAt(context, "PAYMENT_PROOF_UPLOADED"),
    });
  }
  if (deal.status === "SELLER_CONFIRMED_PAYMENT" && isOlderThan(deal.sellerConfirmedPaymentAt, TRADE_HANDOFF_STALL_MS, now)) {
    issues.push({
      ...base,
      kind: "TRADE_STALLED",
      detail: "Seller confirmed payment more than 2 hours ago without recording a Steam offer.",
      detectedAt: deal.sellerConfirmedPaymentAt ?? now,
    });
  }
  if (deal.status === "TRADE_SENT" && isOlderThan(deal.tradeSentAt, BUYER_RECEIPT_STALL_MS, now)) {
    issues.push({
      ...base,
      kind: "TRADE_STALLED",
      detail: "Recorded Steam offer has waited more than 6 hours for buyer exact-item receipt.",
      detectedAt: deal.tradeSentAt ?? now,
    });
  }
  return issues;
}

function latestEventAt(context: DealContext, type: string) {
  return [...context.deal.events].reverse().find((event) => event.type === type)?.createdAt ?? new Date(0);
}

function isOlderThan(value: Date | undefined, thresholdMs: number, now: Date) {
  return Boolean(value && now.getTime() - value.getTime() >= thresholdMs);
}
