import type { LiquidityGrade, PaymentIdentityStatus, RadarItem, Verdict } from "@/lib/domain";

export type DealRiskInput = {
  sellerTrustScore: number;
  askingPriceInr: number;
  fairLowInr: number;
  fairHighInr: number;
  liquidityGrade: LiquidityGrade;
  paymentIdentityStatus: PaymentIdentityStatus;
  itemComplexity: "NORMAL" | "SPECIALIST";
  tradeProtectionRisk: "NORMAL" | "ELEVATED";
  scamFlags: string[];
  userGoal?: "PLAY" | "RESALE";
};

export function calculateDealSafetyScore(input: DealRiskInput) {
  const seller = input.sellerTrustScore;
  const price = priceAlignmentScore(input.askingPriceInr, input.fairLowInr, input.fairHighInr);
  const liquidity = liquidityScore(input.liquidityGrade);
  const payment = paymentIdentityScore(input.paymentIdentityStatus);
  const complexity = input.itemComplexity === "SPECIALIST" ? 45 : 90;
  const protection = input.tradeProtectionRisk === "ELEVATED" ? 55 : 82;
  const scam = Math.max(0, 100 - input.scamFlags.length * 25);

  return Math.round(
    seller * 0.25 +
      price * 0.2 +
      liquidity * 0.15 +
      payment * 0.15 +
      complexity * 0.1 +
      protection * 0.1 +
      scam * 0.05,
  );
}

export function getSherpaVerdict(input: DealRiskInput): Verdict {
  if (input.scamFlags.includes("KNOWN_SCAMMER")) return "HARD_AVOID";
  if (input.sellerTrustScore < 30) return "HARD_AVOID";
  if (input.sellerTrustScore < 50 && input.askingPriceInr > 5000) return "HIGH_RISK";
  if (input.askingPriceInr > input.fairHighInr * 1.15) return "NEGOTIATE";
  if (input.askingPriceInr < input.fairLowInr * 0.7) return "HIGH_RISK";
  if (input.liquidityGrade === "D" && input.userGoal === "RESALE") return "NEGOTIATE";
  if (input.itemComplexity === "SPECIALIST") return "HIGH_RISK";
  return calculateDealSafetyScore(input) >= 82 ? "GOOD_DEAL" : "FAIR_DEAL";
}

export function buildRiskRadar(input: DealRiskInput): RadarItem[] {
  return [
    {
      label: "Seller",
      state: input.sellerTrustScore >= 70 ? "SAFE" : input.sellerTrustScore >= 50 ? "CAUTION" : "RISK",
      detail: `Trust score ${input.sellerTrustScore}/100`,
    },
    {
      label: "Item",
      state: input.itemComplexity === "SPECIALIST" ? "CAUTION" : "SAFE",
      detail: input.itemComplexity === "SPECIALIST" ? "Pattern or sticker premium needs review" : "Exact asset and wear captured",
    },
    {
      label: "Price",
      state: priceAlignmentScore(input.askingPriceInr, input.fairLowInr, input.fairHighInr) >= 75 ? "SAFE" : "CAUTION",
      detail: "Compared against Indian cash fair range",
    },
    {
      label: "Payment",
      state: input.paymentIdentityStatus === "UPI_DECLARED" ? "CAUTION" : input.paymentIdentityStatus === "NOT_DECLARED" ? "RISK" : "SAFE",
      detail: input.paymentIdentityStatus === "UPI_DECLARED" ? "UPI declared, not independently verified" : "Payment identity status captured",
    },
    {
      label: "Steam Protection",
      state: input.tradeProtectionRisk === "NORMAL" ? "CAUTION" : "RISK",
      detail: "Treat as not final until the 8-day buffer expires",
    },
  ];
}

function priceAlignmentScore(askingPriceInr: number, fairLowInr: number, fairHighInr: number) {
  if (askingPriceInr >= fairLowInr && askingPriceInr <= fairHighInr) return 92;
  const fairMid = (fairLowInr + fairHighInr) / 2;
  const deviation = Math.abs((askingPriceInr - fairMid) / fairMid);
  return Math.max(20, Math.round(100 - deviation * 180));
}

function liquidityScore(grade: LiquidityGrade) {
  if (grade === "A") return 95;
  if (grade === "B") return 82;
  if (grade === "C") return 68;
  if (grade === "D") return 45;
  return 52;
}

function paymentIdentityScore(status: PaymentIdentityStatus) {
  if (status === "PARTNER_VERIFIED") return 100;
  if (status === "BUYER_CONFIRMED_MATCH") return 82;
  if (status === "UPI_DECLARED") return 62;
  return 10;
}
