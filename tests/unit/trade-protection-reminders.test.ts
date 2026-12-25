import { describe, expect, it } from "vitest";
import { getDemoStore, resetDemoStoreForTests } from "../../src/lib/demo-store";
import { demoRepository } from "../../src/lib/repositories/demo-repository";

describe("trade protection reminders", () => {
  it("does not create reminders before the final 24-hour window", async () => {
    resetDemoStoreForTests();

    const run = await demoRepository.runTradeProtectionReminderJob(new Date());

    expect(run.scannedDeals).toBe(1);
    expect(run.eligibleDeals).toBe(0);
    expect(run.ensuredAlerts).toHaveLength(0);
  });

  it("creates idempotent buyer and seller check-ins near protection expiry", async () => {
    resetDemoStoreForTests();
    const protectedDeal = getDemoStore().deals.find((deal) => deal.id === "deal-protected");
    const runAt = new Date((protectedDeal?.finalizationAvailableAt?.getTime() ?? 0) - 2 * 60 * 60 * 1000);

    const firstRun = await demoRepository.runTradeProtectionReminderJob(runAt);
    const secondRun = await demoRepository.runTradeProtectionReminderJob(runAt);

    expect(firstRun.eligibleDeals).toBe(1);
    expect(firstRun.ensuredAlerts).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ audience: "BUYER", title: "Trade Protection check-in due", userId: "user-buyer" }),
        expect.objectContaining({ audience: "SELLER", title: "Trade Protection check-in due", userId: "user-seller" }),
      ]),
    );
    expect(secondRun.ensuredAlerts.map((alert) => alert.id)).toEqual(firstRun.ensuredAlerts.map((alert) => alert.id));
    expect(getDemoStore().operationalAlerts.filter((alert) => alert.title === "Trade Protection check-in due")).toHaveLength(2);
  });

  it("creates buyer, seller, and admin finalization alerts after protection expires", async () => {
    resetDemoStoreForTests();
    const protectedDeal = getDemoStore().deals.find((deal) => deal.id === "deal-protected");
    const runAt = new Date((protectedDeal?.finalizationAvailableAt?.getTime() ?? 0) + 1000);

    const run = await demoRepository.runTradeProtectionReminderJob(runAt);

    expect(run.eligibleDeals).toBe(1);
    expect(run.ensuredAlerts).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ audience: "ADMIN", title: "Trade Protection window expired" }),
        expect.objectContaining({ audience: "SELLER", title: "Deal ready to finalize", userId: "user-seller" }),
        expect.objectContaining({ audience: "BUYER", title: "Deal ready for final confirmation", userId: "user-buyer" }),
      ]),
    );
  });
});
