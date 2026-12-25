import { describe, expect, it } from "vitest";
import { createSteamSession } from "../../src/lib/auth/session";
import { resetDemoStoreForTests } from "../../src/lib/demo-store";
import { demoRepository } from "../../src/lib/repositories/demo-repository";

describe("user dashboard", () => {
  it("assembles seller listings, deals, limits, and scoped alerts", async () => {
    resetDemoStoreForTests();
    const session = createSteamSession("76561199000000002", "SELLER", "demo");
    session.displayName = "RohanSkins";

    const dashboard = await demoRepository.getUserDashboard(session);
    const sellerId = dashboard.seller?.id;

    expect(dashboard.user?.id).toBe("user-seller");
    expect(sellerId).toBe("seller-rohan");
    expect(dashboard.listings.map((listing) => listing.id)).toEqual(
      expect.arrayContaining(["listing-ak-redline", "listing-awp-asiimov", "listing-bayonet-doppler"]),
    );
    expect(dashboard.dealContexts.length).toBeGreaterThan(0);
    expect(dashboard.dealContexts.every((context) => context.deal.sellerId === sellerId)).toBe(true);
    expect(dashboard.alerts.map((alert) => alert.id)).toContain("alert-seed-seller-payment-proof");
    expect(dashboard.alerts.map((alert) => alert.id)).not.toContain("alert-seed-buyer-payment-proof");
    expect(dashboard.shortlist).toHaveLength(0);
  });

  it("keeps buyer dashboards free of seller inventory", async () => {
    resetDemoStoreForTests();
    const session = createSteamSession("76561199000000001", "BUYER", "demo");
    session.displayName = "Aarav";

    const dashboard = await demoRepository.getUserDashboard(session);

    expect(dashboard.user?.id).toBe("user-buyer");
    expect(dashboard.seller).toBeUndefined();
    expect(dashboard.listings).toHaveLength(0);
    expect(dashboard.dealContexts.length).toBeGreaterThan(0);
    expect(dashboard.dealContexts.every((context) => context.deal.buyerId === "user-buyer")).toBe(true);
    expect(dashboard.alerts.map((alert) => alert.id)).toContain("alert-seed-buyer-payment-proof");
    expect(dashboard.alerts.map((alert) => alert.id)).not.toContain("alert-seed-seller-payment-proof");
    expect(dashboard.shortlist.map((item) => item.listing.id)).toEqual(["listing-ak-redline"]);
  });
});
