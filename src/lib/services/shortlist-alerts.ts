import { createHash } from "node:crypto";
import type { Listing, ListingShortlistEntry, OperationalAlertSeverity } from "@/lib/domain";
import { formatInr } from "@/lib/format";
import type { OperationalAlertInput } from "@/lib/services/operational-alerts";

export const SHORTLIST_MATERIAL_REPRICE_PERCENT = 5;
export const SHORTLIST_MATERIAL_REPRICE_INR = 500;

export type ShortlistAlertEvaluation = {
  alert?: OperationalAlertInput;
  fingerprint?: string;
  nextSnapshot: Pick<
    ListingShortlistEntry,
    | "askingPriceInrSnapshot"
    | "listingStatusSnapshot"
    | "ownershipVerificationStatusSnapshot"
    | "ownershipVerifiedAtSnapshot"
  >;
};

export function evaluateShortlistChange(
  entry: ListingShortlistEntry,
  listing: Listing,
  userId: string,
): ShortlistAlertEvaluation {
  const currentVerification = listing.ownershipVerificationStatus ?? "VERIFIED";
  const priceDelta = listing.askingPriceInr - entry.askingPriceInrSnapshot;
  const pricePercent = entry.askingPriceInrSnapshot > 0
    ? Math.abs(priceDelta / entry.askingPriceInrSnapshot) * 100
    : 0;
  const materialReprice = Math.abs(priceDelta) >= SHORTLIST_MATERIAL_REPRICE_INR
    && pricePercent >= SHORTLIST_MATERIAL_REPRICE_PERCENT;
  const statusChanged = listing.status !== entry.listingStatusSnapshot;
  const verificationChanged = currentVerification !== entry.ownershipVerificationStatusSnapshot;
  const changes: string[] = [];

  if (materialReprice) {
    changes.push(
      priceDelta < 0
        ? `Price dropped from ${formatInr(entry.askingPriceInrSnapshot)} to ${formatInr(listing.askingPriceInr)}.`
        : `Price increased from ${formatInr(entry.askingPriceInrSnapshot)} to ${formatInr(listing.askingPriceInr)}.`,
    );
  }
  if (statusChanged) changes.push(`Listing status changed from ${entry.listingStatusSnapshot} to ${listing.status}.`);
  if (verificationChanged) {
    changes.push(
      currentVerification === "VERIFIED"
        ? "Exact-asset ownership is verified again."
        : `Exact-asset verification changed to ${currentVerification.replaceAll("_", " ")}.`,
    );
  }

  const shouldAdvancePrice = materialReprice;
  const nextSnapshot = {
    askingPriceInrSnapshot: shouldAdvancePrice ? listing.askingPriceInr : entry.askingPriceInrSnapshot,
    listingStatusSnapshot: listing.status,
    ownershipVerificationStatusSnapshot: currentVerification,
    ownershipVerifiedAtSnapshot: listing.ownershipVerifiedAt,
  };
  if (changes.length === 0) return { nextSnapshot };

  const fingerprint = createShortlistAlertFingerprint(entry, listing, materialReprice);
  if (fingerprint === entry.lastAlertFingerprint) return { fingerprint, nextSnapshot };
  const severity = getShortlistAlertSeverity(listing, currentVerification, priceDelta, materialReprice);
  return {
    fingerprint,
    nextSnapshot,
    alert: {
      audience: "BUYER",
      userId,
      entityType: "LISTING_SHORTLIST",
      entityId: `${entry.id}:${fingerprint.slice(0, 12)}`,
      title: shortlistAlertTitle(listing, currentVerification, priceDelta, materialReprice),
      body: `${listing.item.marketHashName}: ${changes.join(" ")}`,
      severity,
      actionHref: `/listings/${listing.id}`,
    },
  };
}

function createShortlistAlertFingerprint(entry: ListingShortlistEntry, listing: Listing, materialReprice: boolean) {
  return createHash("sha256")
    .update([
      entry.id,
      materialReprice ? entry.askingPriceInrSnapshot : "price-unchanged",
      materialReprice ? listing.askingPriceInr : "price-unchanged",
      entry.listingStatusSnapshot,
      listing.status,
      entry.ownershipVerificationStatusSnapshot,
      listing.ownershipVerificationStatus ?? "VERIFIED",
    ].join(":"))
    .digest("hex");
}

function shortlistAlertTitle(
  listing: Listing,
  verification: ListingShortlistEntry["ownershipVerificationStatusSnapshot"],
  priceDelta: number,
  materialReprice: boolean,
) {
  if (["FROZEN", "SOLD", "CANCELLED", "STALE"].includes(listing.status) || verification !== "VERIFIED") {
    return "Shortlisted listing needs review";
  }
  if (listing.status === "ACTIVE" && verification === "VERIFIED") {
    if (!materialReprice) return "Shortlisted listing verified again";
    return priceDelta < 0 ? "Shortlisted price dropped" : "Shortlisted price increased";
  }
  return "Shortlisted listing changed";
}

function getShortlistAlertSeverity(
  listing: Listing,
  verification: ListingShortlistEntry["ownershipVerificationStatusSnapshot"],
  priceDelta: number,
  materialReprice: boolean,
): OperationalAlertSeverity {
  if (["FROZEN", "SOLD", "CANCELLED"].includes(listing.status) || verification !== "VERIFIED") return "RISK";
  if (listing.status === "STALE" || (materialReprice && priceDelta > 0)) return "ACTION";
  return "INFO";
}
