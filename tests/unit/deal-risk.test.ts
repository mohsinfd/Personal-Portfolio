import { describe, expect, it } from "vitest";
import { calculateDealSafetyScore, getSherpaVerdict } from "../../src/lib/risk/scoring";

const baseInput = {
  sellerTrustScore: 82,
  askingPriceInr: 8500,
  fairLowInr: 7900,
  fairHighInr: 8800,
  liquidityGrade: "A" as const,
  paymentIdentityStatus: "UPI_DECLARED" as const,
  itemComplexity: "NORMAL" as const,
  tradeProtectionRisk: "NORMAL" as const,
  scamFlags: [],
};

describe("deal risk score", () => {
  it("produces a high safety score for a fairly priced trusted-seller listing", () => {
    expect(calculateDealSafetyScore(baseInput)).toBeGreaterThanOrEqual(78);
  });

  it("returns hard avoid for known scammer flags", () => {
    expect(getSherpaVerdict({ ...baseInput, scamFlags: ["KNOWN_SCAMMER"] })).toBe("HARD_AVOID");
  });

  it("returns negotiate when asking price is materially above Indian fair range", () => {
    expect(getSherpaVerdict({ ...baseInput, askingPriceInr: 11000 })).toBe("NEGOTIATE");
  });
});
