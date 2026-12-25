import { createPrismaPriceObservationPersistence, type ExistingPriceObservation, type PriceObservationPersistence } from "@/lib/pricing/price-observation-persistence";
import {
  createPrismaPriceSyncRunRecorder,
  type PriceProviderSyncResult,
  type PriceSyncRunRecorder,
  type PriceSyncRunResult,
} from "@/lib/pricing/price-sync-runs";
import { csfloatPriceProvider } from "@/lib/pricing/providers/csfloat";
import { skinportPriceProvider } from "@/lib/pricing/providers/skinport";
import type { PriceObservationProvider, ProviderPriceObservation } from "@/lib/pricing/providers/types";

export type PriceObservationSyncResult = PriceSyncRunResult;

type PriceObservationSyncOptions = {
  now?: Date;
  providers?: PriceObservationProvider[];
  persistence?: PriceObservationPersistence;
  recorder?: PriceSyncRunRecorder;
  maxTrackedItems?: number;
  dedupeHours?: number;
  retentionDays?: number;
};

const hourMs = 60 * 60 * 1_000;
const dayMs = 24 * hourMs;

export async function runPriceObservationSync(options: PriceObservationSyncOptions = {}): Promise<PriceObservationSyncResult> {
  const startedAt = options.now ?? new Date();
  const providers = options.providers ?? [skinportPriceProvider, csfloatPriceProvider];
  const persistence = options.persistence ?? createPrismaPriceObservationPersistence();
  const recorder = options.recorder ?? createPrismaPriceSyncRunRecorder();
  const maxTrackedItems = options.maxTrackedItems ?? positiveInteger(process.env.PRICE_SYNC_MAX_ITEMS, 500);
  const dedupeHours = options.dedupeHours ?? 4;
  const retentionDays = options.retentionDays ?? 180;
  const runId = await recorder.start(startedAt, providers.length);
  let selectedNames: string[] = [];

  try {
    const expiredCoverageCount = await persistence.expireCoverageRequests(startedAt);
    const trackedNames = await persistence.listTrackedMarketHashNames(startedAt);
    selectedNames = trackedNames.slice(0, maxTrackedItems);
    const warnings =
      trackedNames.length > selectedNames.length
        ? [`${trackedNames.length - selectedNames.length} tracked item names were skipped by PRICE_SYNC_MAX_ITEMS.`]
        : [];
    if (expiredCoverageCount > 0) warnings.push(`${expiredCoverageCount} inactive price coverage requests expired.`);

    if (selectedNames.length === 0) {
      const result: PriceObservationSyncResult = {
        status: "SKIPPED",
        startedAt,
        completedAt: new Date(),
        trackedItemCount: 0,
        providerCount: providers.length,
        successfulProviderCount: 0,
        fetchedObservationCount: 0,
        insertedObservationCount: 0,
        refreshedListingCount: 0,
        skippedDuplicateCount: 0,
        deletedExpiredCount: 0,
        providerResults: [],
        warnings: [...warnings, "No active listings or price coverage requests are available for synchronization."],
      };
      await recorder.complete(runId, result);
      return result;
    }

    const executions = await Promise.all(providers.map((provider) => executeProvider(provider, selectedNames, startedAt)));
    const successfulExecutions = executions.filter(isSuccessfulExecution);
    const providerResults = executions.map((execution) => execution.summary);
    const providerWarnings = executions.flatMap((execution) =>
      execution.ok ? execution.warnings : [`${execution.summary.provider}: ${execution.summary.errorMessage}`],
    );

    if (successfulExecutions.length === 0) {
      await persistence.recordCoverageAttempt({
        attemptedMarketHashNames: selectedNames,
        observedMarketHashNames: [],
        now: startedAt,
        errorMessage: "All configured price providers failed.",
      });
      const result: PriceObservationSyncResult = {
        status: "FAILED",
        startedAt,
        completedAt: new Date(),
        trackedItemCount: selectedNames.length,
        providerCount: providers.length,
        successfulProviderCount: 0,
        fetchedObservationCount: 0,
        insertedObservationCount: 0,
        refreshedListingCount: 0,
        skippedDuplicateCount: 0,
        deletedExpiredCount: 0,
        providerResults,
        warnings: [...warnings, ...providerWarnings],
        errorMessage: "All configured price providers failed.",
      };
      await recorder.complete(runId, result);
      return result;
    }

    const observations = successfulExecutions.flatMap((execution) => execution.observations);
    await persistence.recordCoverageAttempt({
      attemptedMarketHashNames: selectedNames,
      observedMarketHashNames: observations.map((observation) => observation.marketHashName),
      now: startedAt,
    });
    const recent = await persistence.listRecentObservations(new Date(startedAt.getTime() - dedupeHours * hourMs));
    const recentKeys = new Set(recent.map(observationKey));
    const observationsToInsert = observations.filter((observation) => !recentKeys.has(observationKey(observation)));
    const { insertedObservationCount, refreshedListingCount } = await persistence.persistObservations(
      observationsToInsert,
      startedAt,
    );
    const deletedExpiredCount = await persistence.deleteObservationsBefore(new Date(startedAt.getTime() - retentionDays * dayMs));
    const result: PriceObservationSyncResult = {
      status: successfulExecutions.length === providers.length ? "SUCCESS" : "PARTIAL",
      startedAt,
      completedAt: new Date(),
      trackedItemCount: selectedNames.length,
      providerCount: providers.length,
      successfulProviderCount: successfulExecutions.length,
      fetchedObservationCount: observations.length,
      insertedObservationCount,
      refreshedListingCount,
      skippedDuplicateCount: observations.length - observationsToInsert.length,
      deletedExpiredCount,
      providerResults,
      warnings: [...warnings, ...providerWarnings],
    };
    await recorder.complete(runId, result);
    return result;
  } catch (error) {
    const message = error instanceof Error ? error.message : "Price synchronization failed.";
    if (selectedNames.length > 0) {
      await persistence.recordCoverageAttempt({
        attemptedMarketHashNames: selectedNames,
        observedMarketHashNames: [],
        now: startedAt,
        errorMessage: message,
      }).catch(() => undefined);
    }
    await recorder.fail(runId, new Date(), message).catch(() => undefined);
    throw error;
  }
}

