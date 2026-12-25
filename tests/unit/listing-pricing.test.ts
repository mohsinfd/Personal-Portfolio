import { beforeEach, describe, expect, it } from "vitest";
import { createSteamSession } from "@/lib/auth/session";
import {
  createListingFromInventoryItem,
  getDemoStore,
  resetDemoStoreForTests,
} from "@/lib/demo-store";

describe("listing price integrity", () => {
  beforeEach(() => {
    resetDemoStoreForTests();
  });

  it("copies an independent comparable instead of anchoring fair value to the seller ask", () => {
    const comparable = getDemoStore().listings[0];
    const session = createSteamSession("76561199000000002", "SELLER", "demo");
    const listing = createListingFromInventoryItem({
      session,
      askingPriceInr: 6_500,
      item: {
        ...comparable.item,
        id: "item-independent-price-test",
        assetId: "asset-independent-price-test",
      },
    });

    expect(listing.fairLowInr).toBe(comparable.fairLowInr);
    expect(listing.fairHighInr).toBe(comparable.fairHighInr);
    expect(listing.fairLowInr).not.toBe(Math.round(6_500 * 0.9));
  });

  it("refuses to invent a range when no independent comparable exists", () => {
    const session = createSteamSession("76561199000000002", "SELLER", "demo");
    const template = getDemoStore().listings[0].item;

    expect(() =>
      createListingFromInventoryItem({
        session,
        askingPriceInr: 12_000,
        item: {
          ...template,
          id: "item-unpriced-test",
          assetId: "asset-unpriced-test",
          marketHashName: "Unpriced test item",
        },
      }),
    ).toThrow(/No independent demo-market observation/);
  });
});
