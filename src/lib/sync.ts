import { fetchMarketPrices } from "@/lib/prices";
import { fetchSteamInventory } from "@/lib/steam";
import { appendSnapshot } from "@/lib/store";
import type { InventoryItem, InventorySnapshot, SnapshotHolding } from "@/lib/types";

export async function syncInventory(steamId?: string | null, currency?: string | null) {
  const inventory = await fetchSteamInventory(steamId);
  const marketHashNames = inventory.items
    .filter((item) => item.marketHashName && item.marketable)
    .map((item) => item.marketHashName);

  const prices = await fetchMarketPrices(marketHashNames, currency ?? undefined);
  const holdings = aggregateHoldings(inventory.items, prices.quotes);
  const totalValue = roundMoney(
    holdings.reduce((sum, holding) => sum + (holding.totalValue ?? 0), 0),
  );
  const pricedHoldings = holdings.filter((holding) => holding.unitPrice !== null).length;

  const snapshot: InventorySnapshot = {
    version: 1,
    id: inventory.fetchedAt,
    steamId: inventory.steamId,
    fetchedAt: inventory.fetchedAt,
    currency: prices.currency,
    totalInventoryCount: inventory.totalInventoryCount,
    totalValue,
    pricedHoldings,
    unpricedHoldings: holdings.length - pricedHoldings,
    priceProvider: prices.provider,
    holdings,
    warnings: [...inventory.warnings, ...prices.warnings],
  };

  await appendSnapshot(snapshot);
  return snapshot;
}

function aggregateHoldings(
  items: InventoryItem[],
  quotes: Awaited<ReturnType<typeof fetchMarketPrices>>["quotes"],
) {
  const holdings = new Map<string, SnapshotHolding>();

  for (const item of items) {
    const key = item.marketHashName || item.name;
    const quote = quotes[item.marketHashName];
    const existing = holdings.get(key);

    if (existing) {
      existing.quantity += item.quantity;
      existing.assetIds.push(item.assetId);
      existing.tradable = existing.tradable || item.tradable;
      existing.marketable = existing.marketable || item.marketable;
      existing.totalValue =
        existing.unitPrice === null ? null : roundMoney(existing.unitPrice * existing.quantity);
      continue;
    }

    const unitPrice = quote?.price ?? null;
    holdings.set(key, {
      marketHashName: item.marketHashName,
      name: item.marketName || item.name,
      imageUrl: item.imageUrl,
      quantity: item.quantity,
      assetIds: [item.assetId],
      tradable: item.tradable,
      marketable: item.marketable,
      commodity: item.commodity,
      type: item.type,
      rarity: item.rarity,
      collection: item.collection,
      weapon: item.weapon,
      exterior: item.exterior,
      quality: item.quality,
      category: item.category,
      inspectLink: item.inspectLink,
      unitPrice,
      totalValue: unitPrice === null ? null : roundMoney(unitPrice * item.quantity),
      priceSource: quote?.source ?? null,
      providerQuantity: quote?.quantity ?? null,
      marketUrl: quote?.marketUrl ?? null,
    });
  }

  return Array.from(holdings.values()).sort(
    (a, b) => (b.totalValue ?? 0) - (a.totalValue ?? 0),
  );
}

function roundMoney(value: number) {
  return Math.round(value * 100) / 100;
}
