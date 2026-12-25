import { describe, expect, it } from "vitest";
import {
  filterAuditLogs,
  filterConsultationRequests,
  filterDisputes,
  filterDealExecutionIssues,
  filterListings,
  filterOperationalAlerts,
  filterSellers,
  getAdminFilters,
  isAdminQueueVisible,
} from "../../src/lib/admin/filters";
import { getDemoStore, getAdminDisputeCases, resetDemoStoreForTests } from "../../src/lib/demo-store";

describe("admin queue filters", () => {
  it("normalizes search params and queue visibility", () => {
    expect(getAdminFilters({ q: "  Rohan  ", queue: "sellers" })).toEqual({
      q: "Rohan",
      normalizedQuery: "rohan",
      queue: "sellers",
      hasFilters: true,
    });
    expect(getAdminFilters({ queue: "unknown" }).queue).toBe("all");
    expect(isAdminQueueVisible("all", "alerts")).toBe(true);
    expect(isAdminQueueVisible("sellers", "alerts")).toBe(false);
  });

  it("matches seeded seller, listing, alert, dispute, concierge, and audit records", () => {
    resetDemoStoreForTests();
    const store = getDemoStore();

    expect(filterSellers(store.sellers, "rohan")).toHaveLength(1);
    expect(filterListings(store.listings, "doppler")).toHaveLength(1);
    expect(filterOperationalAlerts(store.operationalAlerts, "representative session")).toHaveLength(1);
    expect(filterDisputes(getAdminDisputeCases(), "SS-TERM".toLowerCase())).toHaveLength(1);
    expect(filterConsultationRequests(store.consultationRequests, "bayonet")).toHaveLength(1);
    expect(filterAuditLogs(store.auditLogs, "tier")).toHaveLength(1);
    expect(filterDealExecutionIssues([{
      dealId: "deal-1",
      publicCode: "SS-EXEC",
      listingId: "listing-1",
      status: "TRADE_SENT",
      kind: "TRADE_STALLED",
      detail: "Buyer receipt delayed",
      detectedAt: new Date(),
    }], "receipt")).toHaveLength(1);
  });

  it("returns all records when the query is empty", () => {
    resetDemoStoreForTests();
    const store = getDemoStore();

    expect(filterSellers(store.sellers, "")).toHaveLength(store.sellers.length);
    expect(filterListings(store.listings, "")).toHaveLength(store.listings.length);
  });
});
