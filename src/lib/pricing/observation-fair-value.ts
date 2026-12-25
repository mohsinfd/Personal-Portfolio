import type { Confidence, LiquidityGrade } from "@/lib/domain";
import { getPriceVerdict, type FairValueOutput } from "@/lib/pricing/india-cash-fair-value";

export const priceMarketKinds = ["STEAM_MARKET", "GLOBAL_CASH", "INDIA_CASH", "COMMUNITY_INDEX", "MANUAL"] as const;

export type PriceMarketKind = (typeof priceMarketKinds)[number];

export type IndependentPriceObservation = {
  marketHashName: string;
  priceInr: number;
  source: string;
  market: PriceMarketKind;
  reliability: number;
  liquidityGrade: LiquidityGrade;
  confidence: Confidence;
  observedAt: Date;
};

export type ObservationFairValueOutput = FairValueOutput & {
  observedAt: Date;
  observationCount: number;
  sourceCount: number;
  rejectedObservationCount: number;
  sourceNames: string[];
  rationale: string[];
};

type ObservationFairValueInput = {
  marketHashName: string;
  askingPriceInr: number;
  observations: IndependentPriceObservation[];
  liquidityHint?: LiquidityGrade;
  now?: Date;
  maxAgeDays?: number;
};

type WeightedPoint = {
  observation: IndependentPriceObservation;
  normalizedPriceInr: number;
  weight: number;
};

const dayMs = 24 * 60 * 60 * 1000;
const futureToleranceMs = 5 * 60 * 1000;

const steamCashDiscount = {
  A: 0.22,
  B: 0.27,
  C: 0.34,
  D: 0.42,
  SPECIALIST: 0.38,
} satisfies Record<LiquidityGrade, number>;

const minimumSpread = {
  A: 0.05,
  B: 0.07,
  C: 0.1,
  D: 0.14,
  SPECIALIST: 0.16,
} satisfies Record<LiquidityGrade, number>;

const confidenceWeight: Record<Confidence, number> = {
  HIGH: 1,
  MEDIUM: 0.75,
  LOW: 0.45,
  UNKNOWN: 0.25,
};

const liquidityRank: Record<LiquidityGrade, number> = {
  A: 0,
  B: 1,
  C: 2,
  D: 3,
  SPECIALIST: 4,
};

export function estimateObservationFairValue(input: ObservationFairValueInput): ObservationFairValueOutput | null {
  const now = input.now ?? new Date();
  const maxAgeDays = input.maxAgeDays ?? (input.liquidityHint === "SPECIALIST" ? 14 : 7);
  const matchingObservations = input.observations.filter(
    (observation) => normalizeItemName(observation.marketHashName) === normalizeItemName(input.marketHashName),
  );
  const latestBySource = latestObservationPerSource(matchingObservations);
  const fresh = latestBySource.filter((observation) => isUsableObservation(observation, now, maxAgeDays));
  if (fresh.length === 0) return null;

  const liquidityGrade = input.liquidityHint ?? deriveLiquidityGrade(fresh);
  const points = fresh.map((observation) => toWeightedPoint(observation, liquidityGrade, now, maxAgeDays));
  const accepted = rejectOutliers(points, liquidityGrade);
  if (accepted.length === 0) return null;

  const midpoint = weightedPercentile(accepted, 0.5);
  const observedLow = weightedPercentile(accepted, 0.25);
  const observedHigh = weightedPercentile(accepted, 0.75);
  const spread = minimumSpread[liquidityGrade];
  const low = Math.round(Math.min(observedLow, midpoint * (1 - spread)));
  const high = Math.round(Math.max(observedHigh, midpoint * (1 + spread)));
  const sources = Array.from(new Set(accepted.map((point) => point.observation.source))).sort();
  const observedAt = new Date(Math.max(...accepted.map((point) => point.observation.observedAt.getTime())));
  const confidence = deriveConfidence(accepted, sources.length, now);
  const expectedHaircutPercent = Math.round(steamCashDiscount[liquidityGrade] * 100);
  const steamPoints = accepted.filter((point) => point.observation.market === "STEAM_MARKET");
  const globalCashPoints = accepted.filter((point) => point.observation.market === "GLOBAL_CASH");
  const steamReferenceInr = Math.round(
    steamPoints.length > 0
      ? weightedRawPrice(steamPoints, 0.5)
      : midpoint / (1 - steamCashDiscount[liquidityGrade]),
  );
  const globalCashMidpoint = globalCashPoints.length > 0 ? weightedRawPrice(globalCashPoints, 0.5) : midpoint;
  const globalCashLow = Math.round(
    globalCashPoints.length > 1
      ? weightedRawPrice(globalCashPoints, 0.25)
      : globalCashMidpoint * (1 - spread),
  );
  const globalCashHigh = Math.round(
    globalCashPoints.length > 1
      ? weightedRawPrice(globalCashPoints, 0.75)
      : globalCashMidpoint * (1 + spread),
  );
  const rejectedObservationCount = input.observations.length - accepted.length;

  return {
    steamReferenceInr,
    globalCashRangeInr: {
      low: Math.min(globalCashLow, globalCashHigh),
      high: Math.max(globalCashLow, globalCashHigh),
    },
    indiaCashRangeInr: { low, high },
    confidence,
    liquidityGrade,
    verdict: getPriceVerdict(input.askingPriceInr, low, high),
    negotiationTargetInr: Math.round(midpoint),
    expectedHaircutPercent,
    observedAt,
    observationCount: accepted.length,
    sourceCount: sources.length,
    rejectedObservationCount,
    sourceNames: sources,
    rationale: buildRationale({
      accepted,
      confidence,
      sources,
      rejectedObservationCount,
      expectedHaircutPercent,
    }),
  };
}

