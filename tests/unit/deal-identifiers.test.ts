import { beforeEach, describe, expect, it } from "vitest";
import { resetDemoStoreForTests } from "../../src/lib/demo-store";
import { demoRepository } from "../../src/lib/repositories/demo-repository";

describe("new deal identifiers", () => {
  beforeEach(() => {
    resetDemoStoreForTests();
  });

  it("uses non-enumerable IDs and assigns the authenticated buyer", async () => {
    const deal = await demoRepository.createDealFromListing("listing-bayonet-doppler", "user-buyer");

    expect(deal.id).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i);
    expect(deal.publicCode).toMatch(/^SS-IND-[A-HJ-NP-Z2-9]{8}$/);
    expect(deal.buyerId).toBe("user-buyer");
    expect(deal.events[0]).toMatchObject({ dealId: deal.id, type: "DEAL_CREATED" });
  });

  it("does not allow sellers to buy their own listing", async () => {
    await expect(demoRepository.createDealFromListing("listing-bayonet-doppler", "user-seller")).rejects.toThrow(
      "You cannot open a deal for your own listing.",
    );
  });
});
