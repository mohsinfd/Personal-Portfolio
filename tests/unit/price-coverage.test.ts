import { beforeEach, describe, expect, it } from "vitest";
import {
  getPriceCoverageRequest,
  requestPriceCoverage,
  resetDemoStoreForTests,
} from "@/lib/demo-store";
import {
  PRICE_COVERAGE_COOLDOWN_MS,
  normalizePriceCoverageKey,
  validatePriceCoverageMarketHashName,
} from "@/lib/pricing/price-coverage";

describe("price coverage requests", () => {
  beforeEach(() => resetDemoStoreForTests());

  it("accepts exact skin names and rejects broad or malformed targets", () => {
    expect(validatePriceCoverageMarketHashName("  AK-47 | Redline (Field-Tested) ")).toBe("AK-47 | Redline (Field-Tested)");
    expect(normalizePriceCoverageKey("AK-47 | Redline (Field-Tested)")).toBe("ak-47 | redline (field-tested)");
    expect(() => validatePriceCoverageMarketHashName("AK-47 Redline")).toThrow(/exact CS2 skin name/i);
    expect(() => validatePriceCoverageMarketHashName("Anything | At All (Unknown Wear)")).toThrow(/exact CS2 skin name/i);
  });

  it("deduplicates within cooldown and renews after cooldown", () => {
    const now = new Date("2026-08-23T08:00:00.000Z");
    const first = requestPriceCoverage("AK-47 | Redline (Field-Tested)", now);
    const duplicate = requestPriceCoverage("ak-47 | redline (Field-Tested)", new Date(now.getTime() + 60_000));
    expect(duplicate.id).toBe(first.id);
    expect(duplicate.requestCount).toBe(1);

    const renewed = requestPriceCoverage(
      "AK-47 | Redline (Field-Tested)",
      new Date(now.getTime() + PRICE_COVERAGE_COOLDOWN_MS + 1),
    );

    expect(renewed.id).toBe(first.id);
    expect(renewed.requestCount).toBe(2);
    expect(getPriceCoverageRequest("AK-47 | Redline (Field-Tested)")).toMatchObject({ status: "PENDING", requestCount: 2 });
  });
});
