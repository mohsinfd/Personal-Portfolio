import type { Prisma } from "@prisma/client";
import { getPrisma } from "@/lib/db";
import { isPrismaRepositoryEnabled } from "@/lib/repositories/repository";

export const priceSyncRunStatuses = ["RUNNING", "SUCCESS", "PARTIAL", "FAILED", "SKIPPED"] as const;
export type PriceSyncRunStatus = (typeof priceSyncRunStatuses)[number];

export type PriceProviderSyncResult = {
  provider: string;
  status: "SUCCESS" | "FAILED";
  fetchedObservationCount: number;
  warningCount: number;
  durationMs: number;
  errorMessage?: string;
};

export type PriceSyncRunResult = {
  status: PriceSyncRunStatus;
  startedAt: Date;
  completedAt: Date;
  trackedItemCount: number;
  providerCount: number;
  successfulProviderCount: number;
  fetchedObservationCount: number;
  insertedObservationCount: number;
  refreshedListingCount: number;
  skippedDuplicateCount: number;
  deletedExpiredCount: number;
  providerResults: PriceProviderSyncResult[];
  warnings: string[];
  errorMessage?: string;
};

export type PriceSyncRunRecorder = {
  start(startedAt: Date, providerCount: number): Promise<string>;
  complete(id: string, result: PriceSyncRunResult): Promise<void>;
  fail(id: string, completedAt: Date, errorMessage: string): Promise<void>;
};

export type PriceSyncRunSummary = PriceSyncRunResult & { id: string };

export function createPrismaPriceSyncRunRecorder(): PriceSyncRunRecorder {
  return {
    async start(startedAt, providerCount) {
      const run = await getPrisma().priceSyncRun.create({
        data: { startedAt, providerCount },
        select: { id: true },
      });
      return run.id;
    },

    async complete(id, result) {
      await getPrisma().priceSyncRun.update({
        where: { id },
        data: {
          status: result.status,
          completedAt: result.completedAt,
          trackedItemCount: result.trackedItemCount,
          providerCount: result.providerCount,
          successfulProviderCount: result.successfulProviderCount,
          fetchedObservationCount: result.fetchedObservationCount,
          insertedObservationCount: result.insertedObservationCount,
          refreshedListingCount: result.refreshedListingCount,
          skippedDuplicateCount: result.skippedDuplicateCount,
          deletedExpiredCount: result.deletedExpiredCount,
          providerResultsJson: result.providerResults as Prisma.InputJsonValue,
          warningsJson: result.warnings as Prisma.InputJsonValue,
          errorMessage: result.errorMessage ?? null,
        },
      });
    },

    async fail(id, completedAt, errorMessage) {
      await getPrisma().priceSyncRun.update({
        where: { id },
        data: { status: "FAILED", completedAt, errorMessage },
      });
    },
  };
}

export async function getRecentPriceSyncRuns(limit = 8): Promise<PriceSyncRunSummary[]> {
  if (!isPrismaRepositoryEnabled()) return [];
  const runs = await getPrisma().priceSyncRun.findMany({
    orderBy: { startedAt: "desc" },
    take: Math.max(1, Math.min(limit, 25)),
  });

  return runs.map((run) => ({
    id: run.id,
    status: run.status,
    startedAt: run.startedAt,
    completedAt: run.completedAt ?? run.startedAt,
    trackedItemCount: run.trackedItemCount,
    providerCount: run.providerCount,
    successfulProviderCount: run.successfulProviderCount,
    fetchedObservationCount: run.fetchedObservationCount,
    insertedObservationCount: run.insertedObservationCount,
    refreshedListingCount: run.refreshedListingCount,
    skippedDuplicateCount: run.skippedDuplicateCount,
    deletedExpiredCount: run.deletedExpiredCount,
    providerResults: parseProviderResults(run.providerResultsJson),
    warnings: parseWarnings(run.warningsJson),
    errorMessage: run.errorMessage ?? undefined,
  }));
}

function parseProviderResults(value: Prisma.JsonValue): PriceProviderSyncResult[] {
  if (!Array.isArray(value)) return [];
  return value.flatMap((entry) => {
    if (!entry || Array.isArray(entry) || typeof entry !== "object") return [];
    const provider = typeof entry.provider === "string" ? entry.provider : "unknown";
    const status = entry.status === "SUCCESS" || entry.status === "FAILED" ? entry.status : null;
    if (!status) return [];
    return [{
      provider,
      status,
      fetchedObservationCount: finiteNumber(entry.fetchedObservationCount),
      warningCount: finiteNumber(entry.warningCount),
      durationMs: finiteNumber(entry.durationMs),
      ...(typeof entry.errorMessage === "string" ? { errorMessage: entry.errorMessage } : {}),
    }];
  });
}

function parseWarnings(value: Prisma.JsonValue) {
  return Array.isArray(value) ? value.filter((warning): warning is string => typeof warning === "string") : [];
}

function finiteNumber(value: unknown) {
  return typeof value === "number" && Number.isFinite(value) ? value : 0;
}
