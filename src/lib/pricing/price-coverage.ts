export const priceCoverageRequestStatuses = ["PENDING", "COVERED", "FAILED", "EXPIRED"] as const;
export type PriceCoverageRequestStatus = (typeof priceCoverageRequestStatuses)[number];

export type PriceCoverageRequest = {
  id: string;
  marketHashName: string;
  normalizedMarketHashName: string;
  status: PriceCoverageRequestStatus;
  requestCount: number;
  firstRequestedAt: Date;
  lastRequestedAt: Date;
  lastSyncAttemptAt?: Date;
  lastObservedAt?: Date;
  lastError?: string;
  expiresAt: Date;
};

export const PRICE_COVERAGE_COOLDOWN_MS = 6 * 60 * 60 * 1_000;
export const PRICE_COVERAGE_RETENTION_MS = 90 * 24 * 60 * 60 * 1_000;

const wearPattern = "Factory New|Minimal Wear|Field-Tested|Well-Worn|Battle-Scarred|Not Applicable";
const exactSkinPattern = new RegExp(`^[^|\\r\\n]{2,60}\\s\\|\\s[^\\r\\n()]{1,100}\\s\\((?:${wearPattern})\\)$`);

export function validatePriceCoverageMarketHashName(value: string) {
  const marketHashName = value.trim().replace(/\s+/g, " ");
  if (marketHashName.length < 8 || marketHashName.length > 180 || !exactSkinPattern.test(marketHashName)) {
    throw new Error("Request an exact CS2 skin name including wear, such as AK-47 | Redline (Field-Tested).");
  }
  return marketHashName;
}

export function normalizePriceCoverageKey(value: string) {
  return validatePriceCoverageMarketHashName(value).toLocaleLowerCase("en-US");
}

export function isPriceCoverageRequestCoolingDown(request: PriceCoverageRequest, now: Date) {
  return now.getTime() - request.lastRequestedAt.getTime() < PRICE_COVERAGE_COOLDOWN_MS;
}
