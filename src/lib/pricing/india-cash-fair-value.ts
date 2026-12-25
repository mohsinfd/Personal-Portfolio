import type { Confidence, LiquidityGrade, Verdict } from "@/lib/domain";

export type FairValueInput = {
  steamReferenceInr: number;
  globalCashLowInr?: number;
  globalCashHighInr?: number;
  liquidityGrade: LiquidityGrade;
  itemComplexity?: "NORMAL" | "SPECIALIST";
  askingPriceInr: number;
};

export type FairValueOutput = {
  steamReferenceInr: number;
  globalCashRangeInr: { low: number; high: number };
  indiaCashRangeInr: { low: number; high: number };
  confidence: Confidence;
  liquidityGrade: LiquidityGrade;
  verdict: Verdict;
  negotiationTargetInr: number;
  expectedHaircutPercent: number;
};

const liquidityDiscount = {
  A: 0.22,
  B: 0.27,
  C: 0.34,
  D: 0.42,
  SPECIALIST: 0.38,
} satisfies Record<LiquidityGrade, number>;

export function estimateIndiaCashFairValue(input: FairValueInput): FairValueOutput {
  const globalLow = input.globalCashLowInr ?? Math.round(input.steamReferenceInr * 0.76);
  const globalHigh = input.globalCashHighInr ?? Math.round(input.steamReferenceInr * 0.84);
  const discount = liquidityDiscount[input.liquidityGrade];
  const fairMid = input.steamReferenceInr * (1 - discount);
  const fairSpread = input.liquidityGrade === "A" ? 0.05 : input.liquidityGrade === "B" ? 0.07 : 0.11;
  const low = Math.round(fairMid * (1 - fairSpread));
  const high = Math.round(fairMid * (1 + fairSpread));
  const confidence: Confidence =
    input.itemComplexity === "SPECIALIST"
      ? "LOW"
      : input.liquidityGrade === "A"
        ? "HIGH"
        : input.liquidityGrade === "B"
          ? "MEDIUM"
          : "LOW";

  return {
    steamReferenceInr: input.steamReferenceInr,
    globalCashRangeInr: { low: globalLow, high: globalHigh },
    indiaCashRangeInr: { low, high },
    confidence,
    liquidityGrade: input.liquidityGrade,
    verdict: getPriceVerdict(input.askingPriceInr, low, high),
    negotiationTargetInr: Math.round((low + high) / 2),
    expectedHaircutPercent: Math.round(discount * 100),
  };
}

export function getPriceVerdict(askingPriceInr: number, fairLowInr: number, fairHighInr: number): Verdict {
  const fairMid = (fairLowInr + fairHighInr) / 2;

  if (askingPriceInr < fairLowInr * 0.7) return "HIGH_RISK";
  if (askingPriceInr <= fairHighInr && askingPriceInr >= fairLowInr) return "FAIR_DEAL";
  if (askingPriceInr <= fairMid * 0.9) return "GOOD_DEAL";
  if (askingPriceInr > fairHighInr * 1.2) return "HIGH_RISK";
  return "NEGOTIATE";
}
