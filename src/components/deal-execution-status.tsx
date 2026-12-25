import { Clock3, ExternalLink, Fingerprint, ShieldCheck } from "lucide-react";
import type { Deal, Listing } from "@/lib/domain";
import { CountdownText } from "@/components/countdown-text";
import { Badge, Panel } from "@/components/primitives";
import { formatIst } from "@/lib/format";

export function DealExecutionStatus({ deal, listing }: { deal: Deal; listing: Listing }) {
  const reservationActive = listing.status === "RESERVED" && listing.reservedByDealId === deal.id;
  return (
    <Panel tone={reservationActive ? "strong" : deal.status === "CANCELLED" ? "default" : "danger"}>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-start gap-3">
          <ShieldCheck className={`mt-1 h-5 w-5 ${reservationActive ? "text-[#3ee6a4]" : "text-[#ff6159]"}`} />
          <div>
            <h2 className="text-lg font-semibold text-[#ecfdf5]">Exact-asset execution</h2>
            <p className="mt-1 text-sm text-[#c9d8cf]">Reserved seller asset <span className="font-mono text-[#ecfdf5]">{deal.expectedAssetId}</span></p>
          </div>
        </div>
        <Badge tone={reservationActive ? "safe" : deal.status === "CANCELLED" ? "neutral" : "risk"}>
          {reservationActive ? "EXCLUSIVELY RESERVED" : listing.status}
        </Badge>
      </div>

      <div className="mt-4 grid gap-3 md:grid-cols-3">
        <ExecutionFact icon={<Clock3 className="h-4 w-4" />} label="Reservation deadline">
          {deal.reservationExpiresAt ? (
            <><CountdownText releaseAtIso={deal.reservationExpiresAt.toISOString()} /> / {formatIst(deal.reservationExpiresAt)}</>
          ) : deal.status === "CANCELLED" ? "Released" : "Held through evidence review"}
        </ExecutionFact>
        <ExecutionFact icon={<Fingerprint className="h-4 w-4" />} label="Seller handoff">
          {deal.tradeOfferId ? `Offer ${deal.tradeOfferId} / asset ${deal.tradeSubmittedAssetId}` : "Not recorded"}
        </ExecutionFact>
        <ExecutionFact icon={<Fingerprint className="h-4 w-4" />} label="Buyer receipt">
          {deal.receivedAssetId ? `Inventory asset ${deal.receivedAssetId}` : "Not confirmed"}
        </ExecutionFact>
      </div>

      {deal.tradeOfferUrl ? (
        <a className="mt-4 inline-flex items-center gap-2 text-sm font-semibold text-[#8de9f2] underline-offset-4 hover:underline" href={deal.tradeOfferUrl} rel="noreferrer" target="_blank">
          <ExternalLink className="h-4 w-4" />
          Open recorded Steam offer
        </a>
      ) : null}
      {deal.cancellationReason ? <p className="mt-4 text-sm text-[#c9d8cf]">Cancellation: {deal.cancellationReason}</p> : null}
      {deal.rollbackReason ? <p className="mt-4 text-sm text-[#ffaaa5]">Rollback report: {deal.rollbackReason}</p> : null}
    </Panel>
  );
}

function ExecutionFact({ icon, label, children }: { icon: React.ReactNode; label: string; children: React.ReactNode }) {
  return (
    <div className="rounded-lg border border-[#243027] bg-[#0b0f0d] p-3">
      <div className="flex items-center gap-2 text-xs uppercase tracking-[0.14em] text-[#96a79d]">{icon}{label}</div>
      <div className="mt-2 break-words font-mono text-sm text-[#ecfdf5]">{children}</div>
    </div>
  );
}
