import { describe, expect, it } from "vitest";
import { canFinalizeDeal, getFinalizationAvailableAt } from "../../src/lib/state-machines/deals";
import { nextListingStatus } from "../../src/lib/state-machines/listings";
import {
  getDemoStore,
  markDisputeUnderReview,
  raiseDispute,
  rejectPaymentProof,
  resetDemoStoreForTests,
  resolveDispute,
  submitPaymentProof,
  transitionDeal,
} from "../../src/lib/demo-store";
import { validatePaymentProofInput } from "../../src/lib/payments/payment-proof";

describe("listing state transitions", () => {
  it("freezes an active listing", () => {
    expect(nextListingStatus("ACTIVE", "FREEZE")).toBe("FROZEN");
  });

  it("rejects invalid listing transitions", () => {
    expect(() => nextListingStatus("SOLD", "FREEZE")).toThrow("FREEZE is not allowed from SOLD");
  });
});

describe("deal state transitions", () => {
  it("creates a DealEvent for every state transition", () => {
    resetDemoStoreForTests();
    const deal = (transitionDeal("deal-demo-live", "CONFIRM_TERMS", "user-seller"), transitionDeal("deal-demo-live", "CONFIRM_TERMS", "user-buyer"));
    expect(deal.status).toBe("TERMS_CONFIRMED");
    expect(deal.events.at(-1)?.type).toBe("TERMS_CONFIRMED");
  });

  it("does not allow finalization before the 8-day protection buffer expires", () => {
    const tradeAcceptedAt = new Date("2026-05-18T10:00:00.000Z");
    const releaseAt = getFinalizationAvailableAt(tradeAcceptedAt);

    expect(releaseAt.toISOString()).toBe("2026-05-26T10:00:00.000Z");
    expect(
      canFinalizeDeal(
        {
          status: "RECEIVED_TRADE_PROTECTED",
          tradeAcceptedAt,
        },
        new Date("2026-05-25T10:00:00.000Z"),
      ),
    ).toEqual({
      allowed: false,
      reason: "Steam Trade Protection buffer has not expired.",
    });
  });

  it("allows finalization only after protection expiry", () => {
    expect(
      canFinalizeDeal(
        {
          status: "RECEIVED_TRADE_PROTECTED",
          tradeAcceptedAt: new Date("2026-05-18T10:00:00.000Z"),
        },
        new Date("2026-05-26T10:00:00.000Z"),
      ),
    ).toEqual({
      allowed: true,
      reason: "Trade Protection buffer expired with no dispute.",
    });
  });

  it("dispute blocks finalization", () => {
    resetDemoStoreForTests();
    raiseDispute("deal-protected", "Trade reversed during protection period");
    expect(() => transitionDeal("deal-protected", "FINALIZE")).toThrow("FINALIZE is not allowed from DISPUTED");
  });

  it("lets admins review and resume a cleared dispute", () => {
    resetDemoStoreForTests();
    const dispute = raiseDispute("deal-protected", "Steam delivery delay");

    const reviewed = markDisputeUnderReview(dispute.id, { note: "Checking payment proof and Steam timeline." });
    expect(reviewed.status).toBe("UNDER_REVIEW");

    const resolved = resolveDispute(dispute.id, { outcome: "RESUME_DEAL", note: "Timeline is consistent; resume protection monitoring." });
    const deal = getDemoStore().deals.find((candidate) => candidate.id === "deal-protected");

    expect(resolved.status).toBe("RESOLVED");
    expect(deal?.status).toBe("RECEIVED_TRADE_PROTECTED");
    expect(deal?.disputedAt).toBeUndefined();
    expect(deal?.events.at(-1)?.type).toBe("DISPUTE_RESOLVED");
  });

  it("penalizes and freezes seller listings on seller-fault dispute resolution", () => {
    resetDemoStoreForTests();
    const store = getDemoStore();
    const sellerBefore = store.sellers.find((seller) => seller.id === "seller-rohan")?.trustScore;
    const dispute = raiseDispute("deal-protected", "Fake item or rollback report");

    resolveDispute(dispute.id, { outcome: "SELLER_FAULT", note: "Seller failed to provide matching trade evidence." });

    const deal = store.deals.find((candidate) => candidate.id === "deal-protected");
    const seller = store.sellers.find((candidate) => candidate.id === "seller-rohan");
    const listing = store.listings.find((candidate) => candidate.id === "listing-deal-protected");
    expect(deal?.status).toBe("CANCELLED");
    expect(seller?.disputeCount).toBe(1);
    expect(sellerBefore).toBe(82);
    expect(seller?.trustScore).toBe(77);
    expect(seller?.badges).toContain("Dispute Strike");
    expect(listing?.status).toBe("FROZEN");
    expect(store.trustScoreSnapshots[0]).toMatchObject({
      sellerId: "seller-rohan",
      score: 77,
      trigger: "DISPUTE_RESOLVED",
      modelVersion: "seller-trust-v1",
    });
  });

  it("lets sellers reject bad payment proof and request a corrected upload", () => {
    resetDemoStoreForTests();
    transitionDeal("deal-demo-live", "CONFIRM_TERMS", "user-seller");

    transitionDeal("deal-demo-live", "CONFIRM_TERMS", "user-buyer");
    transitionDeal("deal-demo-live", "ACCEPT_RISK");
    submitPaymentProof(
      "deal-demo-live",
      validatePaymentProofInput(
        {
          utr: "612845990123",
          amountInr: 8500,
          payerName: "Aarav",
          payerUpi: "aarav@okhdfcbank",
          screenshot: {
            fileName: "receipt.png",
            mimeType: "image/png",
            sizeBytes: 120_000,
            storageKey: "mock-private/deal-demo-live/receipt.png",
          },
        },
        { agreedPriceInr: 8500 },
      ),
    );
    expect(getDemoStore().paymentProofReviews[0]).toMatchObject({
      dealId: "deal-demo-live",
      status: "PENDING_SELLER",
    });

    const deal = rejectPaymentProof("deal-demo-live", "UTR does not match bank statement");
    const review = getDemoStore().paymentProofReviews[0];

    expect(deal.status).toBe("PAYMENT_PROOF_REJECTED");
    expect(deal.paymentProofUploadedAt).toBeUndefined();
    expect(deal.evidence).toHaveLength(1);
    expect(deal.events.at(-1)?.type).toBe("PAYMENT_PROOF_REJECTED");
    expect(review.status).toBe("SELLER_REJECTED");
    expect(review.reviewNote).toBe("UTR does not match bank statement");
  });

  it("resumes a disputed rejected-proof room without erasing paid-risk state", () => {
    resetDemoStoreForTests();
    transitionDeal("deal-demo-live", "CONFIRM_TERMS", "user-seller");

    transitionDeal("deal-demo-live", "CONFIRM_TERMS", "user-buyer");
    transitionDeal("deal-demo-live", "ACCEPT_RISK");
    submitPaymentProof(
      "deal-demo-live",
      validatePaymentProofInput({
        utr: "612845990777",
        amountInr: 8500,
        payerName: "Aarav",
        payerUpi: "aarav@okhdfcbank",
        screenshot: {
          fileName: "receipt.png",
          mimeType: "image/png",
          sizeBytes: 120_000,
          storageKey: "mock-private/deal-demo-live/rejected.png",
          sha256: "e".repeat(64),
        },
      }, { agreedPriceInr: 8500 }),
    );
    rejectPaymentProof("deal-demo-live", "Bank statement does not show this UTR");
    const dispute = raiseDispute("deal-demo-live", "Payment settlement evidence conflict");
    resolveDispute(dispute.id, { outcome: "RESUME_DEAL", note: "Buyer may submit corrected settlement evidence." });

    expect(getDemoStore().deals.find((deal) => deal.id === "deal-demo-live")?.status).toBe("PAYMENT_PROOF_REJECTED");
  });

  it("records seller confirmation on pending payment proof reviews", () => {
    resetDemoStoreForTests();
    transitionDeal("deal-demo-live", "CONFIRM_TERMS", "user-seller");

    transitionDeal("deal-demo-live", "CONFIRM_TERMS", "user-buyer");
    transitionDeal("deal-demo-live", "ACCEPT_RISK");
    submitPaymentProof(
      "deal-demo-live",
      validatePaymentProofInput(
        {
          utr: "712845990124",
          amountInr: 8500,
          payerName: "Aarav",
          payerUpi: "aarav@okhdfcbank",
          screenshot: {
            fileName: "receipt.png",
            mimeType: "image/png",
            sizeBytes: 120_000,
            storageKey: "mock-private/deal-demo-live/receipt.png",
          },
        },
        { agreedPriceInr: 8500 },
      ),
    );

    transitionDeal("deal-demo-live", "SELLER_CONFIRM_PAYMENT");

    expect(getDemoStore().paymentProofReviews[0]).toMatchObject({
      dealId: "deal-demo-live",
      status: "SELLER_CONFIRMED",
      reviewNote: "Seller confirmed payment received.",
    });
  });

  it("blocks reused payment proof files across different deals", () => {
    resetDemoStoreForTests();
    transitionDeal("deal-demo-live", "CONFIRM_TERMS", "user-seller");

    transitionDeal("deal-demo-live", "CONFIRM_TERMS", "user-buyer");
    transitionDeal("deal-demo-live", "ACCEPT_RISK");
    submitPaymentProof(
      "deal-demo-live",
      validatePaymentProofInput(
        {
          utr: "812845990125",
          amountInr: 8500,
          payerName: "Aarav",
          payerUpi: "aarav@okhdfcbank",
          screenshot: {
            fileName: "receipt.png",
            mimeType: "image/png",
            sizeBytes: 120_000,
            storageKey: "mock-private/deal-demo-live/receipt.png",
            sha256: "b".repeat(64),
          },
        },
        { agreedPriceInr: 8500 },
      ),
    );
    transitionDeal("deal-terms", "ACCEPT_RISK");

    expect(() =>
      submitPaymentProof(
        "deal-terms",
        validatePaymentProofInput(
          {
            utr: "912845990126",
            amountInr: 10800,
            payerName: "Aarav",
            payerUpi: "aarav@okhdfcbank",
            screenshot: {
              fileName: "same-receipt.png",
              mimeType: "image/png",
              sizeBytes: 120_000,
              storageKey: "mock-private/deal-terms/receipt.png",
              sha256: "b".repeat(64),
            },
          },
          { agreedPriceInr: 10800 },
        ),
      ),
    ).toThrow("This payment proof file is already attached to another SkinSherpa deal.");
  });
});
