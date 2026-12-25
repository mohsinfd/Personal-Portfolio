import { describe, expect, it } from "vitest";
import {
  buildSteamInventoryUrl,
  getInventoryProviderForSteamId,
  parseSteamInventoryResponse,
} from "../../src/lib/steam/mock-inventory-provider";

describe("Steam inventory parser", () => {
  it("builds the public CS2 inventory URL", () => {
    const url = buildSteamInventoryUrl("76561199000000002");
    expect(url.toString()).toBe("https://steamcommunity.com/inventory/76561199000000002/730/2?l=english&count=5000");
  });

  it("maps Steam assets and descriptions into SkinSherpa inventory items", () => {
    const items = parseSteamInventoryResponse("76561199000000002", {
      assets: [
        {
          assetid: "123",
          classid: "456",
          instanceid: "789",
        },
      ],
      descriptions: [
        {
          classid: "456",
          instanceid: "789",
          market_hash_name: "AK-47 | Redline (Field-Tested)",
          icon_url: "abc/icon",
          tradable: 1,
          marketable: 1,
          actions: [{ link: "steam://inspect/%owner_steamid%/%assetid%" }],
          descriptions: [{ value: "<br>Sticker: NAVI, Copenhagen 2024" }],
          tags: [
            { category: "Type", localized_tag_name: "Rifle" },
            { category: "Exterior", localized_tag_name: "Field-Tested" },
          ],
        },
      ],
    });

    expect(items).toEqual([
      {
        id: "steam-123",
        assetId: "123",
        classId: "456",
        instanceId: "789",
        marketHashName: "AK-47 | Redline (Field-Tested)",
        wear: "Field-Tested",
        stickers: ["NAVI", "Copenhagen 2024"],
        inspectLink: "steam://inspect/76561199000000002/123",
        imageUrl: "https://community.cloudflare.steamstatic.com/economy/image/abc/icon/360fx360f",
        category: "Rifle",
        tradable: true,
        marketable: true,
      },
    ]);
  });

  it("keeps demo seller reservations and buyer receipts inside role-specific mock inventories", async () => {
    const seller = await getInventoryProviderForSteamId("76561199000000002").refreshInventory("76561199000000002");
    const buyer = await getInventoryProviderForSteamId("76561199000000001").refreshInventory("76561199000000001");

    expect(seller.source).toBe("mock");
    expect(seller.items.map((item) => item.assetId)).toEqual(expect.arrayContaining([
      "A-730-DEAL-DEMO",
      "A-730-DEAL-TERMS",
      "A-730-DEAL-PROTECTED",
    ]));
    expect(buyer.source).toBe("mock");
    expect(buyer.items).toEqual(expect.arrayContaining([
      expect.objectContaining({ assetId: "B-730-DEAL-DEMO", marketHashName: "AK-47 | Redline (Field-Tested)" }),
    ]));
  });
});
