import { beforeEach, describe, expect, it } from "vitest";
import { getDemoStore, resetDemoStoreForTests } from "@/lib/demo-store";
import type { ListingOffer } from "@/lib/domain";
import { assertOfferAcceptanceAllowed, getOfferTransition } from "@/lib/offers/state-machine";
import { validateCounterOfferTerms, validateNewOfferTerms } from "@/lib/offers/validation";

const now = new Date("2026-08-23T18:30:00Z");

describe("offer negotiation state machine", () => {
  beforeEach(() => resetDemoStoreForTests());

  it("validates bounded offer terms against a fresh active listing", () => {
    const listing = getDemoStore().listings[0];
    listing.ownershipVerifiedAt = now;

    expect(validateNewOfferTerms({ amountInr: 8_000, note: "  Ready   today  ", expiresInHours: 48 }, listing, now)).toEqual({
      amountInr: 8_000,
      note: "Ready today",
      expiresAt: new Date("2026-08-25T18:30:00Z"),
    });
    expect(() => validateNewOfferTerms({ amountInr: 100, expiresInHours: 48 }, listing, now)).toThrow(/below the supported/);
    expect(() => validateNewOfferTerms({ amountInr: 8_000, expiresInHours: 8 }, listing, now)).toThrow(/between 24 and 168/);
  });

  it("moves a seller counter to buyer response without mutating history", () => {
    const offer = buildOffer("OPEN");
    expect(getOfferTransition(offer, "SELLER_COUNTER", "SELLER", now)).toEqual({
      status: "AWAITING_BUYER",
      eventType: "SELLER_COUNTERED",
    });
    const listing = getDemoStore().listings[0];
    listing.ownershipVerifiedAt = now;
    expect(validateCounterOfferTerms({ amountInr: 8_200 }, listing, offer.currentAmountInr, now).amountInr).toBe(8_200);
    expect(() => validateCounterOfferTerms({ amountInr: 8_000 }, listing, offer.currentAmountInr, now)).toThrow(/must change/);
  });

  it("allows only the expected party to accept each active state", () => {
    expect(() => assertOfferAcceptanceAllowed(buildOffer("OPEN"), "BUYER", now)).toThrow(/cannot accept/);
    expect(() => assertOfferAcceptanceAllowed(buildOffer("OPEN"), "SELLER", now)).not.toThrow();
    expect(() => assertOfferAcceptanceAllowed(buildOffer("AWAITING_BUYER"), "SELLER", now)).toThrow(/cannot accept/);
    expect(() => assertOfferAcceptanceAllowed(buildOffer("AWAITING_BUYER"), "BUYER", now)).not.toThrow();
  });

  it("guards rejection, withdrawal, and expiry by role and status", () => {
    expect(getOfferTransition(buildOffer("OPEN"), "SELLER_REJECT", "SELLER", now).status).toBe("REJECTED");
    expect(getOfferTransition(buildOffer("AWAITING_BUYER"), "BUYER_REJECT", "BUYER", now).status).toBe("REJECTED");
    expect(getOfferTransition(buildOffer("OPEN"), "BUYER_WITHDRAW", "BUYER", now).status).toBe("WITHDRAWN");
    expect(() => getOfferTransition(buildOffer("OPEN"), "SELLER_REJECT", "BUYER", now)).toThrow(/not allowed/);

    const expired = buildOffer("OPEN");
    expired.expiresAt = new Date(now.getTime() - 1);
    expect(getOfferTransition(expired, "EXPIRE", "SYSTEM", now).status).toBe("EXPIRED");
    expect(() => getOfferTransition(expired, "EXPIRE", "SELLER", now)).toThrow(/not allowed/);
  });
});

function buildOffer(status: ListingOffer["status"]): ListingOffer {
  return {
    id: "offer-1",
    listingId: "listing-ak-redline",
    buyerId: "user-buyer",
    sellerId: "seller-rohan",
    status,
    currentAmountInr: 8_000,
    expiresAt: new Date(now.getTime() + 48 * 60 * 60 * 1000),
    createdAt: now,
    updatedAt: now,
    events: [],
  };
}
