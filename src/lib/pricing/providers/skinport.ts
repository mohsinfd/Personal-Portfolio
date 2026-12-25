import type { Confidence, LiquidityGrade } from "@/lib/domain";
import { fetchEcbEurInrRate, type EurInrReferenceRate } from "@/lib/pricing/providers/ecb-eur-inr";
import type {
  PriceObservationProvider,
  PriceObservationProviderResult,
  ProviderPriceObservation,
} from "@/lib/pricing/providers/types";

type SkinportItem = {
  market_hash_name: string;
  currency: string;
  suggested_price: number | null;
  item_page: string | null;
  market_page: string | null;
  min_price: number | null;
  max_price: number | null;
  mean_price: number | null;
  median_price: number | null;
  quantity: number | null;
  updated_at: number | null;
};

type SkinportOptions = {
  marketHashNames: string[];
  now: Date;
  fetchImpl?: typeof fetch;
  fxRate?: EurInrReferenceRate;
};

const skinportItemsUrl = "https://api.skinport.com/v1/items?app_id=730&currency=EUR&tradable=0";

export const skinportPriceProvider: PriceObservationProvider = {
  id: "skinport-items",
  collect(input) {
    return collectSkinportObservations(input);
  },
};

export async function collectSkinportObservations(options: SkinportOptions): Promise<PriceObservationProviderResult> {
  const names = Array.from(new Set(options.marketHashNames.map((name) => name.trim()).filter(Boolean)));
  if (names.length === 0) {
    return { provider: skinportPriceProvider.id, fetchedAt: options.now, observations: [], warnings: [] };
  }

  const fetchImpl = options.fetchImpl ?? fetch;
  const [items, fxRate] = await Promise.all([
    fetchSkinportItems(fetchImpl),
    options.fxRate ? Promise.resolve(options.fxRate) : fetchEcbEurInrRate({ fetchImpl }),
  ]);
  const itemsByName = new Map(items.map((item) => [normalizeName(item.market_hash_name), item]));
  const observations: ProviderPriceObservation[] = [];
  const missing: string[] = [];
  const unpriced: string[] = [];

  for (const marketHashName of names) {
    const item = itemsByName.get(normalizeName(marketHashName));
    if (!item) {
      missing.push(marketHashName);
      continue;
    }

    const selected = selectSkinportReferencePrice(item);
    if (!selected) {
      unpriced.push(marketHashName);
      continue;
    }

    const quantity = item.quantity ?? 0;
    const liquidityGrade = skinportLiquidityGrade(marketHashName, quantity);
    const confidence = skinportObservationConfidence(liquidityGrade, quantity);
    const reliability = skinportReliability(quantity, selected.field);
    const priceInr = Math.round(selected.priceEur * fxRate.rate);
    const providerObservedAt = getProviderObservedAt(item.updated_at, options.now);
    const observedAt = new Date(Math.min(providerObservedAt.getTime(), fxRate.observedAt.getTime(), options.now.getTime()));
    if (priceInr <= 0) {
      unpriced.push(marketHashName);
      continue;
    }

    observations.push({
      marketHashName: item.market_hash_name,
      priceInr,
      source: "Skinport items",
      market: "GLOBAL_CASH",
      reliability,
      liquidityGrade,
      confidence,
      observedAt,
      metadata: {
        provider: "Skinport",
        providerCurrency: item.currency || "EUR",
        selectedField: selected.field,
        selectedPriceEur: selected.priceEur,
        minPriceEur: item.min_price,
        suggestedPriceEur: item.suggested_price,
        medianPriceEur: item.median_price,
        meanPriceEur: item.mean_price,
        quantity: item.quantity,
        itemPage: item.item_page,
        marketPage: item.market_page,
        providerUpdatedAt: item.updated_at ? new Date(item.updated_at * 1_000).toISOString() : null,
        ingestedAt: options.now.toISOString(),
        fxSource: fxRate.source,
        eurInrRate: fxRate.rate,
        fxObservedAt: fxRate.observedAt.toISOString(),
      },
    });
  }

  return {
    provider: skinportPriceProvider.id,
    fetchedAt: options.now,
    observations,
    warnings: [
      ...summarizeSkipped("not returned by Skinport", missing),
      ...summarizeSkipped("returned without a robust price", unpriced),
    ],
  };
}

export function selectSkinportReferencePrice(
  item: Pick<SkinportItem, "median_price" | "suggested_price" | "mean_price" | "min_price" | "quantity">,
) {
  if (isPositive(item.median_price)) return { priceEur: item.median_price, field: "median_price" as const };
  if (isPositive(item.suggested_price)) return { priceEur: item.suggested_price, field: "suggested_price" as const };
  if (isPositive(item.mean_price)) return { priceEur: item.mean_price, field: "mean_price" as const };
  if ((item.quantity ?? 0) >= 5 && isPositive(item.min_price)) return { priceEur: item.min_price, field: "min_price" as const };
  return null;
}

function fetchSkinportItems(fetchImpl: typeof fetch): Promise<SkinportItem[]> {
  return fetchWithTimeout(fetchImpl, skinportItemsUrl, {
    headers: {
      Accept: "application/json",
      "Accept-Encoding": "br",
      "User-Agent": "skinsherpa-india/0.1",
    },
  }).then(async (response) => {
    if (!response.ok) throw new Error(`Skinport items request failed with HTTP ${response.status}.`);
    const payload: unknown = await response.json();
    if (!Array.isArray(payload)) throw new Error("Skinport items response was not an array.");
    return payload as SkinportItem[];
  });
}

function skinportLiquidityGrade(marketHashName: string, quantity: number): LiquidityGrade {
  if (/^★|gloves/i.test(marketHashName)) return "SPECIALIST";
  if (quantity >= 100) return "A";
  if (quantity >= 20) return "B";
  if (quantity >= 5) return "C";
  return "D";
}

function skinportObservationConfidence(liquidityGrade: LiquidityGrade, quantity: number): Confidence {
  if (liquidityGrade === "SPECIALIST" || quantity < 5) return "LOW";
  if (quantity >= 100) return "HIGH";
  return "MEDIUM";
}

function skinportReliability(quantity: number, selectedField: string) {
  const quantityReliability = quantity >= 100 ? 88 : quantity >= 20 ? 80 : quantity >= 5 ? 68 : quantity >= 2 ? 55 : 40;
  return selectedField === "min_price" ? Math.min(quantityReliability, 60) : quantityReliability;
}

function summarizeSkipped(reason: string, names: string[]) {
  if (names.length === 0) return [];
  const preview = names.slice(0, 3).join(", ");
  return [`${names.length} tracked item${names.length === 1 ? " was" : "s were"} ${reason}: ${preview}${names.length > 3 ? ", ..." : ""}`];
}

function normalizeName(value: string) {
  return value.trim().toLowerCase();
}

function isPositive(value: number | null): value is number {
  return typeof value === "number" && Number.isFinite(value) && value > 0;
}

function getProviderObservedAt(updatedAt: number | null, fetchedAt: Date) {
  if (!updatedAt) return fetchedAt;
  const candidate = new Date(updatedAt * 1_000);
  if (Number.isNaN(candidate.getTime()) || candidate > fetchedAt) return fetchedAt;
  return candidate;
}

async function fetchWithTimeout(fetchImpl: typeof fetch, url: string, init: RequestInit) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 20_000);
  try {
    return await fetchImpl(url, { ...init, signal: controller.signal, cache: "no-store" });
  } finally {
    clearTimeout(timeout);
  }
}
