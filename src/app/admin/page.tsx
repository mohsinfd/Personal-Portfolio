import {
  adminAcknowledgeOperationalAlertAction,
  adminResolveManualReviewOfferAction,
  adminBanSellerAction,
  adminFreezeListingAction,
  adminMarkDisputeUnderReviewAction,
  adminOpenRepresentativeTradeSessionAction,
  adminRefreshListingOwnershipAction,
  adminResolveDisputeAction,
  adminUpdateHighValueConsultationAction,
  adminUpdateSellerLimitAction,
  adminRunPriceSyncAction,
} from "@/app/actions";
import Link from "next/link";
import { RefreshCw, Search, X } from "lucide-react";
import { ActionButton, Badge, Metric, Panel } from "@/components/primitives";
import type { HighValueConsultationRequest, OperationalAlert, RepresentativeTradeSession, SellerProfile } from "@/lib/domain";
import {
  adminQueueOptions,
  filterAuditLogs,
  filterConsultationRequests,
  filterDisputes,
  filterDealExecutionIssues,
  filterListings,
  filterOperationalAlerts,
  filterPaymentProofReviews,
  filterSellers,
  getAdminFilters,
  isAdminQueueVisible,
  type AdminFilters,
  type AdminSearchParams,
} from "@/lib/admin/filters";
import { getCurrentAdminSession } from "@/lib/auth/session";
import { formatInr, formatIst } from "@/lib/format";
import { getRecentPriceSyncRuns, type PriceSyncRunStatus, type PriceSyncRunSummary } from "@/lib/pricing/price-sync-runs";
import { getRepository, isPrismaRepositoryEnabled } from "@/lib/repositories/repository";
import type { PriceCoverageRequest } from "@/lib/pricing/price-coverage";
import type { AdminDisputeCase, AdminPaymentProofReview, OfferContext } from "@/lib/repositories/types";
import { getAlertDeliveryChannelLabel, getAlertDeliveryStatusLabel, getAlertDeliveryStatusCounts } from "@/lib/services/alert-delivery";
import { disputeResolutionOutcomes, getDisputeResolutionOutcomeLabel } from "@/lib/services/dispute-resolution";
import { consultationStatuses, getConsultationStatusLabel, representativeEscrowSopChecklist } from "@/lib/services/high-value-consultation";
import { getOperationalAlertAudienceLabel, getOperationalAlertSeverityLabel, getOperationalAlertStatusLabel } from "@/lib/services/operational-alerts";
import { getPaymentProofReviewBadgeTone, getPaymentProofReviewStatusLabel } from "@/lib/services/payment-proof-review";
import { getRepresentativeTradeSessionStatusLabel } from "@/lib/services/representative-trade-session";
import { getSellerTransactionLimitPolicy, transactionLimitTiers } from "@/lib/trust/transaction-limits";
import { getDealExecutionIssueLabel, type DealExecutionIssue } from "@/lib/services/deal-execution-reconciliation";
import { isDemoAdminLoginEnabled } from "@/lib/runtime-config";

export const dynamic = "force-dynamic";

