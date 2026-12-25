import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import DealRoomError from "@/app/deal/[id]/error";
import DealRoomLoading from "@/app/deal/[id]/loading";
import { DealCancellationForm } from "@/components/deal-cancellation-form";
import { DealExecutionStatus } from "@/components/deal-execution-status";
import { DisputeEvidencePanel } from "@/components/dispute-evidence-panel";
import { PaymentProofForm } from "@/components/payment-proof-form";
import { SkinCard } from "@/components/skin-card";
import { getDemoStore, resetDemoStoreForTests } from "@/lib/demo-store";

describe("deal execution UI", () => {
  it("shows the exact reservation and handoff identities", () => {
    resetDemoStoreForTests();
    const deal = getDemoStore().deals.find((candidate) => candidate.id === "deal-demo-live");
    const listing = deal ? getDemoStore().listings.find((candidate) => candidate.id === deal.listingId) : undefined;
    if (!deal || !listing) throw new Error("Execution fixture missing.");
    deal.tradeOfferId = "123456789";
    deal.tradeOfferUrl = "https://steamcommunity.com/tradeoffer/123456789/";
    deal.tradeSubmittedAssetId = deal.expectedAssetId;

    const markup = renderToStaticMarkup(<DealExecutionStatus deal={deal} listing={listing} />);
    expect(markup).toContain("Exact-asset execution");
    expect(markup).toContain(deal.expectedAssetId);
    expect(markup).toContain("EXCLUSIVELY RESERVED");
    expect(markup).toContain("Offer 123456789");
  });

  it("eagerly loads the deal room's above-the-fold skin image", () => {
    resetDemoStoreForTests();
    const listing = getDemoStore().listings.find((candidate) => candidate.id === "listing-deal-demo");
    if (!listing) throw new Error("Execution listing fixture missing.");

    const markup = renderToStaticMarkup(<SkinCard listing={listing} priority />);
    expect(markup).toContain('loading="eager"');
  });

  it("renders accessible loading and non-mutating error states", () => {
    const loading = renderToStaticMarkup(<DealRoomLoading />);
    const error = renderToStaticMarkup(<DealRoomError error={new Error("test")} reset={vi.fn()} />);
    expect(loading).toContain('aria-label="Loading deal room"');
    expect(error).toContain("Deal room unavailable");
    expect(error).toContain("No reservation, payment, trade, or dispute state was changed.");
  });

  it("shows rollback reporting only to a buyer or seller participant", () => {
    resetDemoStoreForTests();
    const deal = getDemoStore().deals.find((candidate) => candidate.status === "RECEIVED_TRADE_PROTECTED");
    if (!deal) throw new Error("Protected deal fixture missing.");
    const action = async () => undefined;

    const adminMarkup = renderToStaticMarkup(
      <DisputeEvidencePanel canRaiseDispute={false} canReportRollback={false} deal={deal} disputeAction={action} rollbackAction={action} />,
    );
    const partyMarkup = renderToStaticMarkup(
      <DisputeEvidencePanel canRaiseDispute canReportRollback deal={deal} disputeAction={action} rollbackAction={action} />,
    );

    expect(adminMarkup).not.toContain("Report Steam rollback");
    expect(adminMarkup).not.toContain("Raise dispute");
    expect(partyMarkup).toContain("Report Steam rollback");
    expect(partyMarkup).toContain("Raise dispute");
  });

  it("renders a clearly labelled reasoned admin cancellation override", () => {
    const markup = renderToStaticMarkup(<DealCancellationForm action={async () => undefined} isAdmin />);

    expect(markup).toContain("Required admin cancellation and release reason");
    expect(markup).toContain("Admin cancel and release item");
    expect(markup).toContain('minLength="8"');
    expect(markup).toContain("required");
  });

  it("lets React configure file submission for a server-action payment proof form", () => {
    const markup = renderToStaticMarkup(<PaymentProofForm action={async () => undefined} amountInr={8_500} />);

    expect(markup).toContain('type="file"');
    expect(markup).not.toContain("enctype=");
    expect(markup).not.toContain("method=");
  });
});
