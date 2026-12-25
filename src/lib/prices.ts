import type { PriceFetchResult, PriceQuote } from "@/lib/types";

type SkinportItem = {
  market_hash_name: string;
  currency: string;
  suggested_price: number | null;
  item_page: string | null;
  market_page: string | null;
  min_price: number | null;
  mean_price: number | null;
  median_price: number | null;
  quantity: number | null;
  updated_at: number | null;
};

type SteamOverviewResponse = {
  success?: boolean;
  lowest_price?: string;
  median_price?: string;
  volume?: string;
};

const STEAM_CURRENCY_TO_ISO: Record<string, string> = {
  "1": "USD",
  "2": "GBP",
  "3": "EUR",
  "5": "RUB",
  "7": "BRL",
  "20": "INR",
};

export async function fetchMarketPrices(
  marketHashNames: string[],
  currency = process.env.PRICE_CURRENCY ?? "INR",
): Promise<PriceFetchResult> {
  const uniqueNames = Array.from(new Set(marketHashNames.filter(Boolean)));
  const warnings: string[] = [];

  if (uniqueNames.length === 0) {
    return {
      quotes: {},
      currency,
      provider: "none",
      warnings: ["No marketable item names were available for pricing."],
    };
  }

  const quotes: Record<string, PriceQuote> = {};

  try {
    const skinportResult = await fetchSkinportPrices(currency);

    for (const name of uniqueNames) {
      const quote = skinportResult.quotes[name];
      if (quote) {
        quotes[name] = quote;
      }
    }
    warnings.push(...skinportResult.warnings);
  } catch (error) {
    warnings.push(`Skinport pricing failed: ${errorMessage(error)}`);
  }

  const missingNames = uniqueNames.filter((name) => !quotes[name]);
  const thinNames = uniqueNames
    .filter((name) => {
      const quote = quotes[name];
      return quote?.source === "Skinport" && (quote.quantity === null || quote.quantity <= 3);
    })
    .sort((left, right) => (quotes[right]?.price ?? 0) - (quotes[left]?.price ?? 0));
  const steamCandidates = Array.from(new Set([...thinNames, ...missingNames]));

  if (steamCandidates.length > 0) {
    const fallbackLimit = Number.parseInt(process.env.MAX_STEAM_PRICE_LOOKUPS ?? "35", 10);
    const limitedNames = steamCandidates.slice(0, Math.max(fallbackLimit, 0));

    if (limitedNames.length > 0) {
      const fallback = await fetchSteamOverviewPrices(limitedNames);
      if (fallback.currency === currency) {
        for (const [name, steamQuote] of Object.entries(fallback.quotes)) {
          const skinportQuote = quotes[name];
          if (!skinportQuote) {
            quotes[name] = steamQuote;
            continue;
          }

          const disagreement = quoteDisagreementRatio(skinportQuote.price, steamQuote.price);
          if (disagreement !== null && disagreement >= 2) {
            warnings.push(
              `${name}: thin-market Skinport quote disagrees with Steam Market by ${disagreement.toFixed(2)}x; the robust Skinport estimate was retained.`,
            );
          }
        }
      } else {
        warnings.push(
          `Steam fallback currency (${fallback.currency}) differs from dashboard currency (${currency}); fallback quotes were skipped to avoid mixed totals.`,
        );
      }
      warnings.push(...fallback.warnings);
    }

    if (steamCandidates.length > limitedNames.length) {
      warnings.push(
        `${steamCandidates.length - limitedNames.length} Steam validation/fallback lookup(s) skipped by MAX_STEAM_PRICE_LOOKUPS.`,
      );
    }
  }

  return {
    quotes,
    currency,
    provider: "Skinport + Steam Market validation/fallback",
    warnings,
  };
}