export default async function AdminPage({ searchParams }: { searchParams: Promise<AdminSearchParams> }) {
  const adminSession = await getCurrentAdminSession();
  if (!adminSession) {
    return <AdminAccessDenied />;
  }

  const filters = getAdminFilters(await searchParams);
  const repository = getRepository();
  const [snapshot, priceSyncRuns, priceCoverageRequests] = await Promise.all([
    repository.getAdminSnapshot(),
    getRecentPriceSyncRuns(),
    repository.listPriceCoverageRequests(),
  ]);
  const { overview, listings, sellers, disputes, paymentProofReviews, operationalAlerts, manualReviewOffers, auditLogs, listingOwnershipVerifications, executionIssues } = snapshot;
  const sellerById = new Map(sellers.map((seller) => [seller.id, seller]));
  const latestVerificationByListingId = new Map(
    [...listingOwnershipVerifications].reverse().map((verification) => [verification.listingId, verification]),
  );
  const consultationRequests = snapshot.consultationRequests ?? [];
  const sessionsByRequestId = new Map(snapshot.representativeTradeSessions.map((session) => [session.consultationRequestId, session]));
  const latestTrustSnapshotBySellerId = new Map(
    [...snapshot.trustScoreSnapshots].reverse().map((trustSnapshot) => [trustSnapshot.sellerId, trustSnapshot]),
  );
  const filteredOperationalAlerts = filterOperationalAlerts(operationalAlerts, filters.normalizedQuery);
  const filteredExecutionIssues = filterDealExecutionIssues(executionIssues, filters.normalizedQuery);
  const filteredPaymentProofReviews = filterPaymentProofReviews(paymentProofReviews, filters.normalizedQuery);
  const filteredDisputes = filterDisputes(disputes, filters.normalizedQuery);
  const filteredListings = filterListings(listings, filters.normalizedQuery);
  const filteredSellers = filterSellers(sellers, filters.normalizedQuery);
  const filteredConsultationRequests = filterConsultationRequests(consultationRequests, filters.normalizedQuery);
  const filteredAuditLogs = filterAuditLogs(auditLogs, filters.normalizedQuery);
  const matchedRecordCount =
    (isAdminQueueVisible(filters.queue, "alerts") ? filteredOperationalAlerts.length : 0) +
    (isAdminQueueVisible(filters.queue, "execution") ? filteredExecutionIssues.length : 0) +
    (isAdminQueueVisible(filters.queue, "proofs") ? filteredPaymentProofReviews.length : 0) +
    (isAdminQueueVisible(filters.queue, "disputes") ? filteredDisputes.length : 0) +
    (isAdminQueueVisible(filters.queue, "listings") ? filteredListings.length : 0) +
    (isAdminQueueVisible(filters.queue, "sellers") ? filteredSellers.length : 0) +
    (isAdminQueueVisible(filters.queue, "concierge") ? filteredConsultationRequests.length : 0) +
    (isAdminQueueVisible(filters.queue, "audit") ? filteredAuditLogs.length : 0);

  return (
    <main className="hud-grid min-h-screen">
      <div className="mx-auto grid w-full min-w-0 max-w-7xl grid-cols-[minmax(0,1fr)] gap-5 px-4 py-6">
        <Panel>
          <h1 className="text-2xl font-semibold text-[#ecfdf5]">Admin moderation console</h1>
          <p className="mt-2 text-sm text-[#c9d8cf]">Every moderation action writes an audit log in this MVP store.</p>
        </Panel>

        <section className="grid gap-3 md:grid-cols-4">
          <Metric label="Active users" value={overview.activeUsers} />
          <Metric label="Live rooms" value={overview.liveDealRooms} />
          <Metric label="Protection" value={overview.protectionDeals} />
          <Metric label="Open disputes" value={overview.openDisputes} />
          <Metric label="Active sellers" value={overview.activeSellers} />
          <Metric label="Listings" value={overview.activeListings} />
          <Metric label="Rollback reports" value={overview.rollbackReports} />
          <Metric label="Audit logs" value={overview.auditLogCount} />
        </section>

        <PriceSyncHealthPanel runs={priceSyncRuns} />
        <PriceCoveragePanel requests={priceCoverageRequests} syncEnabled={isPrismaRepositoryEnabled()} />
        <ManualReviewOffersPanel offers={manualReviewOffers} sellerById={sellerById} />

        <Panel tone={listings.some((listing) => listing.status === "STALE") ? "warning" : "default"}>
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h2 className="text-lg font-semibold text-[#ecfdf5]">Listing verification health</h2>
              <p className="mt-1 text-sm text-[#c9d8cf]">Exact Steam asset checks, tradability failures, and the hourly 24-hour stale policy.</p>
            </div>
            <Badge tone={listings.some((listing) => listing.status === "STALE") ? "warn" : "safe"}>
              {listings.filter((listing) => listing.status === "STALE").length} stale
            </Badge>
          </div>
          <div className="mt-4 grid gap-3 md:grid-cols-3">
            <Metric label="Recent checks" value={listingOwnershipVerifications.length} />
            <Metric label="Recent failures" value={listingOwnershipVerifications.filter((item) => item.status !== "VERIFIED").length} />
            <Metric label="Verified active" value={listings.filter((listing) => listing.status === "ACTIVE" && (listing.ownershipVerificationStatus ?? "VERIFIED") === "VERIFIED").length} />
          </div>
        </Panel>

        <AdminQueueFilters filters={filters} matchedRecordCount={matchedRecordCount} />

        {isAdminQueueVisible(filters.queue, "execution") ? (
          <Panel tone={filteredExecutionIssues.some((issue) => issue.kind === "ROLLBACK_REPORTED" || issue.kind === "RESERVATION_MISMATCH") ? "danger" : filteredExecutionIssues.length > 0 ? "warning" : "default"}>
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <h2 className="text-lg font-semibold text-[#ecfdf5]">Deal execution reconciliation</h2>
                <p className="mt-1 text-sm text-[#c9d8cf]">Expired holds, reservation conflicts, rejected proof, stalled handoffs, and rollback reports.</p>
              </div>
              <Badge tone={filteredExecutionIssues.length > 0 ? "risk" : "safe"}>{filteredExecutionIssues.length} issues</Badge>
            </div>
            <div className="mt-4 grid gap-3 md:grid-cols-2">
              {filteredExecutionIssues.length === 0 ? (
                <div className="rounded-lg border border-[#243027] bg-[#0b0f0d] p-3 text-sm text-[#96a79d]">No execution issues need reconciliation.</div>
              ) : (
                filteredExecutionIssues.map((issue) => <ExecutionIssueCard key={`${issue.dealId}-${issue.kind}`} issue={issue} />)
              )}
            </div>
          </Panel>
        ) : null}

        {isAdminQueueVisible(filters.queue, "alerts") ? (
        <Panel tone={filteredOperationalAlerts.some((alert) => alert.severity === "RISK") ? "danger" : filteredOperationalAlerts.length > 0 ? "warning" : "default"}>
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h2 className="text-lg font-semibold text-[#ecfdf5]">Operational alerts</h2>
              <p className="mt-1 text-sm text-[#c9d8cf]">Money movement, disputes, and representative sessions that need attention.</p>
            </div>
            <Badge tone={filteredOperationalAlerts.length > 0 ? "warn" : "safe"}>{filteredOperationalAlerts.length} open</Badge>
          </div>
          <div className="mt-4 grid gap-3">
            {filteredOperationalAlerts.length === 0 ? (
              <div className="rounded-lg border border-[#243027] bg-[#0b0f0d] p-3 text-sm text-[#96a79d]">No open operational alerts.</div>
            ) : (
              filteredOperationalAlerts.map((alert) => <OperationalAlertCard key={alert.id} alert={alert} />)
            )}
          </div>
        </Panel>
        ) : null}

        {isAdminQueueVisible(filters.queue, "proofs") ? (
        <Panel tone={filteredPaymentProofReviews.length > 0 ? "warning" : "default"}>
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h2 className="text-lg font-semibold text-[#ecfdf5]">Payment proof queue</h2>
              <p className="mt-1 text-sm text-[#c9d8cf]">Proof submissions waiting on seller confirmation or admin escalation.</p>
            </div>
            <Badge tone={filteredPaymentProofReviews.length > 0 ? "warn" : "safe"}>{filteredPaymentProofReviews.length} open</Badge>
          </div>
          <div className="mt-4 grid gap-3">
            {filteredPaymentProofReviews.length === 0 ? (
              <div className="rounded-lg border border-[#243027] bg-[#0b0f0d] p-3 text-sm text-[#96a79d]">No payment proofs waiting for review.</div>
            ) : (
              filteredPaymentProofReviews.map((review) => <PaymentProofReviewCard key={review.review.id} review={review} />)
            )}
          </div>
        </Panel>
        ) : null}

        {isAdminQueueVisible(filters.queue, "disputes") ? (
        <Panel tone={filteredDisputes.length > 0 ? "danger" : "default"}>
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h2 className="text-lg font-semibold text-[#ecfdf5]">Dispute queue</h2>
              <p className="mt-1 text-sm text-[#c9d8cf]">Open cases block finalization until trust operations records a resolution.</p>
            </div>
            <Badge tone={filteredDisputes.length > 0 ? "risk" : "safe"}>{filteredDisputes.length} open</Badge>
          </div>
          <div className="mt-4 grid gap-3">
            {filteredDisputes.length === 0 ? (
              <div className="rounded-lg border border-[#243027] bg-[#0b0f0d] p-3 text-sm text-[#96a79d]">No open disputes.</div>
            ) : (
              filteredDisputes.map((caseFile) => <DisputeCaseCard key={caseFile.dispute.id} caseFile={caseFile} />)
            )}
          </div>
        </Panel>
        ) : null}

        {isAdminQueueVisible(filters.queue, "listings") ? (
        <Panel>
          <h2 className="text-lg font-semibold text-[#ecfdf5]">Listings</h2>
          <div className="mt-4 overflow-x-auto">
            <table className="w-full min-w-[760px] text-left text-sm">
              <thead className="text-xs uppercase tracking-[0.14em] text-[#96a79d]">
                <tr>
                  <th className="py-2">Item</th>
                  <th className="py-2">Ask</th>
                  <th className="py-2">Status</th>
                  <th className="py-2">Verified</th>
                  <th className="py-2">Health</th>
                  <th className="py-2">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#243027]">
                {filteredListings.map((listing) => (
                  <tr key={listing.id}>
                    <td className="py-3 text-[#ecfdf5]">{listing.item.marketHashName}</td>
                    <td className="py-3 font-mono text-[#ecfdf5]">{formatInr(listing.askingPriceInr)}</td>
                    <td className="py-3 text-[#c9d8cf]">{listing.status}</td>
                    <td className="py-3 text-[#96a79d]">{formatIst(listing.ownershipVerifiedAt)}</td>
                    <td className="py-3 text-[#96a79d]">
                      <div>{listing.ownershipVerificationStatus ?? "VERIFIED"}</div>
                      <div className="mt-1 max-w-64 text-xs">{latestVerificationByListingId.get(listing.id)?.failureReason ?? listing.ownershipVerificationFailureReason ?? "Exact asset present"}</div>
                    </td>
                    <td className="py-3">
                      <div className="flex flex-wrap gap-2">
                      {listing.status === "ACTIVE" ? (
                        <form action={adminFreezeListingAction}>
                          <input name="listingId" type="hidden" value={listing.id} />
                          <ActionButton tone="secondary">Freeze</ActionButton>
                        </form>
                      ) : null}
                      {listing.status === "ACTIVE" || listing.status === "STALE" ? (
                        <form action={adminRefreshListingOwnershipAction}>
                          <input name="listingId" type="hidden" value={listing.id} />
                          <ActionButton tone="secondary">Recheck</ActionButton>
                        </form>
                      ) : null}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            {filteredListings.length === 0 ? (
              <div className="rounded-lg border border-[#243027] bg-[#0b0f0d] p-3 text-sm text-[#96a79d]">No listings match the current filter.</div>
            ) : null}
          </div>
        </Panel>
        ) : null}

        <section className="grid min-w-0 grid-cols-[minmax(0,1fr)] gap-4 lg:grid-cols-2">
          {isAdminQueueVisible(filters.queue, "sellers") ? (
          <Panel>
            <h2 className="text-lg font-semibold text-[#ecfdf5]">Sellers</h2>
            <div className="mt-4 grid gap-3">
              {filteredSellers.length === 0 ? (
                <div className="rounded-lg border border-[#243027] bg-[#0b0f0d] p-3 text-sm text-[#96a79d]">No sellers match the current filter.</div>
              ) : null}
              {filteredSellers.map((seller) => (
                <div key={seller.id} className="grid min-w-0 gap-3 rounded-lg border border-[#243027] bg-[#0b0f0d] p-3">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <div className="font-semibold text-[#ecfdf5]">{seller.displayName}</div>
                      <div className="mt-1 text-sm text-[#96a79d]">{seller.trustTier} / trust {seller.trustScore}</div>
                      {latestTrustSnapshotBySellerId.get(seller.id) ? (
                        <div className="mt-1 text-xs text-[#51d8e8]">
                          {latestTrustSnapshotBySellerId.get(seller.id)?.modelVersion} / {latestTrustSnapshotBySellerId.get(seller.id)?.trigger.replaceAll("_", " ").toLowerCase()}
                        </div>
                      ) : null}
                    </div>
                    {!seller.isBanned ? (
                      <form action={adminBanSellerAction}>
                        <input name="sellerId" type="hidden" value={seller.id} />
                        <ActionButton tone="danger">Ban seller</ActionButton>
                      </form>
                    ) : (
                      <span className="text-sm text-[#ffaaa5]">Suspended</span>
                    )}
                  </div>
                  <SellerLimitReviewForm seller={seller} />
                </div>
              ))}
            </div>
          </Panel>
          ) : null}

          {isAdminQueueVisible(filters.queue, "concierge") ? (
          <Panel>
            <h2 className="text-lg font-semibold text-[#ecfdf5]">High-value desk</h2>
            <div className="mt-4 grid gap-3">
              {filteredConsultationRequests.length === 0 ? (
                <div className="rounded-lg border border-[#243027] bg-[#0b0f0d] p-3 text-sm text-[#96a79d]">No consultation requests.</div>
              ) : (
                filteredConsultationRequests.map((request) => (
                  <ConsultationRequestCard key={request.id} request={request} session={sessionsByRequestId.get(request.id)} />
                ))
              )}
            </div>
          </Panel>
          ) : null}
        </section>

        {isAdminQueueVisible(filters.queue, "audit") ? (
        <section className="grid gap-4">
          <Panel>
            <h2 className="text-lg font-semibold text-[#ecfdf5]">Audit log</h2>
            <div className="mt-4 grid gap-2">
              {filteredAuditLogs.length === 0 ? (
                <div className="rounded-lg border border-[#243027] bg-[#0b0f0d] p-3 text-sm text-[#96a79d]">No audit logs match the current filter.</div>
              ) : null}
              {filteredAuditLogs.map((log) => (
                <div key={log.id} className="rounded-lg border border-[#243027] bg-[#0b0f0d] p-3">
                  <div className="text-sm font-semibold text-[#ecfdf5]">{log.action}</div>
                  <div className="mt-1 text-sm text-[#c9d8cf]">{log.entityType}: {log.entityId}</div>
                  <div className="mt-1 text-xs text-[#96a79d]">{log.reason}</div>
                </div>
              ))}
            </div>
          </Panel>
        </section>
        ) : null}
      </div>
    </main>
  );
}

function PriceSyncHealthPanel({ runs }: { runs: PriceSyncRunSummary[] }) {
  const latest = runs[0];
  const tone = latest?.status === "FAILED" ? "danger" : latest?.status === "PARTIAL" || latest?.status === "RUNNING" ? "warning" : "default";

  return (
    <Panel tone={tone}>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold text-[#ecfdf5]">Price ingestion health</h2>
          <p className="mt-1 text-sm text-[#c9d8cf]">Durable results for the Skinport and CSFloat observation pipeline.</p>
        </div>
        <Badge tone={latest ? priceSyncStatusTone(latest.status) : "neutral"}>{latest?.status ?? "NO RUNS"}</Badge>
      </div>

      {latest ? (
        <div className="mt-4 grid gap-3 md:grid-cols-4">
          <Metric label="Last started" value={formatIst(latest.startedAt)} />
          <Metric label="Providers" value={`${latest.successfulProviderCount}/${latest.providerCount}`} detail="successful" />
          <Metric label="Observations" value={latest.insertedObservationCount} detail={`${latest.fetchedObservationCount} fetched`} />
          <Metric label="Listings repriced" value={latest.refreshedListingCount} detail={`${latest.skippedDuplicateCount} duplicates skipped`} />
        </div>
      ) : (
        <div className="mt-4 rounded-md border border-[#243027] bg-[#0b0f0d] p-3 text-sm text-[#96a79d]">
          No persisted price sync runs are available in this repository.
        </div>
      )}

      {runs.length > 0 ? (
        <div className="mt-4 overflow-x-auto">
          <table className="w-full min-w-[760px] text-left text-sm">
            <thead className="text-xs uppercase tracking-[0.14em] text-[#96a79d]">
              <tr>
                <th className="py-2">Started</th>
                <th className="py-2">Status</th>
                <th className="py-2">Providers</th>
                <th className="py-2">Inserted</th>
                <th className="py-2">Warnings</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#243027]">
              {runs.map((run) => (
                <tr key={run.id}>
                  <td className="py-3 text-[#c9d8cf]">{formatIst(run.startedAt)}</td>
                  <td className="py-3"><Badge tone={priceSyncStatusTone(run.status)}>{run.status}</Badge></td>
                  <td className="py-3 text-[#c9d8cf]">
                    {run.providerResults.length > 0
                      ? run.providerResults.map((provider) => `${provider.provider}: ${provider.status}`).join(" / ")
                      : `${run.successfulProviderCount}/${run.providerCount}`}
                  </td>
                  <td className="py-3 font-mono text-[#ecfdf5]">{run.insertedObservationCount}</td>
                  <td className="py-3 text-[#96a79d]">{run.errorMessage ?? run.warnings[0] ?? "None"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : null}
    </Panel>
  );
}

function PriceCoveragePanel({ requests, syncEnabled }: { requests: PriceCoverageRequest[]; syncEnabled: boolean }) {
  const pending = requests.filter((request) => request.status === "PENDING").length;
  const failed = requests.filter((request) => request.status === "FAILED").length;
  const covered = requests.filter((request) => request.status === "COVERED").length;

  return (
    <Panel tone={failed > 0 ? "warning" : "default"}>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold text-[#ecfdf5]">Price coverage queue</h2>
          <p className="mt-1 text-sm text-[#c9d8cf]">Exact skin names requested from no-data Skin Checks; inactive targets expire after 90 days.</p>
        </div>
        <form action={adminRunPriceSyncAction}>
          <button className="inline-flex min-h-10 items-center gap-2 rounded-md border border-[#3ee6a4]/35 bg-[#193326] px-4 py-2 text-sm font-semibold text-[#d8ffec] disabled:cursor-not-allowed disabled:opacity-50" disabled={!syncEnabled} title={syncEnabled ? "Run price providers now" : "Connect the Prisma repository to run providers"} type="submit">
            <RefreshCw className="h-4 w-4" />
            Refresh now
          </button>
        </form>
      </div>
      <div className="mt-4 grid gap-3 sm:grid-cols-3">
        <Metric label="Pending" value={pending} />
        <Metric label="Covered" value={covered} />
        <Metric label="Failed" value={failed} />
      </div>
      <div className="mt-4 grid gap-2">
        {requests.length === 0 ? (
          <div className="rounded-md border border-[#243027] bg-[#0b0f0d] p-3 text-sm text-[#96a79d]">No price coverage requests yet.</div>
        ) : requests.slice(0, 8).map((request) => (
          <div className="grid gap-2 rounded-md border border-[#243027] bg-[#0b0f0d] p-3 sm:grid-cols-[1fr_auto_auto] sm:items-center" key={request.id}>
            <div className="min-w-0">
              <div className="truncate text-sm font-semibold text-[#ecfdf5]">{request.marketHashName}</div>
              <div className="mt-1 text-xs text-[#96a79d]">Requested {request.requestCount} time{request.requestCount === 1 ? "" : "s"} / last {formatIst(request.lastRequestedAt)}</div>
            </div>
            <Badge tone={request.status === "COVERED" ? "safe" : request.status === "FAILED" ? "risk" : request.status === "PENDING" ? "info" : "neutral"}>{request.status}</Badge>
            <div className="text-xs text-[#96a79d] sm:max-w-64">{request.lastError ?? (request.lastObservedAt ? `Observed ${formatIst(request.lastObservedAt)}` : "Awaiting provider attempt")}</div>
          </div>
        ))}
      </div>
    </Panel>
  );
}

function priceSyncStatusTone(status: PriceSyncRunStatus): "neutral" | "safe" | "warn" | "risk" | "info" {
  if (status === "SUCCESS") return "safe";
  if (status === "FAILED") return "risk";
  if (status === "PARTIAL") return "warn";
  if (status === "RUNNING") return "info";
  return "neutral";
}

function AdminQueueFilters({
  filters,
  matchedRecordCount,
}: {
  filters: AdminFilters;
  matchedRecordCount: number;
}) {
  return (
    <Panel tone={filters.hasFilters ? "strong" : "default"}>
      <form className="grid gap-3 lg:grid-cols-[1fr_220px_auto_auto]" method="get">
        <label className="grid gap-1">
          <span className="text-xs uppercase tracking-[0.14em] text-[#96a79d]">Search</span>
          <input
            className="min-h-10 rounded-md border border-[#243027] bg-[#0b0f0d] px-3 text-sm text-[#ecfdf5] outline-none focus:border-[#51d8e8]"
            defaultValue={filters.q}
            maxLength={80}
            name="q"
            placeholder="Deal, item, seller, buyer, status, alert"
          />
        </label>
        <label className="grid gap-1">
          <span className="text-xs uppercase tracking-[0.14em] text-[#96a79d]">Queue</span>
          <select
            className="min-h-10 rounded-md border border-[#243027] bg-[#0b0f0d] px-3 text-sm text-[#ecfdf5] outline-none focus:border-[#51d8e8]"
            defaultValue={filters.queue}
            name="queue"
          >
            {adminQueueOptions.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
        </label>
        <div className="grid content-end">
          <button className="inline-flex min-h-10 items-center justify-center gap-2 rounded-md border border-[#3ee6a4]/35 bg-[#193326] px-4 py-2 text-sm font-semibold text-[#d8ffec]" type="submit">
            <Search className="h-4 w-4" />
            Apply
          </button>
        </div>
        <div className="grid content-end">
          {filters.hasFilters ? (
            <Link className="inline-flex min-h-10 items-center justify-center gap-2 rounded-md border border-[#344138] bg-[#151a16] px-4 py-2 text-sm font-semibold text-[#d7e3dc]" href="/admin">
              <X className="h-4 w-4" />
              Clear
            </Link>
          ) : null}
        </div>
      </form>
      <div className="mt-3 flex flex-wrap items-center justify-between gap-3 text-sm text-[#96a79d]">
        <span>{matchedRecordCount} matching record{matchedRecordCount === 1 ? "" : "s"}</span>
        <Link
          className="inline-flex min-h-9 items-center justify-center rounded-md border border-[#344138] bg-[#151a16] px-3 py-1.5 text-sm font-semibold text-[#d7e3dc]"
          href={`/api/admin/export?queue=${encodeURIComponent(filters.queue)}&q=${encodeURIComponent(filters.q)}`}
        >
          Export CSV
        </Link>
      </div>
    </Panel>
  );
}

function AdminAccessDenied() {
  const demoEnabled = isDemoAdminLoginEnabled();

  return (
    <main className="hud-grid min-h-screen">
      <div className="mx-auto grid max-w-3xl gap-5 px-4 py-6">
        <Panel tone="danger">
          <h1 className="text-2xl font-semibold text-[#ecfdf5]">Admin access required</h1>
          <p className="mt-2 text-sm leading-6 text-[#ffaaa5]">
            Moderation, limit reviews, concierge reviews, and audit controls require an admin Steam session.
          </p>
          <div className="mt-4 flex flex-wrap gap-3">
            <Link className="inline-flex min-h-10 items-center rounded-md border border-[#344138] bg-[#151a16] px-4 py-2 text-sm font-semibold text-[#d7e3dc]" href="/seller/setup">
              Connect Steam
            </Link>
            {demoEnabled ? (
              <Link className="inline-flex min-h-10 items-center rounded-md border border-[#3ee6a4]/35 bg-[#193326] px-4 py-2 text-sm font-semibold text-[#d8ffec]" href="/api/auth/admin/demo">
                Use demo admin
              </Link>
            ) : null}
          </div>
        </Panel>
      </div>
    </main>
  );
}

function PaymentProofReviewCard({ review }: { review: AdminPaymentProofReview }) {
  return (
    <div className="grid gap-3 rounded-lg border border-[#3d311c] bg-[#0f0c08] p-3">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-semibold text-[#ecfdf5]">{review.deal.publicCode}</span>
            <Badge tone={getPaymentProofReviewBadgeTone(review.review.status)}>
              {getPaymentProofReviewStatusLabel(review.review.status)}
            </Badge>
          </div>
          <div className="mt-1 text-sm text-[#c9d8cf]">
            {review.listing.item.marketHashName} / {formatInr(review.deal.agreedPriceInr)}
          </div>
          <div className="mt-1 text-sm text-[#96a79d]">
            Buyer {review.buyer.displayName} / seller {review.seller.displayName} / submitted {formatIst(review.review.submittedAt)}
          </div>
          {review.evidence ? <div className="mt-1 text-xs text-[#96a79d]">Evidence: {review.evidence.label}</div> : null}
          {review.review.reviewNote ? <div className="mt-2 text-sm text-[#ffd58d]">{review.review.reviewNote}</div> : null}
        </div>
        <Link
          className="inline-flex min-h-10 items-center rounded-md border border-[#344138] bg-[#151a16] px-4 py-2 text-sm font-semibold text-[#d7e3dc]"
          href={`/deal/${review.deal.id}`}
        >
          View deal
        </Link>
      </div>
    </div>
  );
}

function ExecutionIssueCard({ issue }: { issue: DealExecutionIssue }) {
  const isRisk = issue.kind === "ROLLBACK_REPORTED" || issue.kind === "RESERVATION_MISMATCH";
  return (
    <section className={`rounded-lg border p-4 ${isRisk ? "border-[#ff6159]/40 bg-[#20100f]" : "border-[#6b542b] bg-[#1b170d]"}`}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="font-mono text-sm font-semibold text-[#ecfdf5]">{issue.publicCode}</span>
        <Badge tone={isRisk ? "risk" : "warn"}>{getDealExecutionIssueLabel(issue.kind)}</Badge>
      </div>
      <p className="mt-3 text-sm leading-6 text-[#c9d8cf]">{issue.detail}</p>
      <div className="mt-2 font-mono text-xs text-[#96a79d]">{issue.status.replaceAll("_", " ")} / detected {formatIst(issue.detectedAt)}</div>
      <Link className="mt-4 inline-flex min-h-10 items-center rounded-md border border-[#2d6b55] px-3 text-sm font-semibold text-[#d8ffec] hover:border-[#48f0a4]" href={`/deal/${issue.dealId}`}>
        Reconcile deal room
      </Link>
    </section>
  );
}

function OperationalAlertCard({ alert }: { alert: OperationalAlert }) {
  const tone = alert.severity === "RISK" ? "risk" : alert.severity === "ACTION" ? "warn" : "info";

  return (
    <div className="grid min-w-0 gap-3 rounded-lg border border-[#243027] bg-[#0b0f0d] p-3">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-semibold text-[#ecfdf5]">{alert.title}</span>
            <Badge tone={tone}>{getOperationalAlertSeverityLabel(alert.severity)}</Badge>
            <Badge tone="neutral">{getOperationalAlertAudienceLabel(alert.audience)}</Badge>
          </div>
          <div className="mt-1 text-sm leading-6 text-[#c9d8cf]">{alert.body}</div>
          <div className="mt-1 text-xs text-[#96a79d]">
            {alert.entityType}: {alert.entityId} / {getOperationalAlertStatusLabel(alert.status)} / {formatIst(alert.createdAt)}
          </div>
          <AlertDeliverySummary alert={alert} />
        </div>
        <div className="flex flex-wrap gap-2">
          {alert.actionHref ? (
            <Link
              className="inline-flex min-h-10 items-center rounded-md border border-[#344138] bg-[#151a16] px-4 py-2 text-sm font-semibold text-[#d7e3dc]"
              href={alert.actionHref}
            >
              Open
            </Link>
          ) : null}
          <form action={adminAcknowledgeOperationalAlertAction}>
            <input name="alertId" type="hidden" value={alert.id} />
            <ActionButton tone="secondary">Acknowledge</ActionButton>
          </form>
        </div>
      </div>
    </div>
  );
}

function AlertDeliverySummary({ alert }: { alert: OperationalAlert }) {
  const counts = getAlertDeliveryStatusCounts(alert.deliveries);

  return (
    <div className="mt-2 flex flex-wrap items-center gap-2">
      <span className="text-xs text-[#96a79d]">Delivery:</span>
      <Badge tone={counts.failed > 0 ? "risk" : counts.pending > 0 ? "warn" : "info"}>
        {counts.sent} sent / {counts.pending} pending / {counts.failed} failed / {counts.skipped} skipped
      </Badge>
      {alert.deliveries.map((delivery) => (
        <span key={delivery.id} className="rounded-md border border-[#1f2a23] bg-[#090d0b] px-2 py-1 text-xs text-[#96a79d]">
          {getAlertDeliveryChannelLabel(delivery.channel)} {getAlertDeliveryStatusLabel(delivery.status).toLowerCase()}
        </span>
      ))}
    </div>
  );
}

function DisputeCaseCard({ caseFile }: { caseFile: AdminDisputeCase }) {
  const { dispute, deal, listing, seller, buyer } = caseFile;

  return (
    <div className="grid gap-3 rounded-lg border border-[#5a2925] bg-[#120b0a] p-3">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-semibold text-[#ecfdf5]">{dispute.category}</span>
            <Badge tone={dispute.status === "UNDER_REVIEW" ? "warn" : "risk"}>{dispute.status.replaceAll("_", " ")}</Badge>
          </div>
          <div className="mt-1 text-sm text-[#c9d8cf]">
            {deal.publicCode} / {listing.item.marketHashName} / {formatInr(deal.agreedPriceInr)}
          </div>
          <div className="mt-1 text-sm text-[#96a79d]">
            Buyer {buyer.displayName} / seller {seller.displayName} / opened {formatIst(dispute.createdAt)}
          </div>
        </div>
        <Link
          className="inline-flex min-h-10 items-center rounded-md border border-[#344138] bg-[#151a16] px-4 py-2 text-sm font-semibold text-[#d7e3dc]"
          href={`/deal/${deal.id}`}
        >
          View deal
        </Link>
      </div>
      <div className="rounded-md border border-[#2d1715] bg-[#090d0b] p-3 text-sm leading-6 text-[#ffaaa5]">{dispute.summary}</div>
      <div className="grid gap-2 lg:grid-cols-[1fr_1.3fr]">
        <form action={adminMarkDisputeUnderReviewAction} className="grid gap-2 rounded-md border border-[#2d1715] bg-[#090d0b] p-2">
          <input name="disputeId" type="hidden" value={dispute.id} />
          <input name="dealId" type="hidden" value={deal.id} />
          <input
            className="min-h-10 rounded-md border border-[#243027] bg-[#0b0f0d] px-3 text-sm text-[#ecfdf5] outline-none focus:border-[#51d8e8]"
            maxLength={500}
            minLength={8}
            name="reviewNote"
            placeholder="Review note"
            required
          />
          <ActionButton tone="secondary">Mark under review</ActionButton>
        </form>
        <form action={adminResolveDisputeAction} className="grid gap-2 rounded-md border border-[#2d1715] bg-[#090d0b] p-2">
          <input name="disputeId" type="hidden" value={dispute.id} />
          <input name="dealId" type="hidden" value={deal.id} />
          <div className="grid gap-2 sm:grid-cols-[180px_1fr]">
            <select
              className="min-h-10 rounded-md border border-[#243027] bg-[#0b0f0d] px-3 text-sm text-[#ecfdf5] outline-none focus:border-[#51d8e8]"
              defaultValue="RESUME_DEAL"
              name="outcome"
            >
              {disputeResolutionOutcomes.map((outcome) => (
                <option key={outcome} value={outcome}>
                  {getDisputeResolutionOutcomeLabel(outcome)}
                </option>
              ))}
            </select>
            <input
              className="min-h-10 rounded-md border border-[#243027] bg-[#0b0f0d] px-3 text-sm text-[#ecfdf5] outline-none focus:border-[#51d8e8]"
              maxLength={500}
              minLength={8}
              name="resolutionNote"
              placeholder="Resolution note"
              required
            />
          </div>
          <ActionButton tone="danger">Resolve dispute</ActionButton>
        </form>
      </div>
    </div>
  );
}

function ConsultationRequestCard({ request, session }: { request: HighValueConsultationRequest; session?: RepresentativeTradeSession }) {
  return (
    <div className="grid gap-3 rounded-lg border border-[#243027] bg-[#0b0f0d] p-3">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="font-semibold text-[#ecfdf5]">{request.itemName}</div>
          <div className="mt-1 text-sm text-[#96a79d]">
            {formatInr(request.estimatedValueInr)} / {request.requesterRole} / {request.requesterName}
          </div>
        </div>
        <Badge tone={request.status === "ACCEPTED" ? "safe" : request.status === "DECLINED" ? "risk" : "warn"}>
          {getConsultationStatusLabel(request.status)}
        </Badge>
      </div>
      <div className="grid min-w-0 gap-1 [overflow-wrap:anywhere] text-sm text-[#c9d8cf]">
        <div>Contact: {request.contact}</div>
        {request.steamProfileUrl ? <div>Steam: {request.steamProfileUrl}</div> : null}
        {request.notes ? <div>Notes: {request.notes}</div> : null}
        {request.adminNote ? <div className="text-[#ffd58d]">Ops: {request.adminNote}</div> : null}
        {request.representativeName ? <div>Representative: {request.representativeName}</div> : null}
        {request.serviceFeeInr !== undefined ? <div>Quoted fee: {formatInr(request.serviceFeeInr)}</div> : null}
      </div>
      {request.status === "ACCEPTED" ? (
        <div className="flex flex-wrap items-center gap-2 rounded-md border border-[#1f2a23] bg-[#090d0b] p-2">
          {session ? (
            <>
              <Badge tone={session.status === "COMPLETED" ? "safe" : session.status === "CANCELLED" ? "risk" : "info"}>
                {getRepresentativeTradeSessionStatusLabel(session.status)}
              </Badge>
              <Link
                className="inline-flex min-h-10 items-center rounded-md border border-[#3ee6a4]/35 bg-[#193326] px-4 py-2 text-sm font-semibold text-[#d8ffec]"
                href={`/concierge/session/${session.id}`}
              >
                Open session
              </Link>
            </>
          ) : (
            <form action={adminOpenRepresentativeTradeSessionAction}>
              <input name="requestId" type="hidden" value={request.id} />
              <ActionButton>Open session</ActionButton>
            </form>
          )}
        </div>
      ) : null}
      <form action={adminUpdateHighValueConsultationAction} className="grid min-w-0 gap-2">
        <input name="requestId" type="hidden" value={request.id} />
        <div className="grid min-w-0 gap-2 sm:grid-cols-[180px_1fr_140px]">
          <select
            className="min-h-10 min-w-0 w-full rounded-md border border-[#243027] bg-[#0b0f0d] px-3 text-sm text-[#ecfdf5] outline-none focus:border-[#51d8e8]"
            defaultValue={request.status}
            name="status"
          >
            {consultationStatuses.map((status) => (
              <option key={status} value={status}>
                {getConsultationStatusLabel(status)}
              </option>
            ))}
          </select>
          <input
            className="min-h-10 min-w-0 w-full rounded-md border border-[#243027] bg-[#0b0f0d] px-3 text-sm text-[#ecfdf5] outline-none focus:border-[#51d8e8]"
            defaultValue={request.representativeName ?? ""}
            name="representativeName"
            placeholder="Representative"
          />
          <input
            className="min-h-10 min-w-0 w-full rounded-md border border-[#243027] bg-[#0b0f0d] px-3 text-sm text-[#ecfdf5] outline-none focus:border-[#51d8e8]"
            defaultValue={request.serviceFeeInr ?? ""}
            min={0}
            name="serviceFeeInr"
            placeholder="Fee"
            type="number"
          />
        </div>
        <div className="grid gap-2">
          {representativeEscrowSopChecklist.map((item) => (
            <label key={item.id} className="flex items-start gap-2 rounded-md border border-[#1f2a23] bg-[#090d0b] p-2 text-sm text-[#c9d8cf]">
              <input className="mt-1 accent-[#3ee6a4]" defaultChecked={request.representativeChecklist.includes(item.id)} name={`check-${item.id}`} type="checkbox" />
              <span>{item.label}</span>
            </label>
          ))}
        </div>
        <div className="grid gap-2 sm:grid-cols-[1fr_auto]">
          <input
            className="min-h-10 rounded-md border border-[#243027] bg-[#0b0f0d] px-3 text-sm text-[#ecfdf5] outline-none focus:border-[#51d8e8]"
            defaultValue={request.adminNote ?? ""}
            name="adminNote"
            placeholder="Representative review note"
          />
          <ActionButton tone="secondary">Update</ActionButton>
        </div>
      </form>
    </div>
  );
}

function SellerLimitReviewForm({ seller }: { seller: SellerProfile }) {
  const policy = getSellerTransactionLimitPolicy(seller);

  return (
    <div className="grid min-w-0 gap-3 rounded-lg border border-[#1f2a23] bg-[#090d0b] p-3">
      <div className="flex min-w-0 flex-wrap items-center gap-2">
        <Badge tone={policy.hasManualOverride ? "warn" : "info"}>{policy.hasManualOverride ? "Manual limit" : "Auto limit"}</Badge>
        <span className="text-sm text-[#c9d8cf]">
          {policy.tier.label}: {formatInr(policy.maxSingleDirectP2PInr)} single / {formatInr(policy.maxActiveExposureInr)} exposure
        </span>
      </div>
      <form action={adminUpdateSellerLimitAction} className="grid min-w-0 gap-2">
        <input name="sellerId" type="hidden" value={seller.id} />
        <div className="grid min-w-0 gap-2 sm:grid-cols-3">
          <select
            className="min-h-10 min-w-0 w-full rounded-md border border-[#243027] bg-[#0b0f0d] px-3 text-sm text-[#ecfdf5] outline-none focus:border-[#51d8e8]"
            defaultValue={seller.transactionLimitTierOverride ?? "AUTO"}
            name="transactionLimitTierOverride"
          >
            <option value="AUTO">Auto tier</option>
            {transactionLimitTiers.map((tier) => (
              <option key={tier.code} value={tier.code}>
                {tier.code} / {tier.label}
              </option>
            ))}
          </select>
          <input
            className="min-h-10 min-w-0 w-full rounded-md border border-[#243027] bg-[#0b0f0d] px-3 text-sm text-[#ecfdf5] outline-none focus:border-[#51d8e8]"
            defaultValue={seller.manualMaxSingleDirectP2PInr ?? ""}
            min={0}
            name="manualMaxSingleDirectP2PInr"
            placeholder="Manual single cap"
            type="number"
          />
          <input
            className="min-h-10 min-w-0 w-full rounded-md border border-[#243027] bg-[#0b0f0d] px-3 text-sm text-[#ecfdf5] outline-none focus:border-[#51d8e8]"
            defaultValue={seller.manualMaxActiveExposureInr ?? ""}
            min={0}
            name="manualMaxActiveExposureInr"
            placeholder="Manual exposure cap"
            type="number"
          />
        </div>
        <div className="grid min-w-0 gap-2 sm:grid-cols-[1fr_auto]">
          <input
            className="min-h-10 min-w-0 w-full rounded-md border border-[#243027] bg-[#0b0f0d] px-3 text-sm text-[#ecfdf5] outline-none focus:border-[#51d8e8]"
            defaultValue={seller.transactionLimitNote ?? ""}
            name="transactionLimitNote"
            placeholder="Review note"
          />
          <ActionButton tone="secondary">Save limit review</ActionButton>
        </div>
      </form>
    </div>
  );
}

function ManualReviewOffersPanel({
  offers,
  sellerById,
}: {
  offers: OfferContext[];
  sellerById: Map<string, SellerProfile>;
}) {
  return (
    <Panel tone={offers.length > 0 ? "danger" : "default"}>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold text-[#ecfdf5]">Offer safety reviews</h2>
          <p className="mt-1 text-sm text-[#c9d8cf]">Mutually accepted offers blocked by direct-deal policy or exposure limits.</p>
        </div>
        <Badge tone={offers.length > 0 ? "risk" : "safe"}>{offers.length} pending</Badge>
      </div>
      <div className="mt-4 grid gap-3">
        {offers.length === 0 ? (
          <div className="rounded-lg border border-[#243027] bg-[#0b0f0d] p-3 text-sm text-[#96a79d]">No offers need manual review.</div>
        ) : offers.map((context) => {
          const seller = sellerById.get(context.offer.sellerId);
          const policy = seller ? getSellerTransactionLimitPolicy(seller) : undefined;
          const reviewReason = context.offer.events.at(-1)?.note;
          return (
            <article className="grid min-w-0 gap-3 rounded-lg border border-[#763c39] bg-[#160f0e] p-3" key={context.offer.id}>
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge tone="risk">Manual review</Badge>
                    <span className="text-xs text-[#96a79d]">{context.buyer.displayName} / {context.seller.displayName}</span>
                  </div>
                  <Link className="mt-2 block break-words font-semibold text-[#ecfdf5] hover:text-[#9beef5]" href={`/listings/${context.listing.id}`}>
                    {context.listing.item.marketHashName}
                  </Link>
                  <p className="mt-1 text-sm text-[#c9d8cf]">
                    Offer {formatInr(context.offer.currentAmountInr)} / ask {formatInr(context.listing.askingPriceInr)}
                  </p>
                  {reviewReason ? <p className="mt-2 text-sm leading-6 text-[#ffccc8]">{reviewReason}</p> : null}
                </div>
                <div className="text-left sm:text-right">
                  <div className="font-mono text-xl font-semibold text-[#ecfdf5]">{formatInr(context.offer.currentAmountInr)}</div>
                  <div className="mt-1 text-xs text-[#96a79d]">{context.offer.acceptedAt ? formatIst(context.offer.acceptedAt) : "Awaiting review"}</div>
                </div>
              </div>
              {seller ? <SellerLimitReviewForm seller={seller} /> : null}
              {policy && context.offer.currentAmountInr > policy.maxSingleDirectP2PInr ? (
                <p className="text-sm text-[#ffd58d]">Current direct cap is {formatInr(policy.maxSingleDirectP2PInr)}. Save a reviewed limit before approval.</p>
              ) : null}
              <form action={adminResolveManualReviewOfferAction} className="grid gap-2 sm:grid-cols-[minmax(0,1fr)_auto_auto]">
                <input name="offerId" type="hidden" value={context.offer.id} />
                <input
                  className="min-h-10 min-w-0 rounded-md border border-[#4b302d] bg-[#0b0f0d] px-3 text-sm text-[#ecfdf5] outline-none focus:border-[#51d8e8]"
                  maxLength={280}
                  minLength={8}
                  name="reason"
                  placeholder="Operations decision reason"
                  required
                />
                <button className="inline-flex min-h-10 items-center justify-center rounded-md border border-[#3ee6a4]/35 bg-[#193326] px-4 py-2 text-sm font-semibold text-[#d8ffec]" name="outcome" type="submit" value="APPROVE">
                  Approve
                </button>
                <button className="inline-flex min-h-10 items-center justify-center rounded-md border border-[#ff6159]/35 bg-[#2a1211] px-4 py-2 text-sm font-semibold text-[#ffd1ce]" name="outcome" type="submit" value="REJECT">
                  Reject
                </button>
              </form>
            </article>
          );
        })}
      </div>
    </Panel>
  );
}
