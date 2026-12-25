import type { Listing } from "@/lib/domain";
import { LISTING_STALE_AFTER_MS, isListingOwnershipFresh } from "@/lib/services/listing-ownership-verification";

export const OFFER_MIN_AMOUNT_INR = 100;
export const OFFER_MAX_AMOUNT_INR = 10_000_000;
export const OFFER_MIN_EXPIRY_HOURS = 24;
export const OFFER_MAX_EXPIRY_HOURS = 168;
export const OFFER_DEFAULT_EXPIRY_HOURS = 48;
export const OFFER_NOTE_MAX_LENGTH = 280;

export type OfferTermsInput = {
  amountInr: number;
  note?: string;
  expiresInHours?: number;
};

export type ValidatedOfferTerms = {
  amountInr: number;
  note?: string;
  expiresAt: Date;
};

export function validateNewOfferTerms(input: OfferTermsInput, listing: Listing, now = new Date()): ValidatedOfferTerms {
  if (listing.status !== "ACTIVE") throw new Error("Offers require an active listing.");
  if (!isListingOwnershipFresh(listing, LISTING_STALE_AFTER_MS, now)) {
    throw new Error("Offers require current exact-asset ownership verification.");
  }
  const amountInr = validateOfferAmount(input.amountInr, listing);
  const expiresInHours = input.expiresInHours ?? OFFER_DEFAULT_EXPIRY_HOURS;
  if (!Number.isInteger(expiresInHours) || expiresInHours < OFFER_MIN_EXPIRY_HOURS || expiresInHours > OFFER_MAX_EXPIRY_HOURS) {
    throw new Error(`Offer expiry must be between ${OFFER_MIN_EXPIRY_HOURS} and ${OFFER_MAX_EXPIRY_HOURS} hours.`);
  }
  return {
    amountInr,
    note: normalizeOfferNote(input.note),
    expiresAt: new Date(now.getTime() + expiresInHours * 60 * 60 * 1000),
  };
}

export function validateCounterOfferTerms(input: OfferTermsInput, listing: Listing, currentAmountInr: number, now = new Date()) {
  const terms = validateNewOfferTerms(input, listing, now);
  if (terms.amountInr === currentAmountInr) throw new Error("Counter amount must change the current offer.");
  return terms;
}

export function validateOfferAmount(value: number, listing: Listing) {
  if (!Number.isSafeInteger(value) || value < OFFER_MIN_AMOUNT_INR || value > OFFER_MAX_AMOUNT_INR) {
    throw new Error(`Offer amount must be a whole INR value from ${OFFER_MIN_AMOUNT_INR} to ${OFFER_MAX_AMOUNT_INR}.`);
  }
  const referenceLow = listing.fairLowInr > 0 ? listing.fairLowInr : listing.askingPriceInr;
  const referenceHigh = Math.max(listing.askingPriceInr, listing.fairHighInr);
  if (value < Math.max(OFFER_MIN_AMOUNT_INR, Math.floor(referenceLow * 0.25))) {
    throw new Error("Offer is below the supported negotiation range.");
  }
  if (value > Math.min(OFFER_MAX_AMOUNT_INR, Math.ceil(referenceHigh * 2))) {
    throw new Error("Offer is above the supported negotiation range.");
  }
  return value;
}

export function normalizeOfferNote(value: string | undefined) {
  const note = value?.trim().replace(/\s+/g, " ");
  if (!note) return undefined;
  if (note.length > OFFER_NOTE_MAX_LENGTH) throw new Error(`Offer note must be ${OFFER_NOTE_MAX_LENGTH} characters or fewer.`);
  return note;
}

export function validateManualReviewReason(value: string) {
  const reason = value.trim().replace(/\s+/g, " ");
  if (reason.length < 8) throw new Error("Enter an operations review reason of at least 8 characters.");
  return reason.slice(0, 280);
}
