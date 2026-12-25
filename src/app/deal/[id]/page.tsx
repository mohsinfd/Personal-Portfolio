import { CheckCircle2, XCircle } from "lucide-react";
import { getTermsConfirmations } from "@/lib/deals/terms";
import {
  acceptRiskAction,
  buyerConfirmReceivedAction,
  cancelDealAction,
  confirmTermsAction,
  finalizeDealAction,
  markTradeSentAction,
  raiseDisputeAction,
  reportTradeRollbackAction,
  sellerConfirmPaymentAction,
  sellerRejectPaymentProofAction,
  simulateProtectionExpiryAction,
  uploadPaymentProofAction,
} from "@/app/actions";
import { DealTimelineHUD } from "@/components/deal-timeline-hud";
import { DealCancellationForm } from "@/components/deal-cancellation-form";
import { DealExecutionStatus } from "@/components/deal-execution-status";
import { DisputeEvidencePanel } from "@/components/dispute-evidence-panel";
import { ActionButton, Badge, Panel } from "@/components/primitives";
import { RiskRadar } from "@/components/risk-radar";
import { SafetyChecklist } from "@/components/safety-checklist";
import { SellerTrustProfile } from "@/components/seller-trust-profile";
import { SkinCard } from "@/components/skin-card";
import { TradeProtectionBanner } from "@/components/trade-protection-banner";
import { PaymentProofForm } from "@/components/payment-proof-form";
import { requireDealActor } from "@/lib/auth/guards";
import type { Evidence } from "@/lib/domain";
import { formatInr, formatIst } from "@/lib/format";
import { canFinalizeDeal, canRaiseDealDispute } from "@/lib/state-machines/deals";
import { getPrivateEvidenceStorage } from "@/lib/storage/private-storage";

export const dynamic = "force-dynamic";

export default async function DealRoomPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const actor = await requireDealActor(id);
  const context = actor.context;

  const { deal, listing, seller, buyer, radar } = context;
  const finalizeState = canFinalizeDeal(deal);
  const confirmations = getTermsConfirmations(deal);
  const accepted = Boolean(deal.riskAcceptedAt);
  const evidenceReadUrls = actor.isAdmin ? await getEvidenceReadUrls(deal.evidence) : {};

  return (
    <main className="hud-grid min-h-screen">
      <div className="mx-auto grid max-w-7xl gap-5 px-4 py-6">
        <Panel>
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <Badge tone={deal.status === "DISPUTED" ? "risk" : deal.status === "FINALIZED" ? "safe" : "info"}>{deal.status.replaceAll("_", " ")}</Badge>
              <h1 className="mt-3 text-3xl font-semibold text-[#ecfdf5]">Verified deal room {deal.publicCode}</h1>
              <p className="mt-2 text-sm leading-6 text-[#c9d8cf]">
                Buyer {buyer.displayName} and seller {seller.displayName} are transacting directly. SkinSherpa records evidence and risk acknowledgement only.
              </p>
            </div>
            <div className="rounded-lg border border-[#243027] bg-[#0b0f0d] p-3 text-right">
              <div className="text-xs uppercase tracking-[0.16em] text-[#96a79d]">Agreed price</div>
              <div className="font-mono text-3xl font-semibold text-[#ecfdf5]">{formatInr(deal.agreedPriceInr)}</div>
            </div>
          </div>
        </Panel>

        <TradeProtectionBanner deal={deal} />

        <div className="grid gap-4 xl:grid-cols-[1fr_390px]">
          <div className="grid gap-4">
            <SkinCard listing={listing} priority />
            <DealExecutionStatus deal={deal} listing={listing} />
            <DealTimelineHUD deal={deal} />
            <RiskRadar items={radar} />
            {deal.status === "CREATED" ? (
              <Panel tone="warning">
                <h2 className="text-lg font-semibold text-[#ecfdf5]">Terms first</h2>
                <p className="mt-1 text-sm leading-6 text-[#f3dfb6]">
                  Both participants must confirm the item and INR price before payment details can be revealed.
                </p>
                <p className="mt-2 text-sm text-[#c9d8cf]">Buyer: {confirmations.buyer ? "Confirmed" : "Pending"} / Seller: {confirmations.seller ? "Confirmed" : "Pending"}</p>
              </Panel>
            ) : (
              <SafetyChecklist
                acceptAction={acceptRiskAction.bind(null, deal.id)}
                accepted={accepted}
                canAccept={actor.isBuyer}
                upiFull={accepted ? seller.upiFull : ""}
                upiMasked={seller.upiMasked}
              />
            )}

            {["RISK_ACCEPTED", "PAYMENT_PROOF_REJECTED"].includes(deal.status) && actor.isBuyer ? (
              <PaymentProofForm action={uploadPaymentProofAction.bind(null, deal.id)} amountInr={deal.agreedPriceInr} />
            ) : null}

            <DealActions
              dealId={deal.id}
              termsAlreadyConfirmed={actor.isBuyer ? confirmations.buyer : confirmations.seller}
              status={deal.status}
              canFinalize={finalizeState.allowed}
              finalizeReason={finalizeState.reason}
              isAdmin={actor.isAdmin}
              isBuyer={actor.isBuyer}
              isSeller={actor.isSeller}
              expectedAssetId={deal.expectedAssetId}
              tradeOfferId={deal.tradeOfferId}
              tradeOfferUrl={deal.tradeOfferUrl}
            />
            <DisputeEvidencePanel
              canRaiseDispute={(actor.isBuyer || actor.isSeller) && canRaiseDealDispute(deal.status)}
              canReportRollback={actor.isBuyer || actor.isSeller}
              deal={deal}
              disputeAction={raiseDisputeAction.bind(null, deal.id)}
              evidenceReadUrls={evidenceReadUrls}
              rollbackAction={reportTradeRollbackAction.bind(null, deal.id)}
            />
          </div>

          <div className="grid content-start gap-4">
            <SellerTrustProfile seller={seller} />
            <Panel>
              <h2 className="text-lg font-semibold text-[#ecfdf5]">Event log</h2>
              <div className="mt-3 grid gap-2">
                {[...deal.events].reverse().map((event) => (
                  <div key={event.id} className="rounded-lg border border-[#243027] bg-[#0b0f0d] p-3">
                    <div className="text-sm font-semibold text-[#ecfdf5]">{event.type.replaceAll("_", " ")}</div>
                    <div className="mt-1 text-sm text-[#c9d8cf]">{event.note}</div>
                    <div className="mt-2 font-mono text-xs text-[#96a79d]">{formatIst(event.createdAt)}</div>
                  </div>
                ))}
              </div>
            </Panel>
          </div>
        </div>
      </div>
    </main>
  );
}

