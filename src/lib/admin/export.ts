import {
  filterAuditLogs,
  filterConsultationRequests,
  filterDisputes,
  filterListings,
  filterOperationalAlerts,
  filterPaymentProofReviews,
  filterSellers,
  type AdminFilters,
  type AdminQueueKey,
} from "@/lib/admin/filters";
import type { AdminSnapshot } from "@/lib/repositories/types";

export type AdminExportRow = Record<string, string | number | null | undefined>;

const exportableQueues = ["alerts", "proofs", "disputes", "listings", "sellers", "concierge", "audit"] as const;

export function buildAdminExportRows(snapshot: AdminSnapshot, filters: AdminFilters) {
  const queue = filters.queue === "all" ? "alerts" : filters.queue;
  if (!isExportableQueue(queue)) {
    throw new Error("Select a specific queue to export.");
  }

  const query = filters.normalizedQuery;

  if (queue === "alerts") {
    return filterOperationalAlerts(snapshot.operationalAlerts, query).map((alert) => ({
      id: alert.id,
      audience: alert.audience,
      userId: alert.userId,
      severity: alert.severity,
      status: alert.status,
      entityType: alert.entityType,
      entityId: alert.entityId,
      title: alert.title,
      actionHref: alert.actionHref,
      createdAt: alert.createdAt.toISOString(),
    }));
  }

  if (queue === "proofs") {
    return filterPaymentProofReviews(snapshot.paymentProofReviews, query).map((review) => ({
      reviewId: review.review.id,
      reviewStatus: review.review.status,
      dealCode: review.deal.publicCode,
      dealStatus: review.deal.status,
      item: review.listing.item.marketHashName,
      amountInr: review.deal.agreedPriceInr,
      buyer: review.buyer.displayName,
      seller: review.seller.displayName,
      evidenceId: review.evidence?.id,
      submittedAt: review.review.submittedAt.toISOString(),
      reviewNote: review.review.reviewNote,
    }));
  }

  if (queue === "disputes") {
    return filterDisputes(snapshot.disputes, query).map((caseFile) => ({
      disputeId: caseFile.dispute.id,
      status: caseFile.dispute.status,
      category: caseFile.dispute.category,
      dealCode: caseFile.deal.publicCode,
      dealStatus: caseFile.deal.status,
      item: caseFile.listing.item.marketHashName,
      amountInr: caseFile.deal.agreedPriceInr,
      buyer: caseFile.buyer.displayName,
      seller: caseFile.seller.displayName,
      summary: caseFile.dispute.summary,
      createdAt: caseFile.dispute.createdAt.toISOString(),
    }));
  }

  if (queue === "listings") {
    return filterListings(snapshot.listings, query).map((listing) => ({
      listingId: listing.id,
      sellerId: listing.sellerId,
      item: listing.item.marketHashName,
      assetId: listing.item.assetId,
      category: listing.item.category,
      wear: listing.item.wear,
      askInr: listing.askingPriceInr,
      fairLowInr: listing.fairLowInr,
      fairHighInr: listing.fairHighInr,
      liquidity: listing.liquidityGrade,
      confidence: listing.confidence,
      status: listing.status,
      ownershipVerifiedAt: listing.ownershipVerifiedAt.toISOString(),
    }));
  }

  if (queue === "sellers") {
    return filterSellers(snapshot.sellers, query).map((seller) => ({
      sellerId: seller.id,
      userId: seller.userId,
      displayName: seller.displayName,
      trustTier: seller.trustTier,
      trustScore: seller.trustScore,
      finalizedDeals: seller.finalizedDeals,
      disputeCount: seller.disputeCount,
      rollbackReports: seller.rollbackReports,
      upiStatus: seller.upiStatus,
      adminReviewed: seller.adminReviewed ? "yes" : "no",
      isBanned: seller.isBanned ? "yes" : "no",
      limitOverride: seller.transactionLimitTierOverride,
      manualSingleCap: seller.manualMaxSingleDirectP2PInr,
      manualExposureCap: seller.manualMaxActiveExposureInr,
      limitNote: seller.transactionLimitNote,
    }));
  }

  if (queue === "concierge") {
    return filterConsultationRequests(snapshot.consultationRequests, query).map((request) => ({
      requestId: request.id,
      status: request.status,
      requesterRole: request.requesterRole,
      requesterName: request.requesterName,
      contact: request.contact,
      item: request.itemName,
      estimatedValueInr: request.estimatedValueInr,
      listingId: request.listingId,
      sellerId: request.sellerId,
      representativeName: request.representativeName,
      serviceFeeInr: request.serviceFeeInr,
      adminNote: request.adminNote,
      createdAt: request.createdAt.toISOString(),
    }));
  }

  return filterAuditLogs(snapshot.auditLogs, query).map((log) => ({
    id: log.id,
    action: log.action,
    entityType: log.entityType,
    entityId: log.entityId,
    reason: log.reason,
  }));
}

export function adminRowsToCsv(rows: AdminExportRow[]) {
  const headers = Array.from(new Set(rows.flatMap((row) => Object.keys(row))));
  if (headers.length === 0) return "";

  return [
    headers.map(escapeCsvCell).join(","),
    ...rows.map((row) => headers.map((header) => escapeCsvCell(row[header])).join(",")),
  ].join("\n");
}

export function getAdminExportFileName(queue: AdminQueueKey, now = new Date()) {
  const normalizedQueue = queue === "all" ? "alerts" : queue;
  return `skinsherpa-${normalizedQueue}-${now.toISOString().slice(0, 10)}.csv`;
}

function isExportableQueue(queue: AdminQueueKey): queue is (typeof exportableQueues)[number] {
  return exportableQueues.some((candidate) => candidate === queue);
}

function escapeCsvCell(value: string | number | null | undefined) {
  const text = String(value ?? "");
  if (!/[",\n\r]/.test(text)) return text;
  return `"${text.replaceAll('"', '""')}"`;
}
