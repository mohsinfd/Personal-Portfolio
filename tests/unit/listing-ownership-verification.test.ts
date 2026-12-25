import { describe, expect, it } from "vitest";
import type { Listing } from "../../src/lib/domain";
import {
  DEAL_OWNERSHIP_FRESHNESS_MS,
  LISTING_STALE_AFTER_MS,
  evaluateExactListingAsset,
  isListingOwnershipFresh,
  requireVerifiedListingOwnership,
  verifyListingOwnership,
} from "../../src/lib/services/listing-ownership-verification";
import type { SkinSherpaRepository } from "../../src/lib/repositories/types";

const now = new Date("2026-08-23T10:00:00.000Z");

function listing(overrides: Partial<Listing> = {}): Listing {
  return {
    id: "listing-1",
    sellerId: "seller-1",
    item: {
      id: "item-1",
      assetId: "asset-1",
      classId: "class-1",
      instanceId: "instance-1",
      marketHashName: "AK-47 | Redline (Field-Tested)",
      wear: "Field-Tested",
      stickers: [],
      inspectLink: "steam://inspect/asset-1",
      imageUrl: "/skin.png",
      category: "Rifle",
      tradable: true,
      marketable: true,
    },
    askingPriceInr: 1000,
    fairLowInr: 900,
    fairHighInr: 1100,
    steamReferenceInr: 1200,
    globalCashLowInr: 850,
    globalCashHighInr: 1050,
    liquidityGrade: "A",
    confidence: "HIGH",
    status: "ACTIVE",
    ownershipVerifiedAt: now,
    ownershipVerificationStatus: "VERIFIED",
    createdAt: now,
    ...overrides,
  };
}

describe("listing ownership verification", () => {
  it("enforces the 30-minute deal gate and 24-hour listing expiry independently", () => {
    const checked29MinutesAgo = listing({
      ownershipVerifiedAt: new Date(now.getTime() - 29 * 60 * 1000),
    });
    const checked31MinutesAgo = listing({
      ownershipVerifiedAt: new Date(now.getTime() - 31 * 60 * 1000),
    });

    expect(isListingOwnershipFresh(checked29MinutesAgo, DEAL_OWNERSHIP_FRESHNESS_MS, now)).toBe(true);
    expect(isListingOwnershipFresh(checked31MinutesAgo, DEAL_OWNERSHIP_FRESHNESS_MS, now)).toBe(false);
    expect(isListingOwnershipFresh(checked31MinutesAgo, LISTING_STALE_AFTER_MS, now)).toBe(true);
  });

  it("rejects a missing exact asset even when a similarly named asset exists", () => {
    const result = evaluateExactListingAsset(listing(), {
      steamId64: "steam-seller",
      source: "steam-public",
      status: "OK",
      items: [{ ...listing().item, id: "item-2", assetId: "asset-2" }],
      refreshedAt: now,
    });

    expect(result.status).toBe("ASSET_NOT_FOUND");
  });

  it("rejects an exact asset that is not currently tradable", () => {
    const result = evaluateExactListingAsset(listing(), {
      steamId64: "steam-seller",
      source: "steam-public",
      status: "OK",
      items: [{ ...listing().item, tradable: false }],
      refreshedAt: now,
    });

    expect(result.status).toBe("NOT_TRADABLE");
  });

  it("requires active listings by default and reserved listings at deal execution boundaries", () => {
    const reserved = listing({ status: "RESERVED", reservedByDealId: "deal-1" });
    const result = { listing: reserved, status: "VERIFIED" as const, verified: true };

    expect(() => requireVerifiedListingOwnership(result, "Listing refresh")).toThrow(/status is reserved/);
    expect(requireVerifiedListingOwnership(result, "Payment detail reveal", ["RESERVED"])).toBe(reserved);
  });

  it("persists provider failures with their trigger and reason", async () => {
    const records: unknown[] = [];
    const repository = {
      getListingOwnershipContext: async () => ({
        listing: listing(),
        sellerSteamId64: "steam-seller",
      }),
      recordListingOwnershipVerification: async (input: unknown) => {
        records.push(input);
        return listing({ status: "STALE", ownershipVerificationStatus: "INVENTORY_PRIVATE" });
      },
    } as unknown as SkinSherpaRepository;

    const result = await verifyListingOwnership(repository, "listing-1", "PAYMENT_REVEAL", {
      actorSteamId64: "steam-buyer",
      providerFactory: () => ({
        refreshInventory: async () => ({
          steamId64: "steam-seller",
          source: "steam-public",
          status: "PRIVATE_OR_UNAVAILABLE",
          items: [],
          message: "Inventory is private.",
          refreshedAt: now,
        }),
      }),
    });

    expect(result.verified).toBe(false);
    expect(result.status).toBe("INVENTORY_PRIVATE");
    expect(records).toEqual([
      expect.objectContaining({
        trigger: "PAYMENT_REVEAL",
        status: "INVENTORY_PRIVATE",
        failureReason: "Inventory is private.",
        actorSteamId64: "steam-buyer",
      }),
    ]);
  });
});