async function fetchSkinportPrices(currency: string) {
  const params = new URLSearchParams({
    app_id: "730",
    currency,
    tradable: "0",
  });

  const response = await fetch(`https://api.skinport.com/v1/items?${params}`, {
    cache: "no-store",
    headers: {
      Accept: "application/json",
      "Accept-Encoding": "br",
      "User-Agent": "cs2-personal-skins-dashboard/0.1",
    },
  });

  if (!response.ok) {
    throw new Error(`HTTP ${response.status}`);
  }

  const items = (await response.json()) as SkinportItem[];
  const quotes: Record<string, PriceQuote> = {};
  const outlierNames: string[] = [];

  for (const item of items) {
    const price = selectSkinportPrice(item);
    if (isThinMarketFloorOutlier(item)) outlierNames.push(item.market_hash_name);

    quotes[item.market_hash_name] = {
      marketHashName: item.market_hash_name,
      currency: item.currency ?? currency,
      price,
      suggestedPrice: item.suggested_price,
      minPrice: item.min_price,
      medianPrice: item.median_price,
      meanPrice: item.mean_price,
      quantity: item.quantity,
      source: "Skinport",
      marketUrl: item.market_page,
      itemUrl: item.item_page,
      updatedAt: item.updated_at ? new Date(item.updated_at * 1000).toISOString() : null,
    };
  }

  const warnings =
    outlierNames.length > 0
      ? [
          `${outlierNames.length} thin-market Skinport floor price(s) were extreme versus suggested value and were not used: ${outlierNames
            .slice(0, 3)
            .join(", ")}${outlierNames.length > 3 ? ", ..." : ""}`,
        ]
      : [];

  return { quotes, warnings };
}

export function selectSkinportPrice(
  item: Pick<SkinportItem, "min_price" | "suggested_price" | "median_price" | "mean_price" | "quantity">,
) {
  if (isThinMarketFloorOutlier(item)) {
    return item.suggested_price;
  }

  return item.min_price ?? item.suggested_price ?? item.median_price ?? item.mean_price ?? null;
}

function isThinMarketFloorOutlier(
  item: Pick<SkinportItem, "min_price" | "suggested_price" | "quantity">,
) {
  const floor = item.min_price;
  const suggested = item.suggested_price;
  const thinMarket = item.quantity === null || item.quantity <= 3;

  return Boolean(
    thinMarket &&
      isPositiveNumber(floor) &&
      isPositiveNumber(suggested) &&
      floor >= suggested * 1.5,
  );
}

function quoteDisagreementRatio(left: number | null, right: number | null) {
  if (!isPositiveNumber(left) || !isPositiveNumber(right)) return null;
  return Math.max(left, right) / Math.min(left, right);
}

function isPositiveNumber(value: number | null): value is number {
  return typeof value === "number" && Number.isFinite(value) && value > 0;
}

async function fetchSteamOverviewPrices(marketHashNames: string[]) {
  const quotes: Record<string, PriceQuote> = {};
  const warnings: string[] = [];
  const currencyCode = process.env.STEAM_PRICE_CURRENCY ?? "1";
  const currency = STEAM_CURRENCY_TO_ISO[currencyCode] ?? "USD";

  for (const marketHashName of marketHashNames) {
    const params = new URLSearchParams({
      appid: "730",
      currency: currencyCode,
      market_hash_name: marketHashName,
    });

    try {
      const response = await fetch(
        `https://steamcommunity.com/market/priceoverview/?${params}`,
        {
          cache: "no-store",
          headers: {
            Accept: "application/json",
            "User-Agent": "cs2-personal-skins-dashboard/0.1",
          },
        },
      );

      if (!response.ok) {
        warnings.push(`${marketHashName}: Steam Market HTTP ${response.status}`);
        continue;
      }

      const payload = (await response.json()) as SteamOverviewResponse;

      if (!payload.success) {
        continue;
      }

      const minPrice = parseMoney(payload.lowest_price);
      const medianPrice = parseMoney(payload.median_price);

      quotes[marketHashName] = {
        marketHashName,
        currency,
        price: minPrice ?? medianPrice,
        suggestedPrice: null,
        minPrice,
        medianPrice,
        meanPrice: null,
        quantity: parseVolume(payload.volume),
        source: "Steam Market",
        marketUrl: `https://steamcommunity.com/market/listings/730/${encodeURIComponent(
          marketHashName,
        )}`,
        itemUrl: null,
        updatedAt: new Date().toISOString(),
      };
    } catch (error) {
      warnings.push(`${marketHashName}: ${errorMessage(error)}`);
    }

    await sleep(350);
  }

  return { quotes, currency, warnings };
}

function parseMoney(value?: string) {
  if (!value) {
    return null;
  }

  const normalized = value.replace(/[^\d.,-]/g, "").replace(/,/g, "");
  const parsed = Number.parseFloat(normalized);
  return Number.isFinite(parsed) ? parsed : null;
}

function parseVolume(value?: string) {
  if (!value) {
    return null;
  }

  const parsed = Number.parseInt(value.replace(/[^\d]/g, ""), 10);
  return Number.isFinite(parsed) ? parsed : null;
}

function sleep(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function errorMessage(error: unknown) {
  return error instanceof Error ? error.message : String(error);
}
