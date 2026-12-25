import { notFound } from "next/navigation";
import { createDealAction, requestHighValueConsultationAction } from "@/app/actions";
import { ActionButton, Panel } from "@/components/primitives";
import { HighValueConsultationForm } from "@/components/high-value-consultation-form";
import { OfferComposer } from "@/components/offers/offer-composer";
import { RiskRadar } from "@/components/risk-radar";
import { SellerTrustProfile } from "@/components/seller-trust-profile";
import { SherpaVerdictCard } from "@/components/sherpa-verdict-card";
import { SkinCard } from "@/components/skin-card";
import { TrustLoadout } from "@/components/trust-loadout";
import { formatInr } from "@/lib/format";
import { getCurrentSession } from "@/lib/auth/session";
import { getRepository } from "@/lib/repositories/repository";

export const dynamic = "force-dynamic";

export default async function ListingDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const repository = getRepository();
  const listing = await repository.getListingById(id);
  if (!listing) notFound();

  const [seller, result, session] = await Promise.all([
    repository.getSellerById(listing.sellerId),
    repository.getSkinCheckResult({
      marketHashName: listing.item.marketHashName,
      wear: listing.item.wear,
      askingPriceInr: listing.askingPriceInr,
      source: "SkinSherpa listing",
      floatValue: listing.item.floatValue,
      pattern: listing.item.pattern,
      stickers: listing.item.stickers,
      tradeOrInspectLink: listing.item.inspectLink,
      buyerGoal: "PLAY",
    }),
    getCurrentSession(),
  ]);
  if (!seller) notFound();
  const dashboard = session ? await repository.getUserDashboard(session) : undefined;
  const canMakeOffer = Boolean(
    dashboard?.user && dashboard.seller?.id !== listing.sellerId && listing.status === "ACTIVE",
  );

  return (
    <main className="hud-grid min-h-screen">
      <div className="mx-auto grid max-w-7xl gap-5 px-4 py-6">
        <div className="grid gap-4 xl:grid-cols-[1fr_380px]">
          <div className="grid gap-4">
            <SkinCard listing={listing} />
            <SherpaVerdictCard
              confidence={result.pricing?.confidence}
              fairHighInr={result.pricing?.fairHighInr}
              fairLowInr={result.pricing?.fairLowInr}
              mainRisk={result.mainRisk}
              negotiationTargetInr={result.pricing?.negotiationTargetInr}
              priceObservedAt={result.pricing?.observedAt}
              priceSourceCount={result.pricing?.sourceCount}
              recommendation={result.recommendation}
              safetyScore={result.safetyScore}
              verdict={result.verdict}
            />
            <RiskRadar items={result.radar} />
            <HighValueConsultationForm
              action={requestHighValueConsultationAction}
              defaultEstimatedValueInr={listing.askingPriceInr}
              defaultItemName={listing.item.marketHashName}
              listingId={listing.id}
              sellerId={seller.id}
            />
          </div>
          <div className="grid content-start gap-4">
            <SellerTrustProfile seller={seller} />
            <Panel>
              <h2 className="text-lg font-semibold text-[#ecfdf5]">Trust loadout</h2>
              <div className="mt-3">
                <TrustLoadout badges={seller.badges} />
              </div>
              {canMakeOffer ? (
                <form action={createDealAction} className="mt-4">
                  <input name="listingId" type="hidden" value={listing.id} />
                  <ActionButton>Open deal room for {formatInr(listing.askingPriceInr)}</ActionButton>
                </form>
              ) : (
                <div className="mt-4 rounded-lg border border-[#344138] bg-[#0b0f0d] p-3 text-sm text-[#96a79d]">
                  {listing.status === "RESERVED" ? "This exact asset is reserved in another deal room." : listing.status !== "ACTIVE" ? `Listing is ${listing.status.toLowerCase()}.` : "Connect a buyer Steam account to transact."}
                </div>
              )}
            </Panel>
            {canMakeOffer ? (
              <OfferComposer
                listing={listing}
                suggestedAmountInr={result.pricing?.negotiationTargetInr ?? listing.askingPriceInr}
              />
            ) : null}
          </div>
        </div>
      </div>
    </main>
  );
}
