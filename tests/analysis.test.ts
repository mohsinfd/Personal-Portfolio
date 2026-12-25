import { describe, expect, it } from "vitest";
import { buildDashboard } from "../src/lib/analysis";
import type { InventorySnapshot, SnapshotHolding } from "../src/lib/types";

describe("dashboard analysis", () => {
  it("returns an empty model when there are no snapshots", () => {
    const dashboard = buildDashboard([]);

    expect(dashboard.latest).toBeNull();
    expect(dashboard.holdings).toEqual([]);
    expect(dashboard.actionCounts.WATCH).toBe(0);
  });

  it("keeps one-snapshot holdings without momentum", () => {
    const dashboard = buildDashboard([
      snapshot("2026-05-01T00:00:00.000Z", [holding({ unitPrice: 10 })]),
    ]);

    expect(dashboard.holdings[0].trend7d).toBeNull();
    expect(dashboard.holdings[0].trend30d).toBeNull();
    expect(dashboard.holdings[0].action).toBe("HOLD");
  });

  it("calculates a 7-day trend from an older baseline snapshot", () => {
    const dashboard = buildDashboard([
      snapshot("2026-05-01T00:00:00.000Z", [holding({ unitPrice: 10 })]),
      snapshot("2026-05-09T00:00:00.000Z", [holding({ unitPrice: 12 })]),
    ]);

    expect(dashboard.holdings[0].trend7d).toBe(20);
  });

  it("calculates a 30-day trend from an older baseline snapshot", () => {
    const dashboard = buildDashboard([
      snapshot("2026-04-01T00:00:00.000Z", [holding({ unitPrice: 10 })]),
      snapshot("2026-05-05T00:00:00.000Z", [holding({ unitPrice: 13 })]),
    ]);

    expect(dashboard.holdings[0].trend30d).toBe(30);
  });

  it("does not label stale snapshot history as a 7-day or 30-day trend", () => {
    const dashboard = buildDashboard([
      snapshot("2026-05-31T00:00:00.000Z", [holding({ unitPrice: 2 })]),
      snapshot("2026-08-02T00:00:00.000Z", [holding({ unitPrice: 20 })]),
    ]);

    expect(dashboard.holdings[0].trend7d).toBeNull();
    expect(dashboard.holdings[0].trend30d).toBeNull();
    expect(dashboard.holdings[0].action).toBe("HOLD");
  });

  it("does not compare prices from different providers", () => {
    const dashboard = buildDashboard([
      snapshot("2026-05-01T00:00:00.000Z", [holding({ unitPrice: 10, priceSource: "Steam Market" })]),
      snapshot("2026-05-09T00:00:00.000Z", [holding({ unitPrice: 20, priceSource: "Skinport" })]),
    ]);

    expect(dashboard.holdings[0].trend7d).toBeNull();
  });

  it("does not turn unpriced holdings into watch or trim actions", () => {
    const dashboard = buildDashboard([
      snapshot("2026-04-01T00:00:00.000Z", [holding({ unitPrice: null })]),
      snapshot("2026-05-05T00:00:00.000Z", [holding({ unitPrice: null })]),
    ]);

    expect(dashboard.holdings[0].action).toBe("HOLD");
    expect(dashboard.holdings[0].rationale).toContain("No reliable market quote");
  });

  it("flags ten same-collection same-rarity inputs as a trade-up candidate", () => {
    const dashboard = buildDashboard([
      snapshot("2026-05-05T00:00:00.000Z", [
        holding({
          collection: "The Dust 2 Collection",
          marketHashName: "P250 | Sand Dune (Field-Tested)",
          name: "P250 | Sand Dune",
          quantity: 10,
          rarity: "Consumer Grade",
          unitPrice: 0.35,
        }),
      ]),
    ]);

    expect(dashboard.tradeups).toHaveLength(1);
    expect(dashboard.tradeups[0].targetRarity).toBe("Industrial Grade");
    expect(dashboard.tradeups[0].quality).toBe("Normal");
  });

  it("does not combine normal and StatTrak inputs into one trade-up bucket", () => {
    const dashboard = buildDashboard([
      snapshot("2026-05-05T00:00:00.000Z", [
        holding({
          collection: "The Dust 2 Collection",
          marketHashName: "P250 | Sand Dune (Field-Tested)",
          name: "P250 | Sand Dune",
          quantity: 9,
          rarity: "Consumer Grade",
          unitPrice: 0.35,
        }),
        holding({
          collection: "The Dust 2 Collection",
          marketHashName: "StatTrak™ P250 | Sand Dune (Field-Tested)",
          name: "StatTrak™ P250 | Sand Dune",
          quality: "StatTrak™",
          quantity: 1,
          rarity: "Consumer Grade",
          unitPrice: 1.4,
        }),
      ]),
    ]);

    expect(dashboard.tradeups).toHaveLength(0);
  });

  it("keeps StatTrak trade-up buckets separate", () => {
    const dashboard = buildDashboard([
      snapshot("2026-05-05T00:00:00.000Z", [
        holding({
          collection: "The Dust 2 Collection",
          marketHashName: "StatTrak™ P250 | Sand Dune (Field-Tested)",
          name: "StatTrak™ P250 | Sand Dune",
          quality: "StatTrak™",
          quantity: 10,
          rarity: "Consumer Grade",
          unitPrice: 1.4,
        }),
      ]),
    ]);

    expect(dashboard.tradeups).toHaveLength(1);
    expect(dashboard.tradeups[0].quality).toBe("StatTrak™");
  });

  it("excludes souvenir items from trade-up candidates", () => {
    const dashboard = buildDashboard([
      snapshot("2026-05-05T00:00:00.000Z", [
        holding({
          collection: "The Dust 2 Collection",
          marketHashName: "Souvenir P250 | Sand Dune (Field-Tested)",
          name: "Souvenir P250 | Sand Dune",
          quality: "Souvenir",
          quantity: 10,
          rarity: "Consumer Grade",
          unitPrice: 0.35,
        }),
      ]),
    ]);

    expect(dashboard.tradeups).toHaveLength(0);
  });

  it("marks duplicate low-value marketable holdings as upgrade candidates", () => {
    const dashboard = buildDashboard([
      snapshot("2026-05-05T00:00:00.000Z", [
        holding({
          marketHashName: "Five-SeveN | Forest Night (Field-Tested)",
          name: "Five-SeveN | Forest Night",
          quantity: 8,
          unitPrice: 1.25,
        }),
      ]),
    ]);

    expect(dashboard.holdings[0].action).toBe("UPGRADE");
  });

  it("does not mark tiny duplicate clutter as an upgrade action", () => {
    const dashboard = buildDashboard([
      snapshot("2026-05-05T00:00:00.000Z", [
        holding({
          marketHashName: "Souvenir MAC-10 | Sienna Damask (Field-Tested)",
          name: "Souvenir MAC-10 | Sienna Damask",
          quality: "Souvenir",
          quantity: 4,
          unitPrice: 0.04,
        }),
      ]),
    ]);

    expect(dashboard.holdings[0].action).toBe("HOLD");
  });

  it("does not create upgrade paths from tiny funding baskets", () => {
    const dashboard = buildDashboard([
      snapshot("2026-04-01T00:00:00.000Z", [
        holding({
          marketHashName: "Five-SeveN | Forest Night (Field-Tested)",
          name: "Five-SeveN | Forest Night",
          quantity: 4,
          unitPrice: 1.25,
        }),
        holding({
          marketHashName: "Galil AR | Sugar Rush (Factory New)",
          name: "Galil AR | Sugar Rush",
          unitPrice: 4,
        }),
      ]),
      snapshot("2026-05-05T00:00:00.000Z", [
        holding({
          marketHashName: "Five-SeveN | Forest Night (Field-Tested)",
          name: "Five-SeveN | Forest Night",
          quantity: 4,
          unitPrice: 1.25,
        }),
        holding({
          marketHashName: "Galil AR | Sugar Rush (Factory New)",
          name: "Galil AR | Sugar Rush",
          unitPrice: 5,
        }),
      ]),
    ]);

    expect(dashboard.upgrades).toHaveLength(0);
  });

  it("does not create upgrade paths when funding cannot cover the target", () => {
    const dashboard = buildDashboard([
      snapshot("2026-04-01T00:00:00.000Z", [
        holding({
          marketHashName: "M4A1-S | Nightmare (Field-Tested)",
          name: "M4A1-S | Nightmare",
          quantity: 2,
          unitPrice: 20,
        }),
        holding({
          marketHashName: "Hand Wraps | Cobalt Skulls (Minimal Wear)",
          name: "Hand Wraps | Cobalt Skulls",
          unitPrice: 300,
        }),
      ]),
      snapshot("2026-05-05T00:00:00.000Z", [
        holding({
          marketHashName: "M4A1-S | Nightmare (Field-Tested)",
          name: "M4A1-S | Nightmare",
          quantity: 2,
          unitPrice: 10,
        }),
        holding({
          marketHashName: "Hand Wraps | Cobalt Skulls (Minimal Wear)",
          name: "Hand Wraps | Cobalt Skulls",
          unitPrice: 400,
        }),
      ]),
    ]);

    expect(dashboard.upgrades).toHaveLength(0);
  });

  it("creates one upgrade path when the funding basket can cover the target", () => {
    const dashboard = buildDashboard([
      snapshot("2026-04-01T00:00:00.000Z", [
        holding({
          marketHashName: "M4A1-S | Nightmare (Field-Tested)",
          name: "M4A1-S | Nightmare",
          quantity: 2,
          unitPrice: 20,
        }),
        holding({
          marketHashName: "USP-S | Neo-Noir (Well-Worn)",
          name: "USP-S | Neo-Noir",
          unitPrice: 15,
        }),
      ]),
      snapshot("2026-05-05T00:00:00.000Z", [
        holding({
          marketHashName: "M4A1-S | Nightmare (Field-Tested)",
          name: "M4A1-S | Nightmare",
          quantity: 2,
          unitPrice: 10,
        }),
        holding({
          marketHashName: "USP-S | Neo-Noir (Well-Worn)",
          name: "USP-S | Neo-Noir",
          unitPrice: 18,
        }),
      ]),
    ]);

    expect(dashboard.upgrades).toHaveLength(1);
    expect(dashboard.upgrades[0].estimatedBudget).toBe(20);
    expect(dashboard.upgrades[0].sourceNames).toEqual(["M4A1-S | Nightmare"]);
    expect(dashboard.upgrades[0].targetName).toBe("USP-S | Neo-Noir");
  });
});

