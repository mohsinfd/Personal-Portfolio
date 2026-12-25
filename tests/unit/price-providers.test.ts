import { describe, expect, it } from "vitest";
import { collectCsfloatObservations } from "@/lib/pricing/providers/csfloat";
import { deriveUsdInrRate, parseEcbEurInrCsv, parseEcbEurUsdCsv } from "@/lib/pricing/providers/ecb-eur-inr";
import { collectSkinportObservations, selectSkinportReferencePrice } from "@/lib/pricing/providers/skinport";

const now = new Date("2026-08-23T06:00:00.000Z");
const fxRate = { rate: 100, observedAt: new Date("2026-08-22T00:00:00.000Z"), source: "ECB" as const };
const usdFxRate = {
  rate: 95,
  observedAt: new Date("2026-08-22T00:00:00.000Z"),
  source: "ECB cross-rate" as const,
  eurInrRate: 111.15,
  eurUsdRate: 1.17,
};

describe("ECB EUR/INR provider", () => {
  it("parses the latest official reference observation", () => {
    const result = parseEcbEurInrCsv(
      "KEY,FREQ,CURRENCY,CURRENCY_DENOM,EXR_TYPE,EXR_SUFFIX,TIME_PERIOD,OBS_VALUE\n" +
        "EXR.D.INR.EUR.SP00.A,D,INR,EUR,SP00,A,2026-08-21,111.9595\n",
    );

    expect(result).toEqual({
      rate: 111.9595,
      observedAt: new Date("2026-08-21T00:00:00.000Z"),
      source: "ECB",
    });
  });

  it("rejects malformed or implausible observations", () => {
    expect(() =>
      parseEcbEurInrCsv(
        "KEY,FREQ,CURRENCY,CURRENCY_DENOM,EXR_TYPE,EXR_SUFFIX,TIME_PERIOD,OBS_VALUE\n" +
          "EXR.D.USD.EUR.SP00.A,D,USD,EUR,SP00,A,2026-08-21,1.2\n",
      ),
    ).toThrow(/malformed or outside a plausible range/);
  });

  it("derives INR per USD from the two official EUR reference series", () => {
    const eurInr = parseEcbEurInrCsv(
      "KEY,FREQ,CURRENCY,CURRENCY_DENOM,EXR_TYPE,EXR_SUFFIX,TIME_PERIOD,OBS_VALUE\n" +
        "EXR.D.INR.EUR.SP00.A,D,INR,EUR,SP00,A,2026-08-21,111.9595\n",
    );
    const eurUsd = parseEcbEurUsdCsv(
      "KEY,FREQ,CURRENCY,CURRENCY_DENOM,EXR_TYPE,EXR_SUFFIX,TIME_PERIOD,OBS_VALUE\n" +
        "EXR.D.USD.EUR.SP00.A,D,USD,EUR,SP00,A,2026-08-21,1.1699\n",
    );

    expect(deriveUsdInrRate(eurInr, eurUsd)).toMatchObject({
      rate: expect.closeTo(95.7, 1),
      source: "ECB cross-rate",
      eurInrRate: 111.9595,
      eurUsdRate: 1.1699,
    });
  });
});

describe("CSFloat provider", () => {
  it("converts a liquid USD-cent floor into a bounded cash observation", async () => {
    const result = await collectCsfloatObservations({
      marketHashNames: ["AK-47 | Redline (Field-Tested)"],
      now,
      fxRate: usdFxRate,
      fetchImpl: csfloatFetch([
        { market_hash_name: "AK-47 | Redline (Field-Tested)", quantity: 3_663, min_price: 2_754 },
      ]),
    });

    expect(result.observations).toEqual([
      expect.objectContaining({
        marketHashName: "AK-47 | Redline (Field-Tested)",
        priceInr: 2_616,
        source: "CSFloat price list",
        market: "GLOBAL_CASH",
        reliability: 76,
        liquidityGrade: "A",
        confidence: "MEDIUM",
      }),
    ]);
    expect(result.observations[0].metadata).toMatchObject({
      selectedField: "min_price",
      minPriceUsdCents: 2_754,
      quantity: 3_663,
      usdInrRate: 95,
    });
  });

  it("excludes a floor backed by fewer than three active listings", async () => {
    const result = await collectCsfloatObservations({
      marketHashNames: ["Thin item"],
      now,
      fxRate: usdFxRate,
      fetchImpl: csfloatFetch([{ market_hash_name: "Thin item", quantity: 2, min_price: 50_000 }]),
    });

    expect(result.observations).toHaveLength(0);
    expect(result.warnings.join(" ")).toContain("fewer than 3 listings");
  });

  it("rejects an unexpectedly large bulk response before parsing it", async () => {
    const fetchImpl = (async () =>
      new Response("[]", {
        status: 200,
        headers: { "Content-Length": String(10 * 1024 * 1024 + 1) },
      })) as typeof fetch;

    await expect(
      collectCsfloatObservations({ marketHashNames: ["Item A"], now, fxRate: usdFxRate, fetchImpl }),
    ).rejects.toThrow(/10 MB safety limit/);
  });
});

