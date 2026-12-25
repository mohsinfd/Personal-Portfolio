import type { SkinItem } from "@/lib/domain";

export interface SteamInventoryProvider {
  refreshInventory(steamId64: string): Promise<SteamInventoryRefreshResult>;
}

export type SteamInventoryRefreshResult = {
  steamId64: string;
  source: "steam-public" | "mock";
  status: "OK" | "PRIVATE_OR_UNAVAILABLE" | "ERROR";
  items: SkinItem[];
  totalCount?: number;
  message?: string;
  refreshedAt: Date;
};

type SteamInventoryResponse = {
  success?: number;
  assets?: SteamAsset[];
  descriptions?: SteamDescription[];
  total_inventory_count?: number;
  more_items?: number;
  last_assetid?: string;
};

type SteamAsset = {
  assetid: string;
  classid: string;
  instanceid: string;
  amount?: string;
};

type SteamDescription = {
  classid: string;
  instanceid: string;
  name?: string;
  market_hash_name?: string;
  market_name?: string;
  icon_url?: string;
  tradable?: number;
  marketable?: number;
  actions?: Array<{ link?: string; name?: string }>;
  descriptions?: Array<{ type?: string; value?: string }>;
  tags?: Array<{
    category?: string;
    internal_name?: string;
    localized_category_name?: string;
    localized_tag_name?: string;
  }>;
};

export class MockSteamInventoryProvider implements SteamInventoryProvider {
  constructor(private readonly inventory: SkinItem[] = mockInventory) {}

  async refreshInventory(steamId64: string): Promise<SteamInventoryRefreshResult> {
    return {
      steamId64,
      source: "mock",
      status: "OK",
      items: this.inventory,
      totalCount: this.inventory.length,
      message: "Using seeded mock inventory for local demo.",
      refreshedAt: new Date(),
    };
  }
}

export class SteamCommunityInventoryProvider implements SteamInventoryProvider {
  async refreshInventory(steamId64: string): Promise<SteamInventoryRefreshResult> {
    const items: SkinItem[] = [];
    let startAssetId: string | undefined;
    let totalCount = 0;

    try {
      for (let page = 0; page < 3; page += 1) {
        const url = buildSteamInventoryUrl(steamId64, startAssetId);
        const response = await fetch(url, {
          headers: {
            accept: "application/json",
            "user-agent": "SkinSherpa India inventory verifier",
          },
          next: { revalidate: 0 },
        });

        if (response.status === 403 || response.status === 401 || response.status === 404) {
          return {
            steamId64,
            source: "steam-public",
            status: "PRIVATE_OR_UNAVAILABLE",
            items: [],
            message: "Steam inventory is private, missing, or unavailable for public verification.",
            refreshedAt: new Date(),
          };
        }

        if (!response.ok) {
          throw new Error(`Steam inventory fetch failed with ${response.status}.`);
        }

        const payload = (await response.json()) as SteamInventoryResponse;
        const parsedItems = parseSteamInventoryResponse(steamId64, payload);
        items.push(...parsedItems);
        totalCount = payload.total_inventory_count ?? items.length;

        if (!payload.more_items || !payload.last_assetid) break;
        startAssetId = payload.last_assetid;
      }

      return {
        steamId64,
        source: "steam-public",
        status: "OK",
        items,
        totalCount,
        refreshedAt: new Date(),
      };
    } catch (error) {
      return {
        steamId64,
        source: "steam-public",
        status: "ERROR",
        items: [],
        message: error instanceof Error ? error.message : "Steam inventory fetch failed.",
        refreshedAt: new Date(),
      };
    }
  }
}

export function getInventoryProviderForSteamId(steamId64: string): SteamInventoryProvider {
  if (steamId64 === "76561199000000002") {
    return new MockSteamInventoryProvider(mockSellerInventory);
  }
  if (steamId64 === "76561199000000001") {
    return new MockSteamInventoryProvider(mockBuyerInventory);
  }

  return new SteamCommunityInventoryProvider();
}

export function buildSteamInventoryUrl(steamId64: string, startAssetId?: string) {
  const url = new URL(`https://steamcommunity.com/inventory/${steamId64}/730/2`);
  url.searchParams.set("l", "english");
  url.searchParams.set("count", "5000");
  if (startAssetId) url.searchParams.set("start_assetid", startAssetId);
  return url;
}

