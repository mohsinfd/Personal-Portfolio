import type { Prisma } from "@prisma/client";
import { getPrisma } from "@/lib/db";
import {
  estimateObservationFairValue,
  type IndependentPriceObservation,
  type PriceMarketKind,
} from "@/lib/pricing/observation-fair-value";
import type { ProviderPriceObservation } from "@/lib/pricing/providers/types";

export type ExistingPriceObservation = {
  marketHashName: string;
  priceInr: number;
  source: string;
  market: PriceMarketKind;
  observedAt: Date;
};

export type PriceObservationPersistence = {
  listTrackedMarketHashNames(now: Date): Promise<string[]>;
  listRecentObservations(since: Date): Promise<ExistingPriceObservation[]>;
  persistObservations(
    observations: ProviderPriceObservation[],
    now: Date,
  ): Promise<{ insertedObservationCount: number; refreshedListingCount: number }>;
  deleteObservationsBefore(before: Date): Promise<number>;
  recordCoverageAttempt(input: {
    attemptedMarketHashNames: string[];
    observedMarketHashNames: string[];
    now: Date;
    errorMessage?: string;
  }): Promise<void>;
  expireCoverageRequests(now: Date): Promise<number>;
};

export function createPrismaPriceObservationPersistence(): PriceObservationPersistence {
  return {
    async listTrackedMarketHashNames(now) {
      const [listings, coverageRequests] = await Promise.all([
        getPrisma().listing.findMany({
          where: { status: "ACTIVE" },
          distinct: ["marketHashName"],
          select: { marketHashName: true },
          orderBy: { marketHashName: "asc" },
        }),
        getPrisma().priceCoverageRequest.findMany({
          where: { status: { not: "EXPIRED" }, expiresAt: { gt: now } },
          select: { marketHashName: true },
          orderBy: [{ status: "asc" }, { lastRequestedAt: "desc" }],
        }),
      ]);
      return uniqueMarketHashNames([
        ...listings.map((listing) => listing.marketHashName),
        ...coverageRequests.map((request) => request.marketHashName),
      ]);
    },

    async listRecentObservations(since) {
      return getPrisma().priceObservation.findMany({
        where: { observedAt: { gte: since } },
        select: {
          marketHashName: true,
          priceInr: true,
          source: true,
          market: true,
          observedAt: true,
        },
      });
    },

    async persistObservations(observations, now) {
      if (observations.length === 0) {
        return { insertedObservationCount: 0, refreshedListingCount: 0 };
      }

      return getPrisma().$transaction(
        async (transaction) => {
          const inserted = await transaction.priceObservation.createMany({
            data: observations.map((observation) => ({
              marketHashName: observation.marketHashName,
              priceInr: observation.priceInr,
              source: observation.source,
              market: observation.market,
              reliability: observation.reliability,
              liquidityGrade: observation.liquidityGrade,
              confidence: observation.confidence,
              observedAt: observation.observedAt,
              metadataJson: observation.metadata as Prisma.InputJsonValue,
            })),
          });
          const marketHashNames = Array.from(new Set(observations.map((observation) => observation.marketHashName)));
          const [listings, recentObservations] = await Promise.all([
            transaction.listing.findMany({
              where: { status: "ACTIVE", marketHashName: { in: marketHashNames } },
              select: {
                id: true,
                marketHashName: true,
                askingPriceInr: true,
                category: true,
              },
            }),
            transaction.priceObservation.findMany({
              where: {
                marketHashName: { in: marketHashNames },
                observedAt: { gte: new Date(now.getTime() - 14 * 24 * 60 * 60 * 1_000) },
              },
              orderBy: { observedAt: "desc" },
            }),
          ]);
          const observationsByName = groupObservationsByName(recentObservations);
          let refreshedListingCount = 0;

          for (const listing of listings) {
            const pricing = estimateObservationFairValue({
              marketHashName: listing.marketHashName,
              askingPriceInr: listing.askingPriceInr,
              liquidityHint: /knife|glove/i.test(listing.category) ? "SPECIALIST" : undefined,
              observations: observationsByName.get(normalizeName(listing.marketHashName)) ?? [],
              now,
            });
            if (!pricing) continue;

            await transaction.listing.update({
              where: { id: listing.id },
              data: {
                fairLowInr: pricing.indiaCashRangeInr.low,
                fairHighInr: pricing.indiaCashRangeInr.high,
                steamReferenceInr: pricing.steamReferenceInr,
                globalCashLowInr: pricing.globalCashRangeInr.low,
                globalCashHighInr: pricing.globalCashRangeInr.high,
                liquidityGrade: pricing.liquidityGrade,
                confidence: pricing.confidence,
                priceObservedAt: pricing.observedAt,
                priceSourceCount: pricing.sourceCount,
                priceObservationCount: pricing.observationCount,
                pricingRationaleJson: pricing.rationale as Prisma.InputJsonValue,
              },
            });
            refreshedListingCount += 1;
          }

          return { insertedObservationCount: inserted.count, refreshedListingCount };
        },
        { timeout: 30_000 },
      );
    },

    async deleteObservationsBefore(before) {
      const result = await getPrisma().priceObservation.deleteMany({
        where: { observedAt: { lt: before } },
      });
      return result.count;
    },

    async recordCoverageAttempt({ attemptedMarketHashNames, observedMarketHashNames, now, errorMessage }) {
      const attemptedKeys = attemptedMarketHashNames.map(normalizeName);
      if (attemptedKeys.length === 0) return;
      const observedKeys = new Set(observedMarketHashNames.map(normalizeName));
      const coveredKeys = attemptedKeys.filter((key) => observedKeys.has(key));
      const failedKeys = attemptedKeys.filter((key) => !observedKeys.has(key));

      await getPrisma().$transaction([
        getPrisma().priceCoverageRequest.updateMany({
          where: { normalizedMarketHashName: { in: coveredKeys } },
          data: { status: "COVERED", lastSyncAttemptAt: now, lastObservedAt: now, lastError: null },
        }),
        getPrisma().priceCoverageRequest.updateMany({
          where: { normalizedMarketHashName: { in: failedKeys } },
          data: {
            status: "FAILED",
            lastSyncAttemptAt: now,
            lastError: errorMessage ?? "No configured provider returned a quote for this exact item.",
          },
        }),
      ]);
    },

    async expireCoverageRequests(now) {
      const result = await getPrisma().priceCoverageRequest.updateMany({
        where: { status: { not: "EXPIRED" }, expiresAt: { lte: now } },
        data: { status: "EXPIRED" },
      });
      return result.count;
    },
  };
}

function groupObservationsByName(
  observations: IndependentPriceObservation[],
): Map<string, IndependentPriceObservation[]> {
  const grouped = new Map<string, IndependentPriceObservation[]>();
  for (const observation of observations) {
    const key = normalizeName(observation.marketHashName);
    grouped.set(key, [...(grouped.get(key) ?? []), observation]);
  }
  return grouped;
}

function normalizeName(value: string) {
  return value.trim().toLowerCase();
}

function uniqueMarketHashNames(values: string[]) {
  const seen = new Set<string>();
  return values.filter((value) => {
    const key = normalizeName(value);
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}