async function getEvidenceReadUrls(evidence: Evidence[]) {
  const storage = getPrivateEvidenceStorage();
  const entries = await Promise.all(
    evidence
      .filter((item) => item.storageKey)
      .map(async (item) => [item.id, await storage.getSignedReadUrl(item.storageKey as string, 300)] as const),
  );

  return Object.fromEntries(entries);
}

function DealActions({
  dealId,
  termsAlreadyConfirmed,
  status,
  canFinalize,
  finalizeReason,
  isAdmin,
  isBuyer,
  isSeller,
  expectedAssetId,
  tradeOfferId,
  tradeOfferUrl,
}: {
  dealId: string;
  termsAlreadyConfirmed: boolean;
  status: string;
  canFinalize: boolean;
  finalizeReason: string;
  isAdmin: boolean;
  isBuyer: boolean;
  isSeller: boolean;
  expectedAssetId: string;
  tradeOfferId?: string;
  tradeOfferUrl?: string;
}) {
  if (status === "FINALIZED") {
    return (
      <Panel tone="strong">
        <h2 className="text-lg font-semibold text-[#ecfdf5]">Deal finalized</h2>
        <p className="mt-1 text-sm text-[#c9d8cf]">Seller reputation is updated only at this point.</p>
      </Panel>
    );
  }

  if (status === "DISPUTED") {
    return (
      <Panel tone="danger">
        <h2 className="text-lg font-semibold text-[#ecfdf5]">Finalization blocked</h2>
        <p className="mt-1 text-sm text-[#ffaaa5]">Open dispute must be resolved by trust operations first.</p>
        {isAdmin ? <DealCancellationForm action={cancelDealAction.bind(null, dealId)} isAdmin /> : null}
      </Panel>
    );
  }

  if (status === "CANCELLED") {
    return (
      <Panel>
        <h2 className="text-lg font-semibold text-[#ecfdf5]">Deal room cancelled</h2>
        <p className="mt-1 text-sm text-[#c9d8cf]">The exact-asset reservation has been released. Evidence and history remain available.</p>
      </Panel>
    );
  }

  return (
    <Panel>
      <h2 className="text-lg font-semibold text-[#ecfdf5]">Next deal action</h2>
      <div className="mt-4 flex flex-wrap gap-3">
        {status === "CREATED" && (isBuyer || isSeller) && !termsAlreadyConfirmed ? (
          <form action={confirmTermsAction.bind(null, dealId)}>
            <ActionButton>Confirm terms</ActionButton>
          </form>
        ) : null}
        {status === "CREATED" && (isBuyer || isSeller) && termsAlreadyConfirmed ? (
          <p className="text-sm text-[#c9d8cf]">Your terms are confirmed. Waiting for the other participant.</p>
        ) : null}
        {status === "PAYMENT_PROOF_UPLOADED" && isSeller ? (
          <>
            <form action={sellerConfirmPaymentAction.bind(null, dealId)}>
              <ActionButton>
                <CheckCircle2 className="h-4 w-4" />
                Seller confirms receipt
              </ActionButton>
            </form>
            <form action={sellerRejectPaymentProofAction.bind(null, dealId)} className="flex min-w-0 flex-1 flex-wrap gap-2">
              <input
                className="min-h-10 min-w-56 flex-1 rounded-md border border-[#344138] bg-[#0b0f0d] px-3 text-sm text-[#ecfdf5] outline-none focus:border-[#ff6159]"
                maxLength={240}
                name="reason"
                placeholder="Reason if proof is wrong"
                required
              />
              <ActionButton tone="danger">
                <XCircle className="h-4 w-4" />
                Reject proof
              </ActionButton>
            </form>
          </>
        ) : null}
        {status === "SELLER_CONFIRMED_PAYMENT" && isSeller ? (
          <div className="grid w-full gap-2">
            <p className="text-sm leading-6 text-[#f3dfb6]">
              This records seller-submitted offer details. SkinSherpa does not independently read the contents of the Steam trade offer.
            </p>
          <form action={markTradeSentAction.bind(null, dealId)} className="grid w-full gap-2 md:grid-cols-[1fr_220px_auto]">
            <input name="submittedAssetId" type="hidden" value={expectedAssetId} />
            <input
              className="min-h-10 rounded-md border border-[#344138] bg-[#0b0f0d] px-3 text-sm text-[#ecfdf5] outline-none focus:border-[#51d8e8]"
              name="tradeOfferUrl"
              placeholder="https://steamcommunity.com/tradeoffer/123456789/"
              required
              type="url"
            />
            <input
              className="min-h-10 rounded-md border border-[#344138] bg-[#0b0f0d] px-3 font-mono text-sm text-[#ecfdf5] outline-none focus:border-[#51d8e8]"
              inputMode="numeric"
              name="tradeOfferId"
              pattern="[0-9]{6,24}"
              placeholder="Steam offer ID"
              required
            />
            <ActionButton>Record submitted offer</ActionButton>
          </form>
          </div>
        ) : null}
        {status === "TRADE_SENT" && isBuyer ? (
          <div className="grid w-full gap-3">
            {tradeOfferUrl ? (
              <a className="text-sm font-semibold text-[#8de9f2] underline-offset-4 hover:underline" href={tradeOfferUrl} rel="noreferrer" target="_blank">
                Inspect recorded Steam offer {tradeOfferId}
              </a>
            ) : null}
            <form action={buyerConfirmReceivedAction.bind(null, dealId)} className="flex flex-wrap gap-2">
              <input name="tradeOfferId" type="hidden" value={tradeOfferId ?? ""} />
              <input
                className="min-h-10 min-w-64 flex-1 rounded-md border border-[#344138] bg-[#0b0f0d] px-3 font-mono text-sm text-[#ecfdf5] outline-none focus:border-[#51d8e8]"
                name="receivedAssetId"
                placeholder="Received asset ID from your Steam inventory"
                required
              />
              <ActionButton>Confirm received asset ID</ActionButton>
            </form>
            <p className="text-xs leading-5 text-[#96a79d]">
              Buyer confirmation matches the reported inventory asset ID to this deal; it is not independent Steam trade-offer verification.
            </p>
          </div>
        ) : null}
        {status === "RECEIVED_TRADE_PROTECTED" && isAdmin ? (
          <>
            <form action={simulateProtectionExpiryAction.bind(null, dealId)}>
              <ActionButton tone="secondary">Simulate +9 days</ActionButton>
            </form>
            <form action={finalizeDealAction.bind(null, dealId)}>
              <ActionButton className={!canFinalize ? "opacity-50" : undefined} tone={canFinalize ? "primary" : "secondary"}>
                Finalize deal
              </ActionButton>
            </form>
            <span className="self-center text-sm text-[#96a79d]">{finalizeReason}</span>
          </>
        ) : null}
      </div>
      {((isBuyer || isSeller) && ["CREATED", "TERMS_CONFIRMED", "RISK_ACCEPTED"].includes(status)) || isAdmin ? (
        <DealCancellationForm action={cancelDealAction.bind(null, dealId)} isAdmin={isAdmin} />
      ) : null}
    </Panel>
  );
}
