import { describe, expect, it } from "vitest";
import { createSteamSession } from "../../src/lib/auth/session";
import {
  acknowledgeOperationalAlert,
  acknowledgeOperationalAlertForSession,
  getDemoStore,
  getOperationalAlertsForSession,
  raiseDispute,
  resetDemoStoreForTests,
  submitPaymentProof,
  transitionDeal,
} from "../../src/lib/demo-store";
import { validatePaymentProofInput } from "../../src/lib/payments/payment-proof";

describe("operational alerts", () => {
  it("creates an actionable seller alert when payment proof is uploaded", () => {
    resetDemoStoreForTests();
    transitionDeal("deal-demo-live", "CONFIRM_TERMS", "user-seller");

    transitionDeal("deal-demo-live", "CONFIRM_TERMS", "user-buyer");
    transitionDeal("deal-demo-live", "ACCEPT_RISK");

    submitPaymentProof(
      "deal-demo-live",
      validatePaymentProofInput(
        {
          utr: "881122334455",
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

    expect(getDemoStore().operationalAlerts).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          audience: "SELLER",
          entityId: "deal-demo-live",
          severity: "ACTION",
          status: "OPEN",
          title: "Payment proof needs seller confirmation",
          userId: "user-seller",
          deliveries: expect.arrayContaining([
            expect.objectContaining({ channel: "IN_APP", status: "SENT" }),
            expect.objectContaining({ channel: "EMAIL", status: "SKIPPED" }),
            expect.objectContaining({ channel: "WHATSAPP", status: "SKIPPED" }),
          ]),
        }),
      ]),
    );
  });

  it("creates and acknowledges admin risk alerts for disputes", () => {
    resetDemoStoreForTests();
    const dispute = raiseDispute("deal-protected", "Steam rollback reported");
    const alert = getDemoStore().operationalAlerts.find((candidate) => candidate.entityId === dispute.id);

    expect(alert).toMatchObject({
      audience: "ADMIN",
      severity: "RISK",
      status: "OPEN",
      title: "Dispute opened",
      deliveries: expect.arrayContaining([
        expect.objectContaining({ channel: "IN_APP", status: "SENT" }),
        expect.objectContaining({ channel: "EMAIL", status: "SKIPPED" }),
        expect.objectContaining({ channel: "TELEGRAM", status: "SKIPPED" }),
      ]),
    });

    const acknowledged = acknowledgeOperationalAlert(alert?.id ?? "");
    expect(acknowledged.status).toBe("ACKNOWLEDGED");
    expect(acknowledged.acknowledgedAt).toBeInstanceOf(Date);
    expect(getDemoStore().auditLogs[0]).toMatchObject({
      action: "OPERATIONAL_ALERT_ACKNOWLEDGED",
      entityId: acknowledged.id,
    });
  });

  it("scopes alerts to the signed-in Steam user", () => {
    resetDemoStoreForTests();
    const sellerSession = createSteamSession("76561199000000002", "SELLER", "demo");
    sellerSession.displayName = "RohanSkins";
    const buyerSession = createSteamSession("76561199000000001", "BUYER", "demo");
    buyerSession.displayName = "Aarav";

    const sellerAlerts = getOperationalAlertsForSession(sellerSession);
    const buyerAlerts = getOperationalAlertsForSession(buyerSession);

    expect(sellerAlerts.map((alert) => alert.id)).toContain("alert-seed-seller-payment-proof");
    expect(sellerAlerts.map((alert) => alert.id)).not.toContain("alert-seed-buyer-payment-proof");
    expect(buyerAlerts.map((alert) => alert.id)).toContain("alert-seed-buyer-payment-proof");
    expect(buyerAlerts.map((alert) => alert.id)).not.toContain("alert-seed-seller-payment-proof");
    expect(() => acknowledgeOperationalAlertForSession("alert-seed-dispute", sellerSession)).toThrow("Alert is not available for this session.");
  });
});
