import { describe, expect, it, vi } from "vitest";
import type { PriceObservationPersistence } from "@/lib/pricing/price-observation-persistence";
import type { PriceSyncRunRecorder } from "@/lib/pricing/price-sync-runs";
import type { PriceObservationProvider } from "@/lib/pricing/providers/types";
import { runPriceObservationSync } from "@/lib/pricing/sync-price-observations";

const now = new Date("2026-08-23T06:00:00.000Z");

describe("price observation sync", () => {
  it("inserts changed observations, skips recent duplicates, and prunes expired history", async () => {
    const created: Array<{ marketHashName: string; priceInr: number }> = [];
    const persistNow = vi.fn();
    const deleteBefore = vi.fn(async () => 4);
    const persistence: PriceObservationPersistence = {
      listTrackedMarketHashNames: async () => ["AK-47 | Redline (Field-Tested)", "AWP | Asiimov (Battle-Scarred)"],
      listRecentObservations: async () => [
        {
          marketHashName: "AK-47 | Redline (Field-Tested)",
          priceInr: 8_000,
          source: "Skinport items",
          market: "GLOBAL_CASH",
          observedAt: new Date(now.getTime() - 60 * 60 * 1_000),
        },
      ],
      persistObservations: async (observations, observedAt) => {
        created.push(...observations);
        persistNow(observedAt);
        return { insertedObservationCount: observations.length, refreshedListingCount: 1 };
      },
      deleteObservationsBefore: deleteBefore,
      recordCoverageAttempt: vi.fn(async () => undefined),
      expireCoverageRequests: vi.fn(async () => 0),
    };

    const result = await runPriceObservationSync({
      now,
      persistence,
      providers: [providerWithPrices([8_000, 10_500])],
      recorder: noopRecorder,
    });

    expect(result).toMatchObject({
      trackedItemCount: 2,
      fetchedObservationCount: 2,
      insertedObservationCount: 1,
      refreshedListingCount: 1,
      skippedDuplicateCount: 1,
      deletedExpiredCount: 4,
      status: "SUCCESS",
      providerCount: 1,
      successfulProviderCount: 1,
    });
    expect(created).toEqual([expect.objectContaining({ marketHashName: "AWP | Asiimov (Battle-Scarred)", priceInr: 10_500 })]);
    expect(persistNow).toHaveBeenCalledWith(now);
    expect(deleteBefore).toHaveBeenCalledWith(new Date(now.getTime() - 180 * 24 * 60 * 60 * 1_000));
  });

  it("caps tracked names and reports the skipped count", async () => {
    const persistence = emptyPersistence(["Item A", "Item B", "Item C"]);
    const provider = providerWithPrices([1_000]);
    const result = await runPriceObservationSync({ now, persistence, providers: [provider], recorder: noopRecorder, maxTrackedItems: 1 });

    expect(result.trackedItemCount).toBe(1);
    expect(result.warnings[0]).toContain("2 tracked item names were skipped");
  });

  it("does not call a provider when there are no active listings", async () => {
    const collect = vi.fn();
    const provider: PriceObservationProvider = { id: "test-provider", collect };
    const result = await runPriceObservationSync({ now, persistence: emptyPersistence([]), providers: [provider], recorder: noopRecorder });

    expect(collect).not.toHaveBeenCalled();
    expect(result.status).toBe("SKIPPED");
    expect(result.warnings).toContain("No active listings or price coverage requests are available for synchronization.");
  });

  it("finishes partially when one independent provider fails", async () => {
    const completed = vi.fn();
    const recorder: PriceSyncRunRecorder = {
      start: async () => "run-partial",
      complete: completed,
      fail: vi.fn(),
    };
    const failedProvider: PriceObservationProvider = {
      id: "failed-provider",
      collect: async () => {
        throw new Error("upstream timeout");
      },
    };

    const result = await runPriceObservationSync({
      now,
      persistence: emptyPersistence(["Item A"]),
      providers: [providerWithPrices([1_500]), failedProvider],
      recorder,
    });

    expect(result).toMatchObject({
      status: "PARTIAL",
      providerCount: 2,
      successfulProviderCount: 1,
      fetchedObservationCount: 1,
      insertedObservationCount: 1,
    });
    expect(result.providerResults).toEqual([
      expect.objectContaining({ provider: "skinport-items", status: "SUCCESS" }),
      expect.objectContaining({ provider: "failed-provider", status: "FAILED", errorMessage: "upstream timeout" }),
    ]);
    expect(result.warnings).toContain("failed-provider: upstream timeout");
    expect(completed).toHaveBeenCalledWith("run-partial", expect.objectContaining({ status: "PARTIAL" }));
  });

  it("records a failed result when every provider is unavailable", async () => {
    const persist = vi.fn();
    const persistence = emptyPersistence(["Item A"]);
    persistence.persistObservations = persist;
    const failedProvider: PriceObservationProvider = {
      id: "offline",
      collect: async () => {
        throw new Error("offline");
      },
    };

    const result = await runPriceObservationSync({
      now,
      persistence,
      providers: [failedProvider],
      recorder: noopRecorder,
    });

    expect(result.status).toBe("FAILED");
    expect(result.errorMessage).toBe("All configured price providers failed.");
    expect(persist).not.toHaveBeenCalled();
  });

  it("records covered and missing requested names after a provider attempt", async () => {
    const recordCoverageAttempt = vi.fn(async () => undefined);
    const persistence = emptyPersistence(["Item A", "Item B"]);
    persistence.recordCoverageAttempt = recordCoverageAttempt;
    const provider: PriceObservationProvider = {
      id: "partial-catalog",
      async collect({ marketHashNames }) {
        return {
          provider: "partial-catalog",
          fetchedAt: now,
          warnings: [],
          observations: [{
            marketHashName: marketHashNames[0],
            priceInr: 1_200,
            source: "Partial catalog",
            market: "GLOBAL_CASH",
            reliability: 70,
            liquidityGrade: "C",
            confidence: "LOW",
            observedAt: now,
            metadata: {},
          }],
        };
      },
    };

    await runPriceObservationSync({ now, persistence, providers: [provider], recorder: noopRecorder });

    expect(recordCoverageAttempt).toHaveBeenCalledWith({
      attemptedMarketHashNames: ["Item A", "Item B"],
      observedMarketHashNames: ["Item A"],
      now,
    });
  });

  it("expires inactive coverage requests before selecting tracked names", async () => {
    const expireCoverageRequests = vi.fn(async () => 2);
    const persistence = emptyPersistence([]);
    persistence.expireCoverageRequests = expireCoverageRequests;

    const result = await runPriceObservationSync({ now, persistence, providers: [providerWithPrices([])], recorder: noopRecorder });

    expect(expireCoverageRequests).toHaveBeenCalledWith(now);
    expect(result.warnings).toContain("2 inactive price coverage requests expired.");
  });
});

function providerWithPrices(prices: number[]): PriceObservationProvider {
  return {
    id: "skinport-items",
    async collect({ marketHashNames }) {
      return {
        provider: "skinport-items",
        fetchedAt: now,
        warnings: [],
        observations: marketHashNames.map((marketHashName, index) => ({
          marketHashName,
          priceInr: prices[index] ?? prices[0],
          source: "Skinport items",
          market: "GLOBAL_CASH",
          reliability: 80,
          liquidityGrade: "B",
          confidence: "MEDIUM",
          observedAt: now,
          metadata: {},
        })),
      };
    },
  };
}

const noopRecorder: PriceSyncRunRecorder = {
  start: async () => "run-test",
  complete: async () => undefined,
  fail: async () => undefined,
};

function emptyPersistence(names: string[]): PriceObservationPersistence {
  return {
    listTrackedMarketHashNames: async () => names,
    listRecentObservations: async () => [],
    persistObservations: async (observations) => ({
      insertedObservationCount: observations.length,
      refreshedListingCount: observations.length,
    }),
    deleteObservationsBefore: async () => 0,
    recordCoverageAttempt: async () => undefined,
    expireCoverageRequests: async () => 0,
  };
}
