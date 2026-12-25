import { beforeEach, describe, expect, it } from "vitest";
import type { Listing, SellerProfile } from "../../src/lib/domain";
import { resetDemoStoreForTests } from "../../src/lib/demo-store";
import { demoRepository } from "../../src/lib/repositories/demo-repository";
import type { SkinCheckInput, SkinCheckPricing } from "../../src/lib/repositories/types";
import {
  buildCheckedMarketHashName,
  evaluateSkinCheck,
  isExactVerifiedListingMatch,
} from "../../src/lib/services/skin-check-evaluator";

const now = new Date("2026-08-23T10:00:00.000Z");

const listing: Listing = {
  id: "listing-redline",
  sellerId: "seller-1",
  item: {
    id: "item-redline",
    assetId: "asset-redline",
    classId: "class-redline",
    instanceId: "instance-redline",
    marketHashName: "AK-47 | Redline (Field-Tested)",
    wear: "Field-Tested",
    floatValue: 0.24,
    stickers: ["NAVI"],
    inspectLink: "steam://inspect/redline",
    imageUrl: "/skins/ak-redline.svg",
    category: "Rifle",
    tradable: true,
    marketable: true,
  },
  askingPriceInr: 8500,
  fairLowInr: 7900,
  fairHighInr: 8800,
  steamReferenceInr: 10400,
  globalCashLowInr: 7700,
  globalCashHighInr: 8600,
  liquidityGrade: "A",
  confidence: "HIGH",
  status: "ACTIVE",
  ownershipVerifiedAt: new Date(now.getTime() - 5 * 60 * 1000),
  ownershipVerificationStatus: "VERIFIED",
  createdAt: now,
};

const seller: SellerProfile = {
  id: "seller-1",
  userId: "user-seller",
  displayName: "Seller",
  trustTier: "T3_TRUSTED_SELLER",
  trustScore: 82,
  finalizedDeals: 12,
  disputeCount: 0,
  rollbackReports: 0,
  phoneVerified: true,
  upiStatus: "UPI_DECLARED",
  upiMasked: "seller***@upi",
  upiFull: "seller@upi",
  badges: [],
  isBanned: false,
  adminReviewed: true,
};

const pricing: SkinCheckPricing = {
  marketHashName: listing.item.marketHashName,
  fairLowInr: 7900,
  fairHighInr: 8800,
  negotiationTargetInr: 8350,
  steamReferenceInr: 10400,
  globalCashLowInr: 7700,
  globalCashHighInr: 8600,
  liquidityGrade: "A",
  confidence: "HIGH",
  observedAt: now,
  sourceCount: 3,
  observationCount: 3,
  sourceNames: ["CSFloat", "Skinport", "Steam"],
  rationale: ["Three fresh sources."],
};

function input(overrides: Partial<SkinCheckInput> = {}): SkinCheckInput {
  return {
    marketHashName: "AK-47 | Redline",
    wear: "Field-Tested",
    floatValue: 0.24,
    stickers: [],
    askingPriceInr: 8500,
    source: "Steam",
    sellerSteamProfileUrl: "https://steamcommunity.com/profiles/76561198000000001",
    tradeOrInspectLink: "steam://inspect/redline",
    buyerGoal: "PLAY",
    ...overrides,
  };
}

describe("Skin Check evaluator", () => {
  beforeEach(() => resetDemoStoreForTests());

  it("builds the exact market hash name without duplicating wear", () => {
    expect(buildCheckedMarketHashName("AK-47 | Redline", "Field-Tested")).toBe("AK-47 | Redline (Field-Tested)");
    expect(buildCheckedMarketHashName("AK-47 | Redline (Field-Tested)", "Field-Tested")).toBe("AK-47 | Redline (Field-Tested)");
    expect(buildCheckedMarketHashName("AK-47 | Redline (Minimal Wear)", "Field-Tested")).toBe("AK-47 | Redline (Field-Tested)");
  });

  it("offers a safer deal-room path only for an exact verified match", () => {
    const result = evaluateSkinCheck({
      input: input(),
      pricing,
      listing,
      seller,
      sellerSteamProfileUrl: "https://steamcommunity.com/profiles/76561198000000001",
      now,
    });

    expect(result.exactListingMatch).toBe(true);
    expect(result.verdict).toBe("GOOD_DEAL");
    expect(result.nextStep).toEqual({
      kind: "OPEN_VERIFIED_LISTING",
      href: "/listings/listing-redline",
      label: "Create safer deal room",
    });
  });

  it("rejects seller, wear, and sticker mismatches as exact listing matches", () => {
    expect(isExactVerifiedListingMatch(input({ wear: "Minimal Wear" }), listing, input().sellerSteamProfileUrl, now)).toBe(false);
    expect(isExactVerifiedListingMatch(input({ stickers: ["FaZe"] }), listing, input().sellerSteamProfileUrl, now)).toBe(false);
    expect(isExactVerifiedListingMatch(input(), listing, "https://steamcommunity.com/profiles/different", now)).toBe(false);
  });

  it("rejects malformed Steam URLs and trade offers for another seller", () => {
    expect(isExactVerifiedListingMatch(
      input({ tradeOrInspectLink: "https://steamcommunity.com/id/not-a-trade" }),
      listing,
      input().sellerSteamProfileUrl,
      now,
    )).toBe(false);
    expect(isExactVerifiedListingMatch(
      input({ tradeOrInspectLink: "https://steamcommunity.com/tradeoffer/new/?partner=1&token=abc" }),
      listing,
      input().sellerSteamProfileUrl,
      now,
    )).toBe(false);
    expect(isExactVerifiedListingMatch(
      input({ tradeOrInspectLink: "https://steamcommunity.com/tradeoffer/new/?partner=39734273&token=abc" }),
      listing,
      input().sellerSteamProfileUrl,
      now,
    )).toBe(true);
  });

  it("returns insufficient data instead of borrowing an unrelated listing", async () => {
    const result = await demoRepository.getSkinCheckResult(input({
      marketHashName: "M4A4 | Item That Does Not Exist",
      wear: "Factory New",
    }));

    expect(result.verdict).toBe("INSUFFICIENT_DATA");
    expect(result.pricing).toBeUndefined();
    expect(result.matchedListing).toBeUndefined();
    expect(result.nextStep.kind).toBe("WAIT_FOR_PRICING");
  });

  it("hard-avoids a non-Steam link even when price and listing data look healthy", () => {
    const result = evaluateSkinCheck({
      input: input({ tradeOrInspectLink: "https://steam-login.example/trade" }),
      pricing,
      listing,
      seller,
      sellerSteamProfileUrl: input().sellerSteamProfileUrl,
      now,
    });

    expect(result.verdict).toBe("HARD_AVOID");
    expect(result.exactListingMatch).toBe(false);
    expect(result.warnings[0]).toContain("outside Steam");
  });

  it("keeps an observation-backed price result but blocks the deal CTA when identity is unknown", () => {
    const result = evaluateSkinCheck({ input: input({ sellerSteamProfileUrl: undefined }), pricing, now });

    expect(result.verdict).toBe("HIGH_RISK");
    expect(result.pricing?.negotiationTargetInr).toBe(8350);
    expect(result.nextStep.kind).toBe("VERIFY_EXACT_ASSET");
    expect(result.safetyScore).toBeUndefined();
  });
});