describe("Skinport provider", () => {
  it("prefers a robust median over an extreme market floor and converts it to INR", async () => {
    const result = await collectSkinportObservations({
      marketHashNames: ["AK-47 | Redline (Field-Tested)"],
      now,
      fxRate,
      fetchImpl: skinportFetch([
        skinportItem({
          market_hash_name: "AK-47 | Redline (Field-Tested)",
          min_price: 400,
          suggested_price: 82,
          median_price: 80,
          mean_price: 81,
          quantity: 120,
          updated_at: new Date("2026-08-21T12:00:00.000Z").getTime() / 1_000,
        }),
      ]),
    });

    expect(result.observations).toHaveLength(1);
    expect(result.observations[0]).toMatchObject({
      priceInr: 8_000,
      source: "Skinport items",
      market: "GLOBAL_CASH",
      reliability: 88,
      liquidityGrade: "A",
      confidence: "HIGH",
    });
    expect(result.observations[0].metadata).toMatchObject({
      selectedField: "median_price",
      selectedPriceEur: 80,
      eurInrRate: 100,
      fxSource: "ECB",
    });
    expect(result.observations[0].observedAt).toEqual(new Date("2026-08-21T12:00:00.000Z"));
    expect(result.observations[0].metadata).toMatchObject({ ingestedAt: now.toISOString() });
  });

  it("keeps knives specialist-rated even when many listings are available", async () => {
    const result = await collectSkinportObservations({
      marketHashNames: ["★ Bayonet | Doppler (Factory New)"],
      now,
      fxRate,
      fetchImpl: skinportFetch([
        skinportItem({
          market_hash_name: "★ Bayonet | Doppler (Factory New)",
          median_price: 500,
          quantity: 200,
        }),
      ]),
    });

    expect(result.observations[0]).toMatchObject({ liquidityGrade: "SPECIALIST", confidence: "LOW" });
  });

  it("does not treat a lone thin-market floor as a robust price", async () => {
    const result = await collectSkinportObservations({
      marketHashNames: ["Thin item", "Missing item"],
      now,
      fxRate,
      fetchImpl: skinportFetch([
        skinportItem({
          market_hash_name: "Thin item",
          min_price: 999,
          suggested_price: null,
          median_price: null,
          mean_price: null,
          quantity: 1,
        }),
      ]),
    });

    expect(result.observations).toHaveLength(0);
    expect(result.warnings.join(" ")).toContain("without a robust price");
    expect(result.warnings.join(" ")).toContain("not returned by Skinport");
  });

  it("uses median, suggested, mean, then a sufficiently liquid floor", () => {
    expect(selectSkinportReferencePrice({ median_price: 10, suggested_price: 9, mean_price: 8, min_price: 7, quantity: 1 })?.field).toBe("median_price");
    expect(selectSkinportReferencePrice({ median_price: null, suggested_price: 9, mean_price: 8, min_price: 7, quantity: 1 })?.field).toBe("suggested_price");
    expect(selectSkinportReferencePrice({ median_price: null, suggested_price: null, mean_price: 8, min_price: 7, quantity: 1 })?.field).toBe("mean_price");
    expect(selectSkinportReferencePrice({ median_price: null, suggested_price: null, mean_price: null, min_price: 7, quantity: 5 })?.field).toBe("min_price");
  });
});

function skinportFetch(items: unknown[]): typeof fetch {
  return (async (input) => {
    expect(String(input)).toContain("api.skinport.com/v1/items");
    return new Response(JSON.stringify(items), {
      status: 200,
      headers: { "Content-Type": "application/json" },
    });
  }) as typeof fetch;
}

function csfloatFetch(items: unknown[]): typeof fetch {
  return (async (input) => {
    expect(String(input)).toContain("csfloat.com/api/v1/listings/price-list");
    return new Response(JSON.stringify(items), {
      status: 200,
      headers: { "Content-Type": "application/json" },
    });
  }) as typeof fetch;
}

function skinportItem(overrides: Record<string, unknown>) {
  return {
    market_hash_name: "Test item",
    currency: "EUR",
    suggested_price: 10,
    item_page: "https://skinport.com/item/test",
    market_page: "https://skinport.com/market/test",
    min_price: 9,
    max_price: 12,
    mean_price: 10,
    median_price: 10,
    quantity: 20,
    updated_at: 1_787_900_000,
    ...overrides,
  };
}