function latestObservationPerSource(observations: IndependentPriceObservation[]) {
  const latest = new Map<string, IndependentPriceObservation>();
  for (const observation of observations) {
    const key = `${observation.market}:${observation.source.trim().toLowerCase()}`;
    const current = latest.get(key);
    if (!current || observation.observedAt > current.observedAt) latest.set(key, observation);
  }
  return Array.from(latest.values());
}

function isUsableObservation(observation: IndependentPriceObservation, now: Date, maxAgeDays: number) {
  const ageMs = now.getTime() - observation.observedAt.getTime();
  return (
    Number.isFinite(observation.priceInr) &&
    observation.priceInr > 0 &&
    observation.source.trim().length > 0 &&
    observation.reliability > 0 &&
    observation.reliability <= 100 &&
    ageMs >= -futureToleranceMs &&
    ageMs <= maxAgeDays * dayMs
  );
}

function toWeightedPoint(
  observation: IndependentPriceObservation,
  liquidityGrade: LiquidityGrade,
  now: Date,
  maxAgeDays: number,
): WeightedPoint {
  const ageMs = Math.max(0, now.getTime() - observation.observedAt.getTime());
  const freshnessWeight = Math.max(0.25, 1 - ageMs / (maxAgeDays * dayMs));
  const normalizedPriceInr =
    observation.market === "STEAM_MARKET"
      ? observation.priceInr * (1 - steamCashDiscount[liquidityGrade])
      : observation.priceInr;

  return {
    observation,
    normalizedPriceInr,
    weight: (observation.reliability / 100) * confidenceWeight[observation.confidence] * freshnessWeight,
  };
}

function rejectOutliers(points: WeightedPoint[], liquidityGrade: LiquidityGrade) {
  if (points.length < 3) return points;
  const median = weightedPercentile(points, 0.5);
  const maxRatio = liquidityGrade === "SPECIALIST" ? 2.1 : 1.8;
  return points.filter((point) => priceRatio(point.normalizedPriceInr, median) <= maxRatio);
}

function deriveLiquidityGrade(observations: IndependentPriceObservation[]): LiquidityGrade {
  const weightedRank =
    observations.reduce((sum, observation) => sum + liquidityRank[observation.liquidityGrade] * observation.reliability, 0) /
    observations.reduce((sum, observation) => sum + observation.reliability, 0);
  const rank = Math.max(0, Math.min(4, Math.round(weightedRank)));
  return (Object.keys(liquidityRank) as LiquidityGrade[]).find((grade) => liquidityRank[grade] === rank) ?? "D";
}

function deriveConfidence(points: WeightedPoint[], sourceCount: number, now: Date): Confidence {
  const averageReliability =
    points.reduce((sum, point) => sum + point.observation.reliability, 0) / points.length;
  const oldestAgeMs = Math.max(...points.map((point) => Math.max(0, now.getTime() - point.observation.observedAt.getTime())));
  const midpoint = weightedPercentile(points, 0.5);
  const dispersion = (weightedPercentile(points, 0.75) - weightedPercentile(points, 0.25)) / midpoint;

  if (sourceCount >= 3 && averageReliability >= 75 && oldestAgeMs <= 2 * dayMs && dispersion <= 0.18) return "HIGH";
  if (sourceCount >= 2 && averageReliability >= 55 && oldestAgeMs <= 7 * dayMs && dispersion <= 0.4) return "MEDIUM";
  return "LOW";
}

function weightedPercentile(points: WeightedPoint[], percentile: number) {
  const sorted = [...points].sort((left, right) => left.normalizedPriceInr - right.normalizedPriceInr);
  const totalWeight = sorted.reduce((sum, point) => sum + point.weight, 0);
  const threshold = totalWeight * percentile;
  let cumulative = 0;
  for (const point of sorted) {
    cumulative += point.weight;
    if (cumulative >= threshold) return point.normalizedPriceInr;
  }
  return sorted.at(-1)?.normalizedPriceInr ?? 0;
}

function weightedRawPrice(points: WeightedPoint[], percentile: number) {
  return weightedPercentile(
    points.map((point) => ({ ...point, normalizedPriceInr: point.observation.priceInr })),
    percentile,
  );
}

function priceRatio(left: number, right: number) {
  return Math.max(left, right) / Math.min(left, right);
}

function normalizeItemName(value: string) {
  return value.trim().toLowerCase();
}

function buildRationale(input: {
  accepted: WeightedPoint[];
  confidence: Confidence;
  sources: string[];
  rejectedObservationCount: number;
  expectedHaircutPercent: number;
}) {
  const rationale = [
    `${input.accepted.length} fresh independent observation${input.accepted.length === 1 ? "" : "s"} from ${input.sources.length} source${input.sources.length === 1 ? "" : "s"}.`,
    `${input.confidence} confidence based on source diversity, freshness, reliability, and price agreement.`,
  ];
  if (input.accepted.some((point) => point.observation.market === "STEAM_MARKET")) {
    rationale.push(`Steam references were normalized with a ${input.expectedHaircutPercent}% cash-market adjustment.`);
  }
  if (input.rejectedObservationCount > 0) {
    rationale.push(`${input.rejectedObservationCount} duplicate, stale, invalid, or extreme observation${input.rejectedObservationCount === 1 ? " was" : "s were"} excluded.`);
  }
  return rationale;
}
