import { beforeEach, describe, expect, it } from "vitest";
import { getDemoStore, resetDemoStoreForTests, runShortlistAlertJob } from "@/lib/demo-store";
import { formatInr } from "@/lib/format";
import { evaluateShortlistChange } from "@/lib/services/shortlist-alerts";

describe("shortlist alerts", () => {
  beforeEach(() => {
    resetDemoStoreForTests();
  });

  it("ignores price noise below both material thresholds", () => {
    const store = getDemoStore();
    const entry = store.listingShortlist[0];
    const listing = store.listings.find((candidate) => candidate.id === entry.listingId)!;
    listing.askingPriceInr -= 400;

    const result = evaluateShortlistChange(entry, listing, entry.userId);

    expect(result.alert).toBeUndefined();
    expect(result.nextSnapshot.askingPriceInrSnapshot).toBe(8_500);
  });

  it("creates one informative alert for a material price drop", () => {
    const store = getDemoStore();
    const entry = store.listingShortlist[0];
    const listing = store.listings.find((candidate) => candidate.id === entry.listingId)!;
    listing.askingPriceInr = 7_500;

    const first = runShortlistAlertJob(new Date("2026-08-23T18:10:00Z"));
    const second = runShortlistAlertJob(new Date("2026-08-23T19:10:00Z"));

    expect(first.createdAlerts).toBe(1);
    expect(second.createdAlerts).toBe(0);
    expect(store.operationalAlerts[0]).toMatchObject({
      userId: "user-buyer",
      entityType: "LISTING_SHORTLIST",
      title: "Shortlisted price dropped",
      severity: "INFO",
    });
    expect(store.operationalAlerts[0].body).toContain(formatInr(8_500));
    expect(store.operationalAlerts[0].body).toContain(formatInr(7_500));
  });

  it("alerts when an exact asset becomes stale and again when it is verified", () => {
    const store = getDemoStore();
    const entry = store.listingShortlist[0];
    const listing = store.listings.find((candidate) => candidate.id === entry.listingId)!;
    listing.status = "STALE";
    listing.ownershipVerificationStatus = "STALE";

    const staleRun = runShortlistAlertJob();
    listing.status = "ACTIVE";
    listing.ownershipVerificationStatus = "VERIFIED";
    listing.ownershipVerifiedAt = new Date();
    const verifiedRun = runShortlistAlertJob();

    expect(staleRun.createdAlerts).toBe(1);
    expect(verifiedRun.createdAlerts).toBe(1);
    expect(store.operationalAlerts.slice(0, 2).map((alert) => alert.title)).toEqual([
      "Shortlisted listing verified again",
      "Shortlisted listing needs review",
    ]);
  });
});