export function parseSteamInventoryResponse(steamId64: string, response: SteamInventoryResponse): SkinItem[] {
  const assets = response.assets ?? [];
  const descriptions = new Map<string, SteamDescription>();

  for (const description of response.descriptions ?? []) {
    descriptions.set(`${description.classid}:${description.instanceid}`, description);
  }

  const items: SkinItem[] = [];

  for (const asset of assets) {
    const description = descriptions.get(`${asset.classid}:${asset.instanceid}`);
    if (!description) continue;

    const marketHashName = description.market_hash_name ?? description.market_name ?? description.name ?? "Unknown CS2 item";
    const iconPath = description.icon_url ? `https://community.cloudflare.steamstatic.com/economy/image/${description.icon_url}/360fx360f` : "/skins/ak-redline.svg";

    items.push({
      id: `steam-${asset.assetid}`,
      assetId: asset.assetid,
      classId: asset.classid,
      instanceId: asset.instanceid,
      marketHashName,
      wear: getTagValue(description, "Exterior") ?? getWearFromName(marketHashName) ?? "Unknown wear",
      stickers: getStickers(description),
      inspectLink: getInspectLink(description, steamId64, asset.assetid),
      imageUrl: iconPath,
      category: getTagValue(description, "Type") ?? "CS2 item",
      tradable: description.tradable === 1,
      marketable: description.marketable === 1,
    });
  }

  return items;
}

function getTagValue(description: SteamDescription, category: string) {
  return description.tags?.find((tag) => tag.category === category || tag.localized_category_name === category)?.localized_tag_name;
}

function getWearFromName(name: string) {
  return name.match(/\(([^)]+)\)$/)?.[1];
}

function getStickers(description: SteamDescription) {
  const stickerText = description.descriptions?.find((line) => line.value?.includes("Sticker:"))?.value;
  if (!stickerText) return [];

  return stickerText
    .replace(/<[^>]*>/g, "")
    .replace("Sticker:", "")
    .split(",")
    .map((sticker) => sticker.trim())
    .filter(Boolean);
}

function getInspectLink(description: SteamDescription, steamId64: string, assetId: string) {
  const action = description.actions?.find((candidate) => candidate.link?.includes("inspect"));
  return (
    action?.link
      ?.replace("%owner_steamid%", steamId64)
      .replace("%assetid%", assetId) ?? "steam://rungame/730/76561202255233023/+csgo_econ_action_preview"
  );
}

export const mockInventory: SkinItem[] = [
  {
    id: "item-ak-redline",
    assetId: "A-730-884421",
    marketHashName: "AK-47 | Redline (Field-Tested)",
    wear: "Field-Tested",
    floatValue: 0.24,
    stickers: ["Copenhagen 2024", "NAVI"],
    inspectLink: "steam://rungame/730/76561202255233023/+csgo_econ_action_preview%20MdemoA",
    imageUrl: "/skins/ak-redline.svg",
    category: "Rifle",
  },
  {
    id: "item-awp-asiimov",
    assetId: "A-730-884422",
    marketHashName: "AWP | Asiimov (Battle-Scarred)",
    wear: "Battle-Scarred",
    floatValue: 0.51,
    stickers: ["FaZe Clan"],
    inspectLink: "steam://rungame/730/76561202255233023/+csgo_econ_action_preview%20MdemoB",
    imageUrl: "/skins/awp-asiimov.svg",
    category: "Sniper Rifle",
  },
  {
    id: "item-knife-doppler",
    assetId: "A-730-884423",
    marketHashName: "Bayonet | Doppler Phase 2 (Factory New)",
    wear: "Factory New",
    floatValue: 0.018,
    pattern: "Phase 2",
    stickers: [],
    inspectLink: "steam://rungame/730/76561202255233023/+csgo_econ_action_preview%20MdemoC",
    imageUrl: "/skins/bayonet-doppler.svg",
    category: "Knife",
  },
];

const mockSellerInventory: SkinItem[] = [
  ...mockInventory,
  cloneMockItem(mockInventory[0], "A-730-DEAL-DEMO"),
  cloneMockItem(mockInventory[1], "A-730-DEAL-TERMS"),
  cloneMockItem(mockInventory[0], "A-730-DEAL-PROTECTED"),
  cloneMockItem(mockInventory[0], "A-730-DEAL-FINALIZED"),
];

const mockBuyerInventory: SkinItem[] = [
  cloneMockItem(mockInventory[0], "B-730-DEAL-DEMO"),
  cloneMockItem(mockInventory[1], "B-730-DEAL-TERMS"),
  cloneMockItem(mockInventory[0], "B-730-DEAL-PROTECTED"),
  cloneMockItem(mockInventory[0], "B-730-DEAL-FINALIZED"),
];

function cloneMockItem(source: SkinItem, assetId: string): SkinItem {
  return {
    ...source,
    id: `item-${assetId}`,
    assetId,
  };
}
