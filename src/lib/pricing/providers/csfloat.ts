import type { Confidence, LiquidityGrade } from "@/lib/domain";
import { fetchEcbUsdInrRate, type UsdInrReferenceRate } from "@/lib/pricing/providers/ecb-eur-inr";
import type {
  PriceObservationProvider,
  PriceObservationProviderResult,
  ProviderPriceObservation,
} from "@/lib/pricing/providers/types";

type CsfloatPrice = {
  market_hash_name: string;
  quantity: number;
  min_price: number;
};

type CsfloatOptions = {
  marketHashNames: string[];
  now: Date;
  fetchImpl?: typeof fetch;
  fxRate?: UsdInrReferenceRate;
};

const csfloatPriceListUrl = "https://csfloat.com/api/v1/listings/price-list";
const maxPriceListBytes = 10 * 1024 * 1024;

export const csfloatPriceProvider: PriceObservationProvider = {
  id: "csfloat-price-list",
  collect(input) {
    return collectCsfloatObservations(input);
  },
};

export async function collectCsfloatObservations(options: CsfloatOptions): Promise<PriceObservationProviderResult> {
  const names = Array.from(new Set(options.marketHashNames.map((name) => name.trim()).filter(Boolean)));
  if (names.length === 0) {
    return { provider: csfloatPriceProvider.id, fetchedAt: options.now, observations: [], warnings: [] };
  }

  const fetchImpl = options.fetchImpl ?? fetch;
  const [prices, fxRate] = await Promise.all([
    fetchCsfloatPriceList(fetchImpl),
    options.fxRate ? Promise.resolve(options.fxRate) : fetchEcbUsdInrRate({ fetchImpl }),
  ]);
  const priceByName = new Map(prices.map((price) => [normalizeName(price.market_hash_name), price]));
  const observations: ProviderPriceObservation[] = [];
  const missing: string[] = [];
  const thin: string[] = [];

  for (const marketHashName of names) {
    const item = priceByName.get(normalizeName(marketHashName));
    if (!item || !isPositiveInteger(item.min_price) || !isPositiveInteger(item.quantity)) {
      missing.push(marketHashName);
      continue;
    }
    if (item.quantity < 3) {
      thin.push(marketHashName);
      continue;
    }

    const liquidityGrade = csfloatLiquidityGrade(marketHashName, item.quantity);
    const priceInr = Math.round((item.min_price / 100) * fxRate.rate);
    if (priceInr <= 0) {
      missing.push(marketHashName);
      continue;
    }

    observations.push({
      marketHashName: item.market_hash_name,
      priceInr,
      source: "CSFloat price list",
      market: "GLOBAL_CASH",
      reliability: csfloatReliability(item.quantity),
      liquidityGrade,
      confidence: csfloatConfidence(liquidityGrade, item.quantity),
      observedAt: options.now,
      metadata: {
        provider: "CSFloat",
        providerCurrency: "USD",
        selectedField: "min_price",
        minPriceUsdCents: item.min_price,
        quantity: item.quantity,
        fxSource: fxRate.source,
        usdInrRate: fxRate.rate,
        eurInrRate: fxRate.eurInrRate,
        eurUsdRate: fxRate.eurUsdRate,
        fxObservedAt: fxRate.observedAt.toISOString(),
      },
    });
  }

  return {
    provider: csfloatPriceProvider.id,
    fetchedAt: options.now,
    observations,
    warnings: [
      ...summarizeSkipped("not returned with a valid price", missing),
      ...summarizeSkipped("excluded because fewer than 3 listings were available", thin),
    ],
  };
}

function fetchCsfloatPriceList(fetchImpl: typeof fetch): Promise<CsfloatPrice[]> {
  return fetchWithTimeout(fetchImpl, csfloatPriceListUrl, {
    headers: {
      Accept: "application/json",
      "Accept-Encoding": "br, gzip",
      "User-Agent": "skinsherpa-india/0.1",
    },
  }).then(async (response) => {
    if (!response.ok) throw new Error(`CSFloat price-list request failed with HTTP ${response.status}.`);
    const declaredBytes = Number.parseInt(response.headers.get("content-length") ?? "", 10);
    if (Number.isFinite(declaredBytes) && declaredBytes > maxPriceListBytes) {
      throw new Error("CSFloat price-list response exceeded the 10 MB safety limit.");
    }
    const body = await response.text();
    if (new TextEncoder().encode(body).byteLength > maxPriceListBytes) {
      throw new Error("CSFloat price-list response exceeded the 10 MB safety limit.");
    }
    let payload: unknown;
    try {
      payload = JSON.parse(body);
    } catch {
      throw new Error("CSFloat price-list response was not valid JSON.");
    }
    if (!Array.isArray(payload)) throw new Error("CSFloat price-list response was not an array.");
    return payload as CsfloatPrice[];
  });
}

function csfloatLiquidityGrade(marketHashName: string, quantity: number): LiquidityGrade {
  if (/^★|gloves/i.test(marketHashName)) return "SPECIALIST";
  if (quantity >= 500) return "A";
  if (quantity >= 100) return "B";
  if (quantity >= 20) return "C";
  return "D";
}

function csfloatConfidence(liquidityGrade: LiquidityGrade, quantity: number): Confidence {
  if (liquidityGrade === "SPECIALIST" || quantity < 20) return "LOW";
  return "MEDIUM";
}

function csfloatReliability(quantity: number) {
  if (quantity >= 500) return 76;
  if (quantity >= 100) return 72;
  if (quantity >= 20) return 64;
  if (quantity >= 5) return 56;
  return 48;
}

function summarizeSkipped(reason: string, names: string[]) {
  if (names.length === 0) return [];
  const preview = names.slice(0, 3).join(", ");
  return [`${names.length} tracked item${names.length === 1 ? " was" : "s were"} ${reason}: ${preview}${names.length > 3 ? ", ..." : ""}`];
}

function normalizeName(value: string) {
  return value.trim().toLowerCase();
}

function isPositiveInteger(value: unknown): value is number {
  return typeof value === "number" && Number.isSafeInteger(value) && value > 0;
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
