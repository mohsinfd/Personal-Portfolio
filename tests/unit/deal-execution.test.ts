import { beforeEach, describe, expect, it } from "vitest";
import { getDemoStore, resetDemoStoreForTests } from "@/lib/demo-store";
import { demoRepository } from "@/lib/repositories/demo-repository";
import { submitPaymentProof, transitionDeal } from "@/lib/demo-store";
import { validatePaymentProofInput } from "@/lib/payments/payment-proof";

describe("guarded deal execution", () => {
  beforeEach(() => resetDemoStoreForTests());

  it("atomically reserves one exact asset and closes competing offers", async () => {
    const offer = await demoRepository.createListingOffer("listing-bayonet-doppler", "user-buyer", {
      amountInr: 45_000,
    });
    const deal = await demoRepository.createDealFromListing("listing-bayonet-doppler", "user-buyer");
    const listing = getDemoStore().listings.find((candidate) => candidate.id === deal.listingId);

    expect(deal.expectedAssetId).toBe(listing?.item.assetId);
    expect(deal.reservationExpiresAt).toBeInstanceOf(Date);
    expect(listing).toMatchObject({ status: "RESERVED", reservedByDealId: deal.id });
    expect(offer.status).toBe("CLOSED_LISTING_RESERVED");
    expect(offer.events.at(-1)?.type).toBe("OFFER_CLOSED_LISTING_RESERVED");
    await expect(demoRepository.createDealFromListing("listing-bayonet-doppler", "user-buyer")).rejects.toThrow(/not available/);
  });

  it("requires a reason and releases a fresh listing on pre-payment cancellation", async () => {
    const deal = await demoRepository.createDealFromListing("listing-bayonet-doppler", "user-buyer");
    await expect(demoRepository.cancelDeal(deal.id, { actorRole: "BUYER", actorUserId: "user-buyer", reason: "short" })).rejects.toThrow(/at least 8/);

    const cancelled = await demoRepository.cancelDeal(deal.id, {
      actorRole: "BUYER",
      actorUserId: "user-buyer",
      reason: "Buyer decided not to proceed before payment.",
    });
    const listing = getDemoStore().listings.find((candidate) => candidate.id === deal.listingId);

    expect(cancelled).toMatchObject({ status: "CANCELLED", cancelledByUserId: "user-buyer" });
    expect(cancelled.events.at(-1)?.type).toBe("DEAL_CANCELLED");
    expect(cancelled.events.at(-1)?.note).toContain("BUYER cancelled before payment proof");
    expect(listing).toMatchObject({ status: "ACTIVE" });
    expect(listing?.reservedByDealId).toBeUndefined();
  });

  it("blocks progression when the exact-asset reservation drifts but still permits recovery cancellation", async () => {
    const deal = await demoRepository.createDealFromListing("listing-bayonet-doppler", "user-buyer");
    const listing = getDemoStore().listings.find((candidate) => candidate.id === deal.listingId);
    if (!listing) throw new Error("Expected reserved listing fixture.");
    listing.reservedByDealId = "deal-conflict";

    expect(() => (transitionDeal(deal.id, "CONFIRM_TERMS", "user-seller"), transitionDeal(deal.id, "CONFIRM_TERMS", "user-buyer"))).toThrow(/reservation mismatch/);

    const cancelled = await demoRepository.cancelDeal(deal.id, {
      actorRole: "BUYER",
      actorUserId: "user-buyer",
      reason: "Reservation mismatch requires a safe recovery cancellation.",
    });
    expect(cancelled.status).toBe("CANCELLED");
  });

  it("expires eligible reservations once and never auto-expires after payment proof", async () => {
    const deal = await demoRepository.createDealFromListing("listing-bayonet-doppler", "user-buyer");
    deal.reservationExpiresAt = new Date("2026-08-23T00:00:00.000Z");
    const listing = getDemoStore().listings.find((candidate) => candidate.id === deal.listingId);
    if (listing) listing.reservationExpiresAt = deal.reservationExpiresAt;

    const first = await demoRepository.runDealExecutionReconciliationJob(new Date("2026-08-24T00:00:00.000Z"));
    const second = await demoRepository.runDealExecutionReconciliationJob(new Date("2026-08-24T01:00:00.000Z"));

    expect(first).toMatchObject({ expiredDeals: 1, expiredDealIds: [deal.id] });
    expect(second.expiredDeals).toBe(0);
    expect(deal.status).toBe("CANCELLED");
    expect(deal.events.at(-1)?.type).toBe("DEAL_RESERVATION_EXPIRED");
  });

  it("blocks party cancellation and automatic expiry after payment evidence exists", async () => {
    const deal = await demoRepository.createDealFromListing("listing-bayonet-doppler", "user-buyer");
    transitionDeal(deal.id, "CONFIRM_TERMS", "user-seller");

    transitionDeal(deal.id, "CONFIRM_TERMS", "user-buyer");
    transitionDeal(deal.id, "ACCEPT_RISK");
    submitPaymentProof(deal.id, validatePaymentProofInput({
      utr: "612845990888",
      amountInr: deal.agreedPriceInr,
      payerName: "Aarav",
      payerUpi: "aarav@okhdfcbank",
      screenshot: {
        fileName: "paid.png",
        mimeType: "image/png",
        sizeBytes: 100_000,
        storageKey: `mock-private/${deal.id}/paid.png`,
        sha256: "d".repeat(64),
      },
    }, deal));

    await expect(demoRepository.cancelDeal(deal.id, {
      actorRole: "BUYER",
      actorUserId: "user-buyer",
      reason: "Attempt to cancel after submitting payment proof.",
    })).rejects.toThrow(/raise a dispute/);
    const result = await demoRepository.runDealExecutionReconciliationJob(new Date(Date.now() + 7 * 24 * 60 * 60 * 1000));
    expect(result.expiredDealIds).not.toContain(deal.id);
    expect(deal.status).toBe("PAYMENT_PROOF_UPLOADED");
  });

  it("records accurate admin override language after execution has progressed", async () => {
    const deal = getDemoStore().deals.find((candidate) => candidate.status === "RECEIVED_TRADE_PROTECTED");
    if (!deal) throw new Error("Protected deal fixture missing.");
    const cancelled = await demoRepository.cancelDeal(deal.id, {
      actorRole: "ADMIN",
      actorUserId: "user-admin",
      reason: "Admin reviewed rollback evidence and released the reservation.",
    });

    expect(cancelled.events.at(-1)?.note).toBe(
      "ADMIN override cancelled deal and released exact-asset reservation: Admin reviewed rollback evidence and released the reservation.",
    );
  });
});
