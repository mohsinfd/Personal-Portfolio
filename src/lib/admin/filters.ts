import type { HighValueConsultationRequest, Listing, OperationalAlert, SellerProfile } from "@/lib/domain";
import type { AdminDisputeCase, AdminPaymentProofReview, AdminSnapshot } from "@/lib/repositories/types";
import type { DealExecutionIssue } from "@/lib/services/deal-execution-reconciliation";

export type AdminSearchParams = {
  q?: string;
  queue?: string;
};

export const adminQueueOptions = [
  { value: "all", label: "All queues" },
  { value: "alerts", label: "Alerts" },
  { value: "execution", label: "Deal execution" },
  { value: "proofs", label: "Payment proofs" },
  { value: "disputes", label: "Disputes" },
  { value: "listings", label: "Listings" },
  { value: "sellers", label: "Sellers" },
  { value: "concierge", label: "High-value desk" },
  { value: "audit", label: "Audit log" },
] as const;

export type AdminQueueKey = (typeof adminQueueOptions)[number]["value"];

export type AdminFilters = {
  q: string;
  normalizedQuery: string;
  queue: AdminQueueKey;
  hasFilters: boolean;
};

export function getAdminFilters(params: AdminSearchParams): AdminFilters {
  const q = (params.q ?? "").trim().slice(0, 80);
  const queue = isAdminQueueKey(params.queue) ? params.queue : "all";
  return {
    q,
    normalizedQuery: q.toLowerCase(),
    queue,
    hasFilters: Boolean(q) || queue !== "all",
  };
}

export function isAdminQueueVisible(selected: AdminQueueKey, queue: Exclude<AdminQueueKey, "all">) {
  return selected === "all" || selected === queue;
}

export function filterOperationalAlerts(alerts: OperationalAlert[], query: string) {
  return alerts.filter((alert) =>
    matchesAdminQuery(query, [
      alert.title,
      alert.body,
      alert.audience,
      alert.severity,
      alert.status,
      alert.entityType,
      alert.entityId,
      alert.actionHref,
      ...alert.deliveries.map((delivery) => `${delivery.channel} ${delivery.status} ${delivery.destination}`),
    ]),
  );
}

export function filterDealExecutionIssues(issues: DealExecutionIssue[], query: string) {
  return issues.filter((issue) =>
    matchesAdminQuery(query, [issue.publicCode, issue.dealId, issue.listingId, issue.status, issue.kind, issue.detail]),
  );
}

export function filterPaymentProofReviews(reviews: AdminPaymentProofReview[], query: string) {
  return reviews.filter((review) =>
    matchesAdminQuery(query, [
      review.review.status,
      review.review.reviewNote,
      review.deal.publicCode,
      review.deal.status,
      review.deal.agreedPriceInr,
      review.listing.item.marketHashName,
      review.listing.item.assetId,
      review.seller.displayName,
      review.buyer.displayName,
      review.evidence?.label,
      review.evidence?.metadata,
    ]),
  );
}

export function filterDisputes(disputes: AdminDisputeCase[], query: string) {
  return disputes.filter((caseFile) =>
    matchesAdminQuery(query, [
      caseFile.dispute.category,
      caseFile.dispute.status,
      caseFile.dispute.summary,
      caseFile.deal.publicCode,
      caseFile.deal.status,
      caseFile.listing.item.marketHashName,
      caseFile.seller.displayName,
      caseFile.buyer.displayName,
    ]),
  );
}

export function filterListings(listings: Listing[], query: string) {
  return listings.filter((listing) =>
    matchesAdminQuery(query, [
      listing.id,
      listing.sellerId,
      listing.item.marketHashName,
      listing.item.assetId,
      listing.item.category,
      listing.item.wear,
      listing.item.floatValue,
      listing.item.pattern,
      listing.askingPriceInr,
      listing.status,
      listing.liquidityGrade,
      listing.confidence,
      ...listing.item.stickers,
    ]),
  );
}

export function filterSellers(sellers: SellerProfile[], query: string) {
  return sellers.filter((seller) =>
    matchesAdminQuery(query, [
      seller.id,
      seller.displayName,
      seller.trustTier,
      seller.trustScore,
      seller.finalizedDeals,
      seller.disputeCount,
      seller.rollbackReports,
      seller.upiStatus,
      seller.upiMasked,
      seller.transactionLimitTierOverride,
      seller.transactionLimitNote,
      ...seller.badges,
    ]),
  );
}

export function filterConsultationRequests(requests: HighValueConsultationRequest[], query: string) {
  return requests.filter((request) =>
    matchesAdminQuery(query, [
      request.id,
      request.status,
      request.requesterRole,
      request.requesterName,
      request.contact,
      request.steamProfileUrl,
      request.itemName,
      request.estimatedValueInr,
      request.notes,
      request.adminNote,
      request.representativeName,
      request.serviceFeeInr,
      ...request.representativeChecklist,
    ]),
  );
}

export function filterAuditLogs(logs: AdminSnapshot["auditLogs"], query: string) {
  return logs.filter((log) =>
    matchesAdminQuery(query, [
      log.action,
      log.entityType,
      log.entityId,
      log.reason,
    ]),
  );
}

function isAdminQueueKey(value: string | undefined): value is AdminQueueKey {
  return adminQueueOptions.some((option) => option.value === value);
}

function matchesAdminQuery(query: string, values: Array<string | number | null | undefined>) {
  if (!query) return true;
  return values.some((value) => String(value ?? "").toLowerCase().includes(query));
}
