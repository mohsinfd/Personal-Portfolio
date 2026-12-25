import { describe, expect, it } from "vitest";
import {
  estimateObservationFairValue,
  type IndependentPriceObservation,
  type PriceMarketKind,
} from "@/lib/pricing/observation-fair-value";

const now = new Date("2026-08-22T06:00:00.000Z");

function observation(
  source: string,
  priceInr: number,
  market: PriceMarketKind,
  overrides: Partial<IndependentPriceObservation> = {},
): IndependentPriceObservation {
  return {
    marketHashName: "AK-47 | Redline (Field-Tested)",
    priceInr,
    source,
    market,
    reliability: 85,
    liquidityGrade: "A",
    confidence: "HIGH",
    observedAt: new Date(now.getTime() - 60 * 60 * 1000),
    ...overrides,
  };
}

const healthyObservations = [
  observation("Steam Market", 10_000, "STEAM_MARKET", { reliability: 90 }),
  observation("Global cash index", 7_900, "GLOBAL_CASH"),
  observation("India community index", 8_000, "INDIA_CASH", { reliability: 80 }),
];

describe("observation fair value", () => {
  it("builds a high-confidence range from fresh independent sources", () => {
    const result = estimateObservationFairValue({
      marketHashName: healthyObservations[0].marketHashName,
      askingPriceInr: 8_100,
      observations: healthyObservations,
      now,
    });

    expect(result).not.toBeNull();
    expect(result?.confidence).toBe("HIGH");
    expect(result?.sourceCount).toBe(3);
    expect(result?.observationCount).toBe(3);
    expect(result?.indiaCashRangeInr.low).toBeLessThan(8_000);
    expect(result?.indiaCashRangeInr.high).toBeGreaterThan(8_000);
    expect(result?.steamReferenceInr).toBe(10_000);
  });

  it("does not let the seller asking price change the fair range", () => {
    const fairAsk = estimateObservationFairValue({
      marketHashName: healthyObservations[0].marketHashName,
      askingPriceInr: 8_000,
      observations: healthyObservations,
      now,
    });
    const highAsk = estimateObservationFairValue({
      marketHashName: healthyObservations[0].marketHashName,
      askingPriceInr: 50_000,
      observations: healthyObservations,
      now,
    });

    expect(fairAsk?.indiaCashRangeInr).toEqual(highAsk?.indiaCashRangeInr);
    expect(fairAsk?.verdict).not.toBe(highAsk?.verdict);
  });

  it("rejects an extreme quote without moving the range", () => {
    const baseline = estimateObservationFairValue({
      marketHashName: healthyObservations[0].marketHashName,
      askingPriceInr: 8_100,
      observations: healthyObservations,
      now,
    });
    const withOutlier = estimateObservationFairValue({
      marketHashName: healthyObservations[0].marketHashName,
      askingPriceInr: 8_100,
      observations: [...healthyObservations, observation("Thin market floor", 120_000, "GLOBAL_CASH")],
      now,
    });

    expect(withOutlier?.indiaCashRangeInr).toEqual(baseline?.indiaCashRangeInr);
    expect(withOutlier?.rejectedObservationCount).toBe(1);
  });

  it("uses only the latest observation from each source and market", () => {
    const result = estimateObservationFairValue({
      marketHashName: healthyObservations[0].marketHashName,
      askingPriceInr: 8_100,
      observations: [
        ...healthyObservations,
        observation("Global cash index", 30_000, "GLOBAL_CASH", {
          observedAt: new Date(now.getTime() - 2 * 60 * 60 * 1000),
        }),
      ],
      now,
    });

    expect(result?.observationCount).toBe(3);
    expect(result?.rejectedObservationCount).toBe(1);
    expect(result?.indiaCashRangeInr.high).toBeLessThan(10_000);
  });

  it("returns no result when every observation is stale or invalid", () => {
    const result = estimateObservationFairValue({
      marketHashName: healthyObservations[0].marketHashName,
      askingPriceInr: 8_100,
      observations: [
        observation("Old source", 8_000, "INDIA_CASH", {
          observedAt: new Date(now.getTime() - 10 * 24 * 60 * 60 * 1000),
        }),
        observation("Broken source", 0, "GLOBAL_CASH"),
      ],
      now,
    });

    expect(result).toBeNull();
  });

  it("does not mix observations from a different market hash name", () => {
    const result = estimateObservationFairValue({
      marketHashName: healthyObservations[0].marketHashName,
      askingPriceInr: 8_100,
      observations: [
        ...healthyObservations,
        observation("Wrong item source", 50_000, "INDIA_CASH", {
          marketHashName: "AWP | Asiimov (Battle-Scarred)",
        }),
      ],
      now,
    });

    expect(result?.observationCount).toBe(3);
    expect(result?.rejectedObservationCount).toBe(1);
    expect(result?.indiaCashRangeInr.high).toBeLessThan(10_000);
  });
});
