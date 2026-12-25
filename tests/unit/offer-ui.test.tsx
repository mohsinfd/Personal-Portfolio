import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";
import DashboardError from "@/app/dashboard/error";
import DashboardLoading from "@/app/dashboard/loading";
import { OfferComposer } from "@/components/offers/offer-composer";
import { OfferInbox } from "@/components/offers/offer-inbox";
import { getDemoStore, resetDemoStoreForTests } from "@/lib/demo-store";
import { demoRepository } from "@/lib/repositories/demo-repository";

describe("offer UI", () => {
  beforeEach(() => resetDemoStoreForTests());

  it("renders a bounded exact-listing offer form", () => {
    const listing = getDemoStore().listings.find((candidate) => candidate.id === "listing-bayonet-doppler");
    if (!listing) throw new Error("Seed listing missing.");

    const markup = renderToStaticMarkup(<OfferComposer listing={listing} suggestedAmountInr={45_000} />);

    expect(markup).toContain("Make an offer");
    expect(markup).toContain('name="amountInr"');
    expect(markup).toContain('value="45000"');
    expect(markup).toContain('name="expiresInHours"');
    expect(markup).toContain('maxLength="280"');
  });

  it("renders seller-only accept, counter, and decline controls", async () => {
    const offer = await demoRepository.createListingOffer("listing-bayonet-doppler", "user-buyer", { amountInr: 45_000 });
    const context = await demoRepository.getOfferContext(offer.id);
    const seller = getDemoStore().users.find((user) => user.id === "user-seller");
    if (!context || !seller) throw new Error("Offer context missing.");

    const markup = renderToStaticMarkup(<OfferInbox offers={[context]} user={seller} />);

    expect(markup).toContain(">Accept<");
    expect(markup).toContain(">Counter<");
    expect(markup).toContain(">Decline<");
    expect(markup).not.toContain(">Withdraw<");
  });

  it("renders buyer response controls only after a seller counter", async () => {
    const offer = await demoRepository.createListingOffer("listing-bayonet-doppler", "user-buyer", { amountInr: 44_000 });
    await demoRepository.counterListingOffer(offer.id, "user-seller", { amountInr: 45_000 });
    const context = await demoRepository.getOfferContext(offer.id);
    const buyer = getDemoStore().users.find((user) => user.id === "user-buyer");
    if (!context || !buyer) throw new Error("Offer context missing.");

    const markup = renderToStaticMarkup(<OfferInbox offers={[context]} user={buyer} />);

    expect(markup).toContain("Accept counter");
    expect(markup).toContain(">Decline<");
    expect(markup).toContain(">Withdraw<");
    expect(markup).not.toContain('placeholder="Counter note"');
  });
});

describe("dashboard route states", () => {
  it("renders an accessible loading state", () => {
    const markup = renderToStaticMarkup(<DashboardLoading />);
    expect(markup).toContain('aria-busy="true"');
    expect(markup).toContain('aria-label="Loading dashboard"');
  });

  it("renders a retryable non-mutating error state", () => {
    const markup = renderToStaticMarkup(<DashboardError error={new Error("test")} reset={vi.fn()} />);
    expect(markup).toContain("Dashboard unavailable");
    expect(markup).toContain("No negotiation state was changed.");
    expect(markup).toContain("Retry");
  });
});
