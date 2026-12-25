import type { Deal, Listing, SkinItem } from "@/lib/domain";

export type TradeHandoffInput = {
  tradeOfferUrl: string;
  tradeOfferId: string;
  submittedAssetId: string;
};

export type TradeReceiptInput = {
  tradeOfferId: string;
  receivedItem: SkinItem;
};

export function validateTradeHandoffInput(input: TradeHandoffInput, deal: Pick<Deal, "expectedAssetId">) {
  const tradeOfferId = input.tradeOfferId.trim();
  if (!/^\d{6,24}$/.test(tradeOfferId)) throw new Error("Enter the numeric Steam trade offer ID.");

  let url: URL;
  try {
    url = new URL(input.tradeOfferUrl.trim());
  } catch {
    throw new Error("Enter a valid Steam trade offer URL.");
  }
  const pathMatch = url.pathname.match(/^\/tradeoffer\/(\d+)\/?$/);
  if (url.protocol !== "https:" || url.hostname !== "steamcommunity.com" || !pathMatch) {
    throw new Error("Use the exact https://steamcommunity.com/tradeoffer/{id}/ URL for the sent offer.");
  }
  if (pathMatch[1] !== tradeOfferId) throw new Error("Steam trade offer URL and offer ID do not match.");
  if (input.submittedAssetId.trim() !== deal.expectedAssetId) {
    throw new Error("Trade handoff asset does not match the exact reserved listing asset.");
  }

  return {
    tradeOfferUrl: `https://steamcommunity.com/tradeoffer/${tradeOfferId}/`,
    tradeOfferId,
    submittedAssetId: deal.expectedAssetId,
  };
}

export function validateTradeReceiptInput(
  input: TradeReceiptInput,
  deal: Pick<Deal, "tradeOfferId">,
  listing: Pick<Listing, "item">,
) {
  const tradeOfferId = input.tradeOfferId.trim();
  if (!deal.tradeOfferId || tradeOfferId !== deal.tradeOfferId) {
    throw new Error("Buyer receipt must reference the seller's recorded Steam trade offer.");
  }
  if (!input.receivedItem.assetId.trim()) throw new Error("Received Steam inventory asset ID is required.");
  if (input.receivedItem.marketHashName !== listing.item.marketHashName) {
    throw new Error("Received item name does not match the reserved listing.");
  }
  if (listing.item.classId && input.receivedItem.classId !== listing.item.classId) {
    throw new Error("Received item class does not match the reserved listing.");
  }
  if (listing.item.instanceId && input.receivedItem.instanceId !== listing.item.instanceId) {
    throw new Error("Received item instance does not match the reserved listing.");
  }

  return {
    tradeOfferId,
    receivedAssetId: input.receivedItem.assetId,
    marketHashName: input.receivedItem.marketHashName,
    classId: input.receivedItem.classId,
    instanceId: input.receivedItem.instanceId,
  };
}
