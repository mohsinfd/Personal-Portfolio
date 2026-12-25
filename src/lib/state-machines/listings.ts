import type { ListingStatus, SellerProfile } from "@/lib/domain";
import { canSellerCreateListing } from "@/lib/trust/scoring";

export type ListingAction = "RESERVE" | "RELEASE" | "REVERIFY" | "FREEZE" | "CANCEL" | "MARK_SOLD";

export function nextListingStatus(status: ListingStatus, action: ListingAction): ListingStatus {
  if (action === "RESERVE" && status === "ACTIVE") return "RESERVED";
  if (action === "RELEASE" && status === "RESERVED") return "ACTIVE";
  if (action === "REVERIFY" && status === "STALE") return "ACTIVE";
  if (action === "FREEZE" && ["ACTIVE", "RESERVED"].includes(status)) return "FROZEN";
  if (action === "CANCEL" && ["ACTIVE", "RESERVED", "STALE"].includes(status)) return "CANCELLED";
  if (action === "MARK_SOLD" && status === "RESERVED") return "SOLD";
  throw new Error(`${action} is not allowed from ${status}`);
}

export function assertSellerCanList(seller: SellerProfile, askingPriceInr: number) {
  const result = canSellerCreateListing(seller, askingPriceInr);
  if (!result.allowed) throw new Error(result.reason);
}
