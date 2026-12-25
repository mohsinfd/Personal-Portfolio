import type {
  Listing,
  ListingOwnershipVerificationStatus,
  ListingOwnershipVerificationTrigger,
  SkinItem,
} from "@/lib/domain";
import type { SkinSherpaRepository } from "@/lib/repositories/types";
import {
  getInventoryProviderForSteamId,
  type SteamInventoryProvider,
  type SteamInventoryRefreshResult,
} from "@/lib/steam/mock-inventory-provider";

export const LISTING_STALE_AFTER_MS = 24 * 60 * 60 * 1000;
export const DEAL_OWNERSHIP_FRESHNESS_MS = 30 * 60 * 1000;

export type ListingOwnershipVerificationResult = {
  listing: Listing;
  status: ListingOwnershipVerificationStatus;
  verified: boolean;
  reason?: string;
};

export function isListingOwnershipFresh(
  listing: Pick<Listing, "ownershipVerifiedAt" | "ownershipVerificationStatus">,
  maxAgeMs: number,
  now = new Date(),
) {
  const verifiedAt = new Date(listing.ownershipVerifiedAt).getTime();
  return (
    (listing.ownershipVerificationStatus ?? "VERIFIED") === "VERIFIED" &&
    Number.isFinite(verifiedAt) &&
    now.getTime() - verifiedAt <= maxAgeMs
  );
}

export function evaluateExactListingAsset(
  listing: Listing,
  inventory: SteamInventoryRefreshResult,
): { status: ListingOwnershipVerificationStatus; item?: SkinItem; reason?: string } {
  if (inventory.status === "PRIVATE_OR_UNAVAILABLE") {
    return {
      status: "INVENTORY_PRIVATE",
      reason: inventory.message ?? "The seller's Steam inventory is private or unavailable.",
    };
  }
  if (inventory.status === "ERROR") {
    return {
      status: "PROVIDER_ERROR",
      reason: inventory.message ?? "Steam inventory verification failed.",
    };
  }

  const item = inventory.items.find((candidate) => candidate.assetId === listing.item.assetId);
  if (!item) {
    return {
      status: "ASSET_NOT_FOUND",
      reason: "The exact Steam asset is no longer present in the seller's inventory.",
    };
  }

  const mismatches = [
    listing.item.classId && item.classId !== listing.item.classId ? "class ID" : undefined,
    listing.item.instanceId && item.instanceId !== listing.item.instanceId ? "instance ID" : undefined,
    item.marketHashName !== listing.item.marketHashName ? "market name" : undefined,
    item.wear !== listing.item.wear ? "wear" : undefined,
  ].filter(Boolean);
  if (mismatches.length > 0) {
    return {
      status: "ASSET_MISMATCH",
      item,
      reason: `The Steam asset no longer matches the listing's ${mismatches.join(", ")}.`,
    };
  }

  if (item.tradable === false) {
    return {
      status: "NOT_TRADABLE",
      item,
      reason: "The exact Steam asset is currently not tradable.",
    };
  }

  return { status: "VERIFIED", item };
}

export async function verifyListingOwnership(
  repository: SkinSherpaRepository,
  listingId: string,
  trigger: ListingOwnershipVerificationTrigger,
  options: {
    actorSteamId64?: string;
    providerFactory?: (steamId64: string) => SteamInventoryProvider;
    now?: Date;
  } = {},
): Promise<ListingOwnershipVerificationResult> {
  const context = await repository.getListingOwnershipContext(listingId);
  if (!context) throw new Error("Listing not found.");

  const now = options.now ?? new Date();
  const provider = (options.providerFactory ?? getInventoryProviderForSteamId)(context.sellerSteamId64);
  const inventory = await provider.refreshInventory(context.sellerSteamId64);
  const evaluation = evaluateExactListingAsset(context.listing, inventory);
  const listing = await repository.recordListingOwnershipVerification({
    listingId,
    trigger,
    status: evaluation.status,
    source: inventory.source,
    observedItem: evaluation.item,
    failureReason: evaluation.reason,
    checkedAt: inventory.refreshedAt ?? now,
    actorSteamId64: options.actorSteamId64,
  });

  return {
    listing,
    status: evaluation.status,
    verified: evaluation.status === "VERIFIED",
    reason: evaluation.reason,
  };
}

export function requireVerifiedListingOwnership(
  result: ListingOwnershipVerificationResult,
  purpose: string,
  allowedStatuses: Listing["status"][] = ["ACTIVE"],
) {
  if (!result.verified) {
    throw new Error(`${purpose} blocked: ${result.reason ?? "exact Steam asset verification failed."}`);
  }
  if (!allowedStatuses.includes(result.listing.status)) {
    throw new Error(`${purpose} blocked: listing status is ${result.listing.status.toLowerCase()}.`);
  }
  return result.listing;
}