function snapshot(fetchedAt: string, holdings: SnapshotHolding[]): InventorySnapshot {
  return {
    version: 1,
    id: fetchedAt,
    steamId: "76561199000000001",
    fetchedAt,
    currency: "INR",
    totalInventoryCount: holdings.reduce((sum, item) => sum + item.quantity, 0),
    totalValue: holdings.reduce((sum, item) => sum + (item.totalValue ?? 0), 0),
    pricedHoldings: holdings.filter((item) => item.unitPrice !== null).length,
    unpricedHoldings: holdings.filter((item) => item.unitPrice === null).length,
    priceProvider: "test",
    holdings,
    warnings: [],
  };
}

function holding(overrides: Partial<SnapshotHolding> = {}): SnapshotHolding {
  const unitPrice = overrides.unitPrice === undefined ? 10 : overrides.unitPrice;
  const quantity = overrides.quantity ?? 1;

  return {
    marketHashName: "AK-47 | Redline (Field-Tested)",
    name: "AK-47 | Redline",
    imageUrl: null,
    quantity,
    assetIds: ["asset-1"],
    tradable: true,
    marketable: true,
    commodity: false,
    type: "Rifle",
    rarity: "Classified",
    collection: "The Phoenix Collection",
    weapon: "AK-47",
    exterior: "Field-Tested",
    quality: "Normal",
    category: "Rifle",
    inspectLink: null,
    unitPrice,
    totalValue: unitPrice === null ? null : unitPrice * quantity,
    priceSource: "Skinport",
    providerQuantity: 25,
    marketUrl: null,
    ...overrides,
  };
}
