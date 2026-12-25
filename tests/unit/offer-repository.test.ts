import { beforeEach, describe, expect, it } from "vitest";
import { createSteamSession } from "@/lib/auth/session";
import { getDemoStore, resetDemoStoreForTests } from "@/lib/demo-store";
import { demoRepository } from "@/lib/repositories/demo-repository";

describe("offer repository", () => {
  beforeEach(() => resetDemoStoreForTests());

  it("creates one active privacy-safe buyer offer thread", async () => {
    const offer = await demoRepository.createListingOffer("listing-ak-redline", "user-buyer", {
      amountInr: 8_000,
      note: "Can close today",
    });
    const context = await demoRepository.getOfferContext(offer.id);

    expect(offer.status).toBe("OPEN");
    expect(offer.events[0]).toMatchObject({ type: "BUYER_SUBMITTED", actorRole: "BUYER", amountInr: 8_000 });
    expect(context?.seller).not.toHaveProperty("upiFull");
    expect(context?.seller).not.toHaveProperty("upiMasked");
    await expect(demoRepository.createListingOffer("listing-ak-redline", "user-buyer", { amountInr: 7_900 })).rejects.toThrow(/active offer thread/);
  });

  it("blocks self-offers and unrelated actors", async () => {
    await expect(demoRepository.createListingOffer("listing-ak-redline", "user-seller", { amountInr: 8_000 })).rejects.toThrow(/own listing/);
    const offer = await demoRepository.createListingOffer("listing-ak-redline", "user-buyer", { amountInr: 8_000 });
    await expect(demoRepository.counterListingOffer(offer.id, "user-admin", { amountInr: 8_200 })).rejects.toThrow(/listing seller/);
    await expect(demoRepository.transitionListingOffer(offer.id, "user-admin", "SELLER_REJECT")).rejects.toThrow(/not part/);
  });

  it("persists seller counters and buyer responses as immutable events", async () => {
    const offer = await demoRepository.createListingOffer("listing-ak-redline", "user-buyer", { amountInr: 8_000 });
    const countered = await demoRepository.counterListingOffer(offer.id, "user-seller", {
      amountInr: 8_200,
      note: "Meet here",
    });

    expect(countered.status).toBe("AWAITING_BUYER");
    expect(countered.events.map((event) => event.type)).toEqual(["BUYER_SUBMITTED", "SELLER_COUNTERED"]);
    const rejected = await demoRepository.transitionListingOffer(offer.id, "user-buyer", "BUYER_REJECT");
    expect(rejected.status).toBe("REJECTED");
    expect(rejected.events.map((event) => event.type)).toEqual([
      "BUYER_SUBMITTED",
      "SELLER_COUNTERED",
      "BUYER_REJECTED_COUNTER",
    ]);
  });

  it("scopes offer inboxes to the buyer and seller sessions", async () => {
    await demoRepository.createListingOffer("listing-ak-redline", "user-buyer", { amountInr: 8_000 });
    const buyer = createSteamSession("76561199000000001", "BUYER", "demo");
    const seller = createSteamSession("76561199000000002", "SELLER", "demo");
    const admin = createSteamSession("76561199000000003", "ADMIN", "demo");

    const buyerOffers = await demoRepository.getOffersForSession(buyer);
    const sellerOffers = await demoRepository.getOffersForSession(seller);
    expect(buyerOffers).toHaveLength(2);
    expect(sellerOffers).toHaveLength(2);
    expect(buyerOffers.filter((context) => context.offer.status === "OPEN")).toHaveLength(1);
    expect(await demoRepository.getOffersForSession(admin)).toHaveLength(0);
  });

  it("atomically converts a mutually accepted offer at the negotiated price", async () => {
    const offer = await demoRepository.createListingOffer("listing-bayonet-doppler", "user-buyer", {
      amountInr: 45_000,
    });

    const accepted = await demoRepository.acceptListingOffer(offer.id, "user-seller");
    const repeated = await demoRepository.acceptListingOffer(offer.id, "user-seller");

    expect(accepted.outcome).toBe("DEAL_CREATED");
    expect(accepted.deal).toMatchObject({ agreedPriceInr: 45_000, listingId: "listing-bayonet-doppler" });
    expect(accepted.offer).toMatchObject({ status: "CONVERTED", dealId: accepted.deal?.id });
    expect(repeated.deal?.id).toBe(accepted.deal?.id);
    expect(getDemoStore().deals.filter((deal) => deal.listingId === "listing-bayonet-doppler")).toHaveLength(1);
    expect(accepted.offer.events.at(-1)?.type).toBe("OFFER_ACCEPTED_AND_CONVERTED");
    expect(getDemoStore().auditLogs.some((log) => log.action === "OFFER_CONVERTED_TO_DEAL" && log.entityId === offer.id)).toBe(true);
  });

  it("routes accepted offers above the direct limit to manual review", async () => {
    const seller = getDemoStore().sellers[0];
    seller.manualMaxSingleDirectP2PInr = 20_000;
    const offer = await demoRepository.createListingOffer("listing-bayonet-doppler", "user-buyer", {
      amountInr: 45_000,
    });

    const result = await demoRepository.acceptListingOffer(offer.id, "user-seller");

    expect(result.outcome).toBe("MANUAL_REVIEW");
    expect(result.offer.status).toBe("MANUAL_REVIEW");
    expect(result.offer.dealId).toBeUndefined();
    expect(getDemoStore().deals.some((deal) => deal.listingId === "listing-bayonet-doppler")).toBe(false);
    const reviewAlerts = getDemoStore().operationalAlerts.filter(
      (alert) => alert.entityId === offer.id && alert.title.includes("review"),
    );
    expect(reviewAlerts.map((alert) => alert.audience).sort()).toEqual(["ADMIN", "BUYER", "SELLER"]);
  });

  it("expires stale offers once and preserves an immutable system event", async () => {
    const offer = await demoRepository.createListingOffer("listing-bayonet-doppler", "user-buyer", {
      amountInr: 45_000,
    });
    offer.expiresAt = new Date("2026-08-23T00:00:00.000Z");

    const first = await demoRepository.runOfferExpiryJob(new Date("2026-08-24T00:00:00.000Z"));
    const second = await demoRepository.runOfferExpiryJob(new Date("2026-08-24T01:00:00.000Z"));

    expect(first).toMatchObject({ scannedOffers: 1, expiredOffers: 1, expiredOfferIds: [offer.id] });
    expect(second).toMatchObject({ scannedOffers: 0, expiredOffers: 0, expiredOfferIds: [] });
    expect(offer.status).toBe("EXPIRED");
    expect(offer.events.at(-1)).toMatchObject({ type: "OFFER_EXPIRED", actorRole: "SYSTEM" });
  });

  it("requires an admin-reviewed limit before approving a manual-review offer", async () => {
    const seller = getDemoStore().sellers[0];
    seller.manualMaxSingleDirectP2PInr = 20_000;
    const offer = await demoRepository.createListingOffer("listing-bayonet-doppler", "user-buyer", {
      amountInr: 45_000,
    });
    await demoRepository.acceptListingOffer(offer.id, "user-seller");

    await expect(
      demoRepository.resolveManualReviewOffer(offer.id, "user-seller", "APPROVE", "Seller attempted approval"),
    ).rejects.toThrow(/Admin access/);
    await expect(
      demoRepository.resolveManualReviewOffer(offer.id, "user-admin", "APPROVE", "Reviewed high value offer"),
    ).rejects.toThrow(/Apply a reviewed seller limit/);

    seller.manualMaxSingleDirectP2PInr = 50_000;
    const approved = await demoRepository.resolveManualReviewOffer(
      offer.id,
      "user-admin",
      "APPROVE",
      "Reviewed buyer, seller, exact asset, and transaction exposure",
    );

    expect(approved.outcome).toBe("DEAL_CREATED");
    expect(approved.deal?.agreedPriceInr).toBe(45_000);
    expect(approved.offer.events.at(-1)).toMatchObject({ type: "ADMIN_APPROVED_AND_CONVERTED", actorRole: "ADMIN" });
    expect(getDemoStore().auditLogs.some((log) => log.action === "OFFER_REVIEW_APPROVED" && log.entityId === offer.id)).toBe(true);
  });

  it("lets admins reject manual review with party-scoped alerts", async () => {
    const seller = getDemoStore().sellers[0];
    seller.manualMaxSingleDirectP2PInr = 20_000;
    const offer = await demoRepository.createListingOffer("listing-bayonet-doppler", "user-buyer", {
      amountInr: 45_000,
    });
    await demoRepository.acceptListingOffer(offer.id, "user-seller");

    const rejected = await demoRepository.resolveManualReviewOffer(
      offer.id,
      "user-admin",
      "REJECT",
      "Transaction exposure could not be approved",
    );

    expect(rejected).toMatchObject({ outcome: "REJECTED", offer: { status: "REJECTED" } });
    expect(rejected.offer.events.at(-1)).toMatchObject({ type: "ADMIN_REJECTED_REVIEW", actorRole: "ADMIN" });
    const alerts = getDemoStore().operationalAlerts.filter((alert) => alert.entityId === offer.id && alert.title === "Offer review declined");
    expect(alerts.map((alert) => alert.audience).sort()).toEqual(["BUYER", "SELLER"]);
  });
});
