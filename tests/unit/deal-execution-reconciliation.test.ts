import { beforeEach, describe, expect, it } from "vitest";
import { getDemoStore, resetDemoStoreForTests } from "@/lib/demo-store";
import { demoRepository } from "@/lib/repositories/demo-repository";
import { buildDealExecutionIssues } from "@/lib/services/deal-execution-reconciliation";

describe("deal execution reconciliation queue", () => {
  beforeEach(() => resetDemoStoreForTests());

  it("reports reservation mismatches and expired holds without mutating state", async () => {
    const deal = await demoRepository.createDealFromListing("listing-bayonet-doppler", "user-buyer");
    const context = await demoRepository.getDealContext(deal.id);
    if (!context) throw new Error("Deal context fixture missing.");
    expect(buildDealExecutionIssues([context])).toEqual([]);

    context.deal.reservationExpiresAt = new Date("2026-08-23T00:00:00.000Z");
    context.listing.reservedByDealId = "another-deal";
    const issues = buildDealExecutionIssues([context], new Date("2026-08-24T00:00:00.000Z"));

    expect(issues.map((issue) => issue.kind)).toEqual(["RESERVATION_MISMATCH", "EXPIRED_RESERVATION"]);
    expect(deal.status).toBe("CREATED");
  });

  it("surfaces rejected proof and rollback reports as different recovery work", async () => {
    const deal = getDemoStore().deals.find((candidate) => candidate.id === "deal-protected");
    const context = deal ? await demoRepository.getDealContext(deal.id) : undefined;
    if (!deal || !context) throw new Error("Protected deal fixture missing.");
    deal.rollbackReportedAt = new Date("2026-08-24T00:00:00.000Z");
    deal.rollbackReason = "Steam shows the protected trade reversed.";
    const issues = buildDealExecutionIssues([context], new Date("2026-08-24T01:00:00.000Z"));

    expect(issues.some((issue) => issue.kind === "ROLLBACK_REPORTED")).toBe(true);
    expect(issues.find((issue) => issue.kind === "ROLLBACK_REPORTED")?.detail).toContain("reversed");
  });
});
