import { beforeEach, describe, expect, it } from "vitest";
import { getDemoStore, resetDemoStoreForTests, submitPaymentProof, transitionDeal } from "@/lib/demo-store";
import { validateTradeHandoffInput, validateTradeReceiptInput } from "@/lib/deals/trade-handoff";
import { demoRepository } from "@/lib/repositories/demo-repository";
import { validatePaymentProofInput } from "@/lib/payments/payment-proof";

describe("exact Steam trade handoff", () => {
  beforeEach(() => resetDemoStoreForTests());

  it("requires an exact Steam offer URL, ID, and reserved seller asset", () => {
    const deal = { expectedAssetId: "seller-asset-1" };
    expect(validateTradeHandoffInput({
      tradeOfferUrl: "https://steamcommunity.com/tradeoffer/123456789/",
      tradeOfferId: "123456789",
      submittedAssetId: "seller-asset-1",
    }, deal)).toEqual({
      tradeOfferUrl: "https://steamcommunity.com/tradeoffer/123456789/",
      tradeOfferId: "123456789",
      submittedAssetId: "seller-asset-1",
    });
    expect(() => validateTradeHandoffInput({
      tradeOfferUrl: "https://example.com/tradeoffer/123456789/",
      tradeOfferId: "123456789",
      submittedAssetId: "seller-asset-1",
    }, deal)).toThrow(/exact https/);
    expect(() => validateTradeHandoffInput({
      tradeOfferUrl: "https://steamcommunity.com/tradeoffer/123456789/",
      tradeOfferId: "123456789",
      submittedAssetId: "substituted-asset",
    }, deal)).toThrow(/does not match/);
  });

  it("records seller and buyer evidence while allowing the buyer inventory asset ID to change", async () => {
    const deal = await readyPaidDeal();
    const sent = await demoRepository.submitTradeHandoff(deal.id, {
      tradeOfferUrl: "https://steamcommunity.com/tradeoffer/987654321/",
      tradeOfferId: "987654321",
      submittedAssetId: deal.expectedAssetId,
    });
    const listing = (await demoRepository.getDealContext(deal.id))?.listing;
    if (!listing) throw new Error("Listing fixture missing.");
    const received = await demoRepository.confirmTradeReceipt(deal.id, {
      tradeOfferId: "987654321",
      receivedItem: { ...listing.item, id: "buyer-item", assetId: "buyer-asset-9001" },
    });

    expect(sent).toMatchObject({ status: "RECEIVED_TRADE_PROTECTED", tradeOfferId: "987654321" });
    expect(received).toMatchObject({ status: "RECEIVED_TRADE_PROTECTED", receivedAssetId: "buyer-asset-9001" });
    expect(received.evidence.slice(-2).map((evidence) => evidence.label)).toEqual([
      "Exact Steam trade offer submitted",
      "Buyer exact-item receipt",
    ]);
    expect(received.finalizationAvailableAt).toBeInstanceOf(Date);
  });

  it("rejects a buyer receipt for a substituted item or different offer", () => {
    const listing = {
      item: {
        id: "listed-item",
        assetId: "seller-asset",
        classId: "class-1",
        instanceId: "instance-1",
        marketHashName: "AK-47 | Redline (Field-Tested)",
        wear: "Field-Tested",
        stickers: [],
        inspectLink: "steam://inspect",
        imageUrl: "",
        category: "Rifle",
      },
    };
    expect(() => validateTradeReceiptInput({
      tradeOfferId: "222222222",
      receivedItem: { ...listing.item, id: "received", assetId: "buyer-asset", marketHashName: "AWP | Asiimov (Battle-Scarred)" },
    }, { tradeOfferId: "111111111" }, listing)).toThrow(/recorded Steam trade offer/);
    expect(() => validateTradeReceiptInput({
      tradeOfferId: "111111111",
      receivedItem: { ...listing.item, id: "received", assetId: "buyer-asset", classId: "class-2" },
    }, { tradeOfferId: "111111111" }, listing)).toThrow(/class does not match/);
  });

  it("records a rollback report, blocks finalization, and defers reputation fault", async () => {
    const deal = await readyPaidDeal();
    await demoRepository.submitTradeHandoff(deal.id, {
      tradeOfferUrl: "https://steamcommunity.com/tradeoffer/777777777/",
      tradeOfferId: "777777777",
      submittedAssetId: deal.expectedAssetId,
    });
    const listing = (await demoRepository.getDealContext(deal.id))?.listing;
    if (!listing) throw new Error("Listing fixture missing.");
    await demoRepository.confirmTradeReceipt(deal.id, {
      tradeOfferId: "777777777",
      receivedItem: { ...listing.item, id: "buyer-item", assetId: "buyer-asset-rollback" },
    });
    const rollback = await demoRepository.reportTradeRollback(deal.id, {
      actorUserId: "user-buyer",
      actorRole: "BUYER",
      reason: "Steam history shows the protected trade was reversed.",
    });
    const repeated = await demoRepository.reportTradeRollback(deal.id, {
      actorUserId: "user-buyer",
      actorRole: "BUYER",
      reason: "Steam history shows the protected trade was reversed.",
    });

    expect(rollback).toMatchObject({ status: "DISPUTED", rollbackReportedByUserId: "user-buyer" });
    expect(repeated.rollbackReportedAt).toEqual(rollback.rollbackReportedAt);
    expect(rollback.evidence.at(-1)?.label).toBe("Steam Trade Protection rollback report");
    expect(rollback.dispute?.category).toBe("Steam Trade Protection rollback reported");
    expect(getDemoStore().sellers[0].rollbackReports).toBe(0);
    expect(() => transitionDeal(deal.id, "FINALIZE")).toThrow(/not allowed/);
    if (!rollback.dispute) throw new Error("Rollback dispute missing.");
    await demoRepository.resolveDispute(rollback.dispute.id, {
      outcome: "SELLER_FAULT",
      note: "Steam history confirms seller-side protected trade reversal.",
    });
    expect(getDemoStore().sellers[0].rollbackReports).toBe(1);
    expect(rollback.status).toBe("CANCELLED");
  });
});

async function readyPaidDeal() {
  const deal = await demoRepository.createDealFromListing("listing-bayonet-doppler", "user-buyer");
  transitionDeal(deal.id, "CONFIRM_TERMS", "user-seller");

  transitionDeal(deal.id, "CONFIRM_TERMS", "user-buyer");
  transitionDeal(deal.id, "ACCEPT_RISK");
  submitPaymentProof(deal.id, validatePaymentProofInput({
    utr: "612845990999",
    amountInr: deal.agreedPriceInr,
    payerName: "Aarav",
    payerUpi: "aarav@okhdfcbank",
    screenshot: {
      fileName: "receipt.png",
      mimeType: "image/png",
      sizeBytes: 120_000,
      storageKey: `mock-private/${deal.id}/receipt.png`,
      sha256: "c".repeat(64),
    },
  }, deal));
  transitionDeal(deal.id, "SELLER_CONFIRM_PAYMENT");
  return deal;
}
