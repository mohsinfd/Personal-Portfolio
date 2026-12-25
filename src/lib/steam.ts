import type { InventoryFetchResult, InventoryItem, SteamTag } from "@/lib/types";

const APP_ID = "730";
const CONTEXT_ID = "2";
const MAX_PAGES = 25;

type SteamInventoryAsset = {
  assetid: string;
  classid: string;
  instanceid: string;
  amount?: string;
};

type SteamInventoryDescription = {
  classid: string;
  instanceid: string;
  name?: string;
  market_name?: string;
  market_hash_name?: string;
  icon_url?: string;
  icon_url_large?: string;
  type?: string;
  tradable?: number;
  marketable?: number;
  commodity?: number;
  tags?: SteamTag[];
  actions?: Array<{ link?: string; name?: string }>;
  market_actions?: Array<{ link?: string; name?: string }>;
};

type SteamInventoryResponse = {
  success?: boolean | number;
  Error?: string;
  error?: string;
  assets?: SteamInventoryAsset[];
  descriptions?: SteamInventoryDescription[];
  total_inventory_count?: number;
  more_items?: boolean | number;
  last_assetid?: string;
};

export function resolveSteamId(input?: string | null) {
  return input?.trim() || process.env.STEAM_ID64?.trim() || "";
}

export async function fetchSteamInventory(
  steamIdInput?: string | null,
): Promise<InventoryFetchResult> {
  const steamId = resolveSteamId(steamIdInput);

  if (!/^\d{16,18}$/.test(steamId)) {
    throw new Error(
      "Set STEAM_ID64 in .env.local or enter a 64-bit Steam ID before syncing.",
    );
  }

  const warnings: string[] = [];
  const assets: SteamInventoryAsset[] = [];
  const descriptions = new Map<string, SteamInventoryDescription>();
  let startAssetId: string | undefined;
  let totalInventoryCount = 0;

  for (let page = 0; page < MAX_PAGES; page += 1) {
    const url = new URL(
      `https://steamcommunity.com/inventory/${steamId}/${APP_ID}/${CONTEXT_ID}`,
    );
    url.searchParams.set("l", "english");
    url.searchParams.set("count", "2000");

    if (startAssetId) {
      url.searchParams.set("start_assetid", startAssetId);
    }

    const headers: Record<string, string> = {
      Accept: "application/json",
      "User-Agent": "cs2-personal-skins-dashboard/0.1",
    };

    if (process.env.STEAM_COOKIE) {
      headers.Cookie = process.env.STEAM_COOKIE;
    }

    const response = await fetch(url, {
      cache: "no-store",
      headers,
    });

    if (response.status === 403) {
      throw new Error(
        "Steam returned 403. Make the CS2 inventory public, or add STEAM_COOKIE locally for private inventory access.",
      );
    }

    if (response.status === 429) {
      throw new Error("Steam rate limited the inventory request. Wait a few minutes and sync again.");
    }

    if (!response.ok) {
      throw new Error(`Steam inventory request failed with HTTP ${response.status}.`);
    }

    const payload = (await response.json()) as SteamInventoryResponse;

    if (payload.Error || payload.error) {
      throw new Error(payload.Error || payload.error);
    }

    for (const asset of payload.assets ?? []) {
      assets.push(asset);
    }

    for (const description of payload.descriptions ?? []) {
      descriptions.set(descriptionKey(description.classid, description.instanceid), description);
    }

    totalInventoryCount = payload.total_inventory_count ?? totalInventoryCount;

    const hasMore = payload.more_items === true || payload.more_items === 1;
    if (!hasMore || !payload.last_assetid) {
      break;
    }

    startAssetId = payload.last_assetid;

    if (page === MAX_PAGES - 1) {
      warnings.push("Inventory pagination stopped at the safety limit.");
    }
  }

  const items = assets.flatMap((asset) => {
    const description = descriptions.get(descriptionKey(asset.classid, asset.instanceid));
    if (!description) {
      warnings.push(`Missing item metadata for asset ${asset.assetid}.`);
      return [];
    }

    return [toInventoryItem(asset, description)];
  });

  return {
    steamId,
    fetchedAt: new Date().toISOString(),
    totalInventoryCount: totalInventoryCount || items.length,
    items,
    warnings,
  };
}

function toInventoryItem(
  asset: SteamInventoryAsset,
  description: SteamInventoryDescription,
): InventoryItem {
  const tags = description.tags ?? [];
  const imageUrl = description.icon_url
    ? `https://community.akamai.steamstatic.com/economy/image/${description.icon_url}`
    : null;

  return {
    assetId: asset.assetid,
    classId: asset.classid,
    instanceId: asset.instanceid,
    quantity: Number.parseInt(asset.amount ?? "1", 10) || 1,
    name: description.name ?? description.market_name ?? "Unknown item",
    marketHashName:
      description.market_hash_name ?? description.market_name ?? description.name ?? "Unknown item",
    marketName: description.market_name ?? description.name ?? "Unknown item",
    imageUrl,
    inspectLink: resolveInspectLink(asset, description),
    type: description.type ?? null,
    rarity: tagValue(tags, "Rarity"),
    collection: tagValue(tags, "ItemSet"),
    weapon: tagValue(tags, "Weapon"),
    exterior: tagValue(tags, "Exterior"),
    quality: tagValue(tags, "Quality"),
    category: tagValue(tags, "Type"),
    tradable: description.tradable === 1,
    marketable: description.marketable === 1,
    commodity: description.commodity === 1,
    tags,
  };
}

function resolveInspectLink(
  asset: SteamInventoryAsset,
  description: SteamInventoryDescription,
) {
  const actions = [...(description.actions ?? []), ...(description.market_actions ?? [])];
  const inspect = actions.find((action) => action.link?.includes("csgo_econ_action_preview"));

  if (!inspect?.link) {
    return null;
  }

  return inspect.link
    .replace("%assetid%", asset.assetid)
    .replace("%contextid%", CONTEXT_ID)
    .replace("%owner_steamid%", "");
}

function descriptionKey(classId: string, instanceId: string) {
  return `${classId}_${instanceId}`;
}

function tagValue(tags: SteamTag[], category: string) {
  return (
    tags.find(
      (tag) =>
        tag.category === category ||
        tag.localized_category_name === category ||
        tag.internal_name === category,
    )?.localized_tag_name ?? null
  );
}