type ProviderExecution =
  | { ok: true; observations: ProviderPriceObservation[]; warnings: string[]; summary: PriceProviderSyncResult }
  | { ok: false; summary: PriceProviderSyncResult };

async function executeProvider(provider: PriceObservationProvider, marketHashNames: string[], now: Date): Promise<ProviderExecution> {
  const startedAtMs = Date.now();
  try {
    const result = await provider.collect({ marketHashNames, now });
    return {
      ok: true,
      observations: result.observations,
      warnings: result.warnings,
      summary: {
        provider: result.provider,
        status: "SUCCESS",
        fetchedObservationCount: result.observations.length,
        warningCount: result.warnings.length,
        durationMs: Date.now() - startedAtMs,
      },
    };
  } catch (error) {
    return {
      ok: false,
      summary: {
        provider: provider.id,
        status: "FAILED",
        fetchedObservationCount: 0,
        warningCount: 0,
        durationMs: Date.now() - startedAtMs,
        errorMessage: error instanceof Error ? error.message : "Provider failed.",
      },
    };
  }
}

function isSuccessfulExecution(execution: ProviderExecution): execution is Extract<ProviderExecution, { ok: true }> {
  return execution.ok;
}

function observationKey(observation: ExistingPriceObservation | ProviderPriceObservation) {
  return [
    observation.marketHashName.trim().toLowerCase(),
    observation.source.trim().toLowerCase(),
    observation.market,
    observation.priceInr,
  ].join("|");
}

function positiveInteger(value: string | undefined, fallback: number) {
  const parsed = Number.parseInt(value ?? "", 10);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : fallback;
}
