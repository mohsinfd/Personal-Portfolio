import { beforeEach, describe, expect, it } from "vitest";
import { getDemoStore, resetDemoStoreForTests } from "@/lib/demo-store";
import { createSteamSession } from "@/lib/auth/session";
import { demoRepository } from "@/lib/repositories/demo-repository";
import { buildMarketplace } from "@/lib/services/marketplace";

describe("verified marketplace", () => {
  beforeEach(() => {
    resetDemoStoreForTests();
  });

  it("returns only fresh active listings from eligible sellers", () => {
    const store = getDemoStore();
    const stale = store.listings.find((listing) => listing.id === "listing-awp-asiimov")!;
    stale.ownershipVerifiedAt = new Date(Date.now() - 25 * 60 * 60 * 1000);

    const result = buildMarketplace(store.listings, store.sellers);

    expect(result.items.some((item) => item.listing.id === stale.id)).toBe(false);
    expect(result.items.every((item) => item.listing.status === "ACTIVE")).toBe(true);
  });

  it("filters across item evidence and buyer decision fields", () => {
    const store = getDemoStore();
    const result = buildMarketplace(store.listings, store.sellers, new Set(), {
      search: "navi",
      category: "Rifle",
      wear: "Field-Tested",
      liquidity: "A",
      confidence: "HIGH",
      maxPriceInr: 9_000,
    });

    expect(result.items.map((item) => item.listing.id)).toEqual(["listing-ak-redline"]);
  });

  it("ranks strong in-range liquid listings ahead of overpriced alternatives", () => {
    const store = getDemoStore();
    const result = buildMarketplace(store.listings, store.sellers);

    expect(result.items[0].listing.id).toBe("listing-ak-redline");
    expect(result.items[0].pricePosition).toBe("IN_RANGE");
    expect(result.items.find((item) => item.listing.id === "listing-awp-asiimov")?.pricePosition).toBe("ABOVE_RANGE");
  });

  it("penalizes suspiciously low asks instead of rewarding them as bargains", () => {
    const store = getDemoStore();
    const suspicious = store.listings.find((listing) => listing.id === "listing-ak-redline")!;
    suspicious.askingPriceInr = Math.floor(suspicious.fairLowInr * 0.5);
    const result = buildMarketplace(store.listings, store.sellers);
    const item = result.items.find((candidate) => candidate.listing.id === suspicious.id)!;

    expect(item.suspiciouslyLow).toBe(true);
    expect(result.items[0].listing.id).not.toBe(suspicious.id);
  });

  it("marks listings above the seller direct limit for manual review", () => {
    const store = getDemoStore();
    const highValueListing = store.listings.find((listing) => listing.id === "listing-bayonet-doppler")!;
    highValueListing.askingPriceInr = 75_000;
    const result = buildMarketplace(store.listings, store.sellers);
    const highValue = result.items.find((item) => item.listing.id === "listing-bayonet-doppler");

    expect(highValue?.requiresManualReview).toBe(true);
  });

  it("returns a privacy-safe seller summary and shortlist state", () => {
    const store = getDemoStore();
    const result = buildMarketplace(store.listings, store.sellers, new Set(["listing-ak-redline"]));
    const item = result.items.find((candidate) => candidate.listing.id === "listing-ak-redline")!;

    expect(item.shortlisted).toBe(true);
    expect(item.seller).not.toHaveProperty("upiFull");
    expect(item.seller).not.toHaveProperty("upiMasked");
    expect(item.seller).not.toHaveProperty("userId");
  });

  it("persists idempotent shortlist changes for the signed-in buyer", async () => {
    const buyer = createSteamSession("76561199000000001", "BUYER", "demo");
    await demoRepository.setListingShortlisted("listing-awp-asiimov", buyer, true);
    await demoRepository.setListingShortlisted("listing-awp-asiimov", buyer, true);

    expect((await demoRepository.getShortlistForSession(buyer)).map((item) => item.listing.id)).toEqual([
      "listing-awp-asiimov",
      "listing-ak-redline",
    ]);

    await demoRepository.setListingShortlisted("listing-awp-asiimov", buyer, false);
    expect((await demoRepository.getShortlistForSession(buyer)).map((item) => item.listing.id)).toEqual([
      "listing-ak-redline",
    ]);
  });

  it("blocks sellers from shortlisting their own listing", async () => {
    const seller = createSteamSession("76561199000000002", "SELLER", "demo");
    await expect(demoRepository.setListingShortlisted("listing-ak-redline", seller, true)).rejects.toThrow(
      /own listing/,
    );
  });
});
