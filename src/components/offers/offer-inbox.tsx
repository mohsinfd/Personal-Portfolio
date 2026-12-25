import Link from "next/link";
import { ArrowLeftRight, Check, Clock3, ExternalLink, HandCoins, X } from "lucide-react";
import {
  acceptListingOfferAction,
  counterListingOfferAction,
  rejectListingOfferAction,
  withdrawListingOfferAction,
} from "@/app/actions";
import { ActionButton, Badge, Panel } from "@/components/primitives";
import type { User } from "@/lib/domain";
import { formatInr, formatIst } from "@/lib/format";
import type { OfferContext } from "@/lib/repositories/types";

export function OfferInbox({ offers, user }: { offers: OfferContext[]; user?: User }) {
  return (
    <Panel>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold text-[#ecfdf5]">Offers</h2>
          <p className="mt-1 text-sm text-[#c9d8cf]">
            {offers.length === 0 ? "No buyer-seller negotiations for this account." : `${offers.length} negotiation thread${offers.length === 1 ? "" : "s"}.`}
          </p>
        </div>
        <Badge tone={offers.some((context) => ["OPEN", "AWAITING_BUYER", "MANUAL_REVIEW"].includes(context.offer.status)) ? "warn" : "neutral"}>
          {offers.filter((context) => ["OPEN", "AWAITING_BUYER", "MANUAL_REVIEW"].includes(context.offer.status)).length} active
        </Badge>
      </div>
      <div className="mt-4 grid gap-3">
        {offers.length === 0 ? (
          <div className="rounded-lg border border-[#243027] bg-[#0b0f0d] p-3 text-sm text-[#96a79d]">
            Offers sent from verified listings appear here.
          </div>
        ) : (
          offers.map((context) => <OfferCard context={context} isBuyer={context.offer.buyerId === user?.id} key={context.offer.id} />)
        )}
      </div>
    </Panel>
  );
}

function OfferCard({ context, isBuyer }: { context: OfferContext; isBuyer: boolean }) {
  const { offer, listing, seller, buyer } = context;
  const canSellerRespond = !isBuyer && offer.status === "OPEN";
  const canBuyerRespond = isBuyer && offer.status === "AWAITING_BUYER";
  const canBuyerWithdraw = isBuyer && ["OPEN", "AWAITING_BUYER"].includes(offer.status);
  const eventNote = offer.events.at(-1)?.note;

  return (
    <article className="rounded-lg border border-[#243027] bg-[#0b0f0d] p-3">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <OfferStatusBadge status={offer.status} />
            <span className="text-xs text-[#96a79d]">{isBuyer ? `Seller: ${seller.displayName}` : `Buyer: ${buyer.displayName}`}</span>
          </div>
          <Link className="mt-2 block break-words text-base font-semibold text-[#ecfdf5] hover:text-[#9beef5]" href={`/listings/${listing.id}`}>
            {listing.item.marketHashName}
          </Link>
          <div className="mt-1 flex flex-wrap items-center gap-3 text-xs text-[#96a79d]">
            <span className="inline-flex items-center gap-1"><Clock3 className="h-3.5 w-3.5" />Expires {formatIst(offer.expiresAt)}</span>
            <span>Ask {formatInr(listing.askingPriceInr)}</span>
          </div>
        </div>
        <div className="text-left sm:text-right">
          <div className="font-mono text-xl font-semibold text-[#ecfdf5]">{formatInr(offer.currentAmountInr)}</div>
          <div className="mt-1 text-xs text-[#96a79d]">Current terms</div>
        </div>
      </div>

      {eventNote ? <p className="mt-3 rounded-md border border-[#243027] bg-[#101411] px-3 py-2 text-sm leading-6 text-[#c9d8cf]">{eventNote}</p> : null}

      {canSellerRespond ? <SellerResponse offerId={offer.id} amountInr={offer.currentAmountInr} /> : null}
      {canBuyerRespond ? <BuyerResponse offerId={offer.id} /> : null}
      {canBuyerWithdraw && !canBuyerRespond ? (
        <form action={withdrawListingOfferAction} className="mt-3">
          <input name="offerId" type="hidden" value={offer.id} />
          <ActionButton tone="secondary"><X className="h-4 w-4" />Withdraw</ActionButton>
        </form>
      ) : null}
      {offer.status === "CONVERTED" && offer.dealId ? (
        <Link className="mt-3 inline-flex min-h-10 items-center gap-2 rounded-md border border-[#3ee6a4]/35 bg-[#193326] px-4 py-2 text-sm font-semibold text-[#d8ffec]" href={`/deal/${offer.dealId}`}>
          <ExternalLink className="h-4 w-4" />Open deal room
        </Link>
      ) : null}

      <details className="mt-3 border-t border-[#243027] pt-3">
        <summary className="cursor-pointer text-xs font-semibold text-[#9beef5]">Offer history</summary>
        <ol className="mt-3 grid gap-2">
          {offer.events.map((event) => (
            <li className="grid gap-1 border-l border-[#344138] pl-3 text-xs text-[#96a79d]" key={event.id}>
              <span className="font-semibold text-[#d7e3dc]">{event.type.replaceAll("_", " ")}</span>
              <span>{formatIst(event.createdAt)}{event.amountInr ? ` / ${formatInr(event.amountInr)}` : ""}</span>
              {event.note ? <span className="text-[#c9d8cf]">{event.note}</span> : null}
            </li>
          ))}
        </ol>
      </details>
    </article>
  );
}

function SellerResponse({ offerId, amountInr }: { offerId: string; amountInr: number }) {
  return (
    <div className="mt-3 grid gap-3 border-t border-[#243027] pt-3">
      <div className="flex flex-wrap gap-2">
        <form action={acceptListingOfferAction}>
          <input name="offerId" type="hidden" value={offerId} />
          <ActionButton><Check className="h-4 w-4" />Accept</ActionButton>
        </form>
        <form action={rejectListingOfferAction}>
          <input name="offerId" type="hidden" value={offerId} />
          <ActionButton tone="danger"><X className="h-4 w-4" />Decline</ActionButton>
        </form>
      </div>
      <form action={counterListingOfferAction} className="grid gap-2 sm:grid-cols-[minmax(0,180px)_minmax(0,1fr)_auto]">
        <input name="offerId" type="hidden" value={offerId} />
        <input name="expiresInHours" type="hidden" value="48" />
        <input aria-label="Counter amount in INR" className="min-h-10 rounded-md border border-[#344138] bg-[#101411] px-3 font-mono text-[#ecfdf5] outline-none focus:border-[#51d8e8]" defaultValue={amountInr} min={100} name="amountInr" required step={1} type="number" />
        <input aria-label="Counteroffer note" className="min-h-10 rounded-md border border-[#344138] bg-[#101411] px-3 text-[#ecfdf5] outline-none focus:border-[#51d8e8]" maxLength={280} name="note" placeholder="Counter note" />
        <ActionButton tone="secondary"><ArrowLeftRight className="h-4 w-4" />Counter</ActionButton>
      </form>
    </div>
  );
}

function BuyerResponse({ offerId }: { offerId: string }) {
  return (
    <div className="mt-3 flex flex-wrap gap-2 border-t border-[#243027] pt-3">
      <form action={acceptListingOfferAction}>
        <input name="offerId" type="hidden" value={offerId} />
        <ActionButton><HandCoins className="h-4 w-4" />Accept counter</ActionButton>
      </form>
      <form action={rejectListingOfferAction}>
        <input name="offerId" type="hidden" value={offerId} />
        <ActionButton tone="danger"><X className="h-4 w-4" />Decline</ActionButton>
      </form>
      <form action={withdrawListingOfferAction}>
        <input name="offerId" type="hidden" value={offerId} />
        <ActionButton tone="secondary">Withdraw</ActionButton>
      </form>
    </div>
  );
}

function OfferStatusBadge({ status }: { status: OfferContext["offer"]["status"] }) {
  const tone = status === "CONVERTED" ? "safe" : status === "MANUAL_REVIEW" ? "risk" : ["OPEN", "AWAITING_BUYER"].includes(status) ? "warn" : "neutral";
  return <Badge tone={tone}>{status.replaceAll("_", " ")}</Badge>;
}
