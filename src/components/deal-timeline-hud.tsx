import { CheckCircle2, Circle, Clock3 } from "lucide-react";
import type { Deal, DealStatus } from "@/lib/domain";
import { formatIst } from "@/lib/format";
import { CountdownText } from "@/components/countdown-text";
import { Panel } from "@/components/primitives";

const steps: Array<{ status: DealStatus; label: string }> = [
  { status: "TERMS_CONFIRMED", label: "Terms confirmed" },
  { status: "PAYMENT_PROOF_UPLOADED", label: "Payment marked" },
  { status: "SELLER_CONFIRMED_PAYMENT", label: "Seller confirmed" },
  { status: "TRADE_SENT", label: "Steam trade sent" },
  { status: "RECEIVED_TRADE_PROTECTED", label: "Protection active" },
  { status: "FINALIZED", label: "Finalized" },
];

const progress: Record<DealStatus, number> = {
  CREATED: 0,
  TERMS_CONFIRMED: 1,
  RISK_ACCEPTED: 1,
  PAYMENT_PROOF_UPLOADED: 2,
  PAYMENT_PROOF_REJECTED: 2,
  SELLER_CONFIRMED_PAYMENT: 3,
  TRADE_SENT: 4,
  RECEIVED_TRADE_PROTECTED: 5,
  FINALIZED: 6,
  DISPUTED: 0,
  CANCELLED: 0,
};

export function DealTimelineHUD({ deal }: { deal: Deal }) {
  const currentIndex = deal.status === "DISPUTED" ? inferredProgress(deal) : progress[deal.status];
  const releaseAt = deal.finalizationAvailableAt;

  return (
    <Panel>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold text-[#ecfdf5]">Deal timeline HUD</h2>
          <p className="mt-1 text-sm text-[#96a79d]">Deal {deal.publicCode} • {deal.status.replaceAll("_", " ")}</p>
        </div>
        {deal.status === "RECEIVED_TRADE_PROTECTED" && releaseAt ? (
          <div className="rounded-lg border border-[#f4b04f]/35 bg-[#21190f] p-3 text-right">
            <div className="inline-flex items-center gap-2 text-sm text-[#ffd58d]">
              <Clock3 className="h-4 w-4" />
              Finalization after <CountdownText releaseAtIso={releaseAt.toISOString()} />
            </div>
            <div className="mt-1 text-xs text-[#96a79d]">{formatIst(releaseAt)}</div>
          </div>
        ) : null}
      </div>
      <div className="mt-5 grid gap-2 md:grid-cols-6">
        {steps.map((step) => {
          const done = progress[step.status] <= currentIndex;
          return (
            <div key={step.status} className="rounded-lg border border-[#243027] bg-[#0b0f0d] p-3">
              <div className="flex items-center gap-2">
                {done ? <CheckCircle2 className="h-4 w-4 text-[#3ee6a4]" /> : <Circle className="h-4 w-4 text-[#516158]" />}
                <span className="text-sm font-medium text-[#ecfdf5]">{step.label}</span>
              </div>
            </div>
          );
        })}
      </div>
    </Panel>
  );
}

function inferredProgress(deal: Deal) {
  const disputedFromStatus = deal.events
    .slice()
    .reverse()
    .find((event) => event.toStatus === "DISPUTED")
    ?.fromStatus;
  const eventProgress = disputedFromStatus ? progress[disputedFromStatus] : 0;
  if (deal.tradeAcceptedAt) return 5;
  if (deal.tradeSentAt) return 4;
  if (deal.sellerConfirmedPaymentAt) return 3;
  if (deal.paymentProofUploadedAt) return Math.max(2, eventProgress);
  if (deal.riskAcceptedAt || deal.termsConfirmedAt) return Math.max(1, eventProgress);
  return eventProgress;
}
