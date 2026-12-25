import { describe, expect, it } from "vitest";
import { calculateSellerTrustScore, canSellerCreateListing, canSellerOpenDeal, evaluateSellerTrust } from "../../src/lib/trust/scoring";
import { getDemoStore, resetDemoStoreForTests, upsertSteamSellerSession } from "../../src/lib/demo-store";
import { getSellerTransactionLimitTier } from "../../src/lib/trust/transaction-limits";
import type { SellerProfile } from "../../src/lib/domain";

describe("seller trust score", () => {
  it("weights verified identity, ownership, finalized deals, and dispute history", () => {
    const score = calculateSellerTrustScore({
      steamProfileScore: 80,
      ownershipVerificationScore: 100,
      phoneVerificationScore: 100,
      paymentIdentityScore: 60,
      finalizedDealScore: 80,
      disputeScore: 100,
      adminReviewScore: 100,
    });

    expect(score).toBe(87);
  });

  it("explains the seeded seller score with stable positive and caution reasons", () => {
    const evaluation = evaluateSellerTrust(buildSeller({
      trustScore: 82,
      finalizedDeals: 12,
      phoneVerified: true,
      upiStatus: "UPI_DECLARED",
      adminReviewed: true,
    }), true);

    expect(evaluation.score).toBe(82);
    expect(evaluation.modelVersion).toBe("seller-trust-v1");
    expect(evaluation.reasons).toEqual(expect.arrayContaining([
      expect.objectContaining({ code: "OWNERSHIP_VERIFIED", points: 20, tone: "POSITIVE" }),
      expect.objectContaining({ code: "PAYMENT_IDENTITY", tone: "CAUTION" }),
      expect.objectContaining({ code: "CLEAN_DISPUTE_HISTORY", points: 15 }),
    ]));
  });

  it("applies rollback penalties and makes a suspension override the score to zero", () => {
    const evaluation = evaluateSellerTrust(buildSeller({ rollbackReports: 1, isBanned: true }), true);

    expect(evaluation.score).toBe(0);
    expect(evaluation.reasons).toEqual(expect.arrayContaining([
      expect.objectContaining({ code: "ROLLBACK_REPORTS", points: -20, tone: "RISK" }),
      expect.objectContaining({ code: "SELLER_BANNED", tone: "RISK" }),
    ]));
  });

  it("keeps visible reason contributions equal to the displayed score", () => {
    const sellers = [
      buildSeller({ upiStatus: "NOT_DECLARED", finalizedDeals: 0, adminReviewed: false }),
      buildSeller({ upiStatus: "BUYER_CONFIRMED_MATCH", finalizedDeals: 7, disputeCount: 1 }),
      buildSeller({ upiStatus: "PARTNER_VERIFIED", finalizedDeals: 31, rollbackReports: 1 }),
      buildSeller({ isBanned: true, disputeCount: 2, rollbackReports: 2 }),
    ];

    for (const seller of sellers) {
      const evaluation = evaluateSellerTrust(seller, true);
      expect(evaluation.reasons.reduce((sum, reason) => sum + reason.points, 0)).toBe(evaluation.score);
    }
  });

  it("does not append duplicate snapshots when trust inputs are unchanged", () => {
    resetDemoStoreForTests();
    const session = {
      steamId64: "76561199000000002",
      displayName: "RohanSkins",
      profileUrl: "https://steamcommunity.com/profiles/76561199000000002",
      role: "SELLER" as const,
      authSource: "demo" as const,
      issuedAt: Date.now(),
    };

    upsertSteamSellerSession(session);
    upsertSteamSellerSession(session);

    expect(getDemoStore().trustScoreSnapshots).toHaveLength(1);
    expect(getDemoStore().trustScoreSnapshots[0].trigger).toBe("BACKFILL");
  });

  it("blocks banned sellers from creating listings", () => {
    const seller: SellerProfile = {
      id: "seller-banned",
      userId: "user-banned",
      displayName: "Banned",
      trustTier: "T3_TRUSTED_SELLER",
      trustScore: 90,
      finalizedDeals: 20,
      disputeCount: 0,
      rollbackReports: 0,
      phoneVerified: true,
      upiStatus: "UPI_DECLARED",
      upiMasked: "ban***@upi",
      upiFull: "banned@upi",
      badges: [],
      isBanned: true,
      adminReviewed: true,
    };

    expect(canSellerCreateListing(seller, 1000)).toEqual({
      allowed: false,
      reason: "Banned seller cannot transact.",
      tier: expect.objectContaining({ code: "TL0_NEW" }),
      projectedExposureInr: 0,
    });
  });

  it("rewards clean finalized history with a higher transaction tier", () => {
    const seller = buildSeller({
      trustScore: 82,
      finalizedDeals: 12,
      phoneVerified: true,
      upiStatus: "UPI_DECLARED",
      adminReviewed: true,
    });

    const tier = getSellerTransactionLimitTier(seller);
    expect(tier.code).toBe("TL5_PROVEN");
    expect(canSellerCreateListing(seller, 47200).allowed).toBe(true);
  });

  it("keeps new sellers on low limits even when Steam is connected", () => {
    const seller = buildSeller({
      trustScore: 35,
      finalizedDeals: 0,
      phoneVerified: false,
      upiStatus: "NOT_DECLARED",
      adminReviewed: false,
    });

    expect(getSellerTransactionLimitTier(seller).code).toBe("TL1_STEAM_LINKED");
    expect(canSellerCreateListing(seller, 5000).allowed).toBe(false);
  });

  it("blocks deal creation when open room exposure exceeds the seller tier", () => {
    const seller = buildSeller({
      trustScore: 75,
      finalizedDeals: 10,
      phoneVerified: true,
      upiStatus: "UPI_DECLARED",
      adminReviewed: true,
    });

    expect(
      canSellerOpenDeal(seller, 50000, {
        liveDealValueInr: 100000,
        openDealCount: 4,
      }),
    ).toEqual({
      allowed: false,
      reason: "Proven seller active exposure cap is INR 125000.",
      tier: expect.objectContaining({ code: "TL5_PROVEN" }),
      projectedExposureInr: 150000,
    });
  });

  it("honors manual admin caps even when the seller earned a higher tier", () => {
    const seller = buildSeller({
      trustScore: 82,
      finalizedDeals: 20,
      phoneVerified: true,
      upiStatus: "UPI_DECLARED",
      adminReviewed: true,
      transactionLimitTierOverride: "TL6_TRUSTED",
      manualMaxSingleDirectP2PInr: 12000,
      transactionLimitNote: "Temporary cap after manual review.",
    });

    expect(canSellerCreateListing(seller, 15000)).toEqual({
      allowed: false,
      reason: "Trusted desk limit allows direct P2P deals up to INR 12000.",
      tier: expect.objectContaining({ code: "TL6_TRUSTED" }),
      projectedExposureInr: 15000,
    });
  });
});

function buildSeller(overrides: Partial<SellerProfile> = {}): SellerProfile {
  return {
    id: "seller-test",
    userId: "user-test",
    displayName: "Seller",
    trustTier: "T3_TRUSTED_SELLER",
    trustScore: 70,
    finalizedDeals: 5,
    disputeCount: 0,
    rollbackReports: 0,
    phoneVerified: true,
    upiStatus: "UPI_DECLARED",
    upiMasked: "seller***@upi",
    upiFull: "seller@upi",
    badges: [],
    isBanned: false,
    adminReviewed: true,
    ...overrides,
  };
}
