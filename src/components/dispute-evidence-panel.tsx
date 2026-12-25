import { ExternalLink, FileWarning, PlusCircle, RotateCcw } from "lucide-react";
import type { Deal } from "@/lib/domain";
import { ActionButton, Panel } from "@/components/primitives";
import type { ComponentProps } from "react";
import { formatPaymentProofEvidence } from "@/lib/payments/payment-proof";

export function DisputeEvidencePanel({
  canRaiseDispute,
  canReportRollback,
  deal,
  disputeAction,
  evidenceReadUrls = {},
  rollbackAction,
}: {
  canRaiseDispute: boolean;
  canReportRollback: boolean;
  deal: Deal;
  disputeAction: ComponentProps<"form">["action"];
  evidenceReadUrls?: Record<string, string>;
  rollbackAction: ComponentProps<"form">["action"];
}) {
  return (
    <Panel tone={deal.status === "DISPUTED" ? "danger" : "default"}>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-start gap-3">
          <FileWarning className="mt-1 h-5 w-5 text-[#ff6159]" />
          <div>
            <h2 className="text-lg font-semibold text-[#ecfdf5]">Dispute and evidence</h2>
            <p className="mt-1 max-w-2xl text-sm leading-6 text-[#c9d8cf]">
              Raise a dispute if payment, item delivery, or Steam reversal does not match the deal terms. Direct UPI recovery is not guaranteed.
            </p>
          </div>
        </div>
        {canRaiseDispute ? (
          <form action={disputeAction}>
            <ActionButton tone="danger">
              <PlusCircle className="h-4 w-4" />
              Raise dispute
            </ActionButton>
          </form>
        ) : null}
      </div>
      {deal.status === "RECEIVED_TRADE_PROTECTED" && canReportRollback ? (
        <form action={rollbackAction} className="mt-4 grid gap-2 border-t border-[#ff6159]/25 pt-4 md:grid-cols-[1fr_auto]">
          <textarea
            className="min-h-20 resize-y rounded-md border border-[#6b3532] bg-[#0b0f0d] px-3 py-2 text-sm text-[#ecfdf5] outline-none focus:border-[#ff6159]"
            maxLength={500}
            minLength={12}
            name="reason"
            placeholder="Describe what Steam shows as reversed and when you observed it"
            required
          />
          <ActionButton className="self-end" tone="danger">
            <RotateCcw className="h-4 w-4" />
            Report Steam rollback
          </ActionButton>
        </form>
      ) : null}
      <div className="mt-4 grid gap-3 md:grid-cols-2">
        {deal.evidence.length === 0 ? (
          <div className="rounded-lg border border-[#243027] bg-[#0b0f0d] p-3 text-sm text-[#96a79d]">No evidence uploaded yet.</div>
        ) : (
          deal.evidence.map((evidence) => (
            <div key={evidence.id} className="rounded-lg border border-[#243027] bg-[#0b0f0d] p-3">
              <div className="text-sm font-semibold text-[#ecfdf5]">{evidence.label}</div>
              <div className="mt-1 text-sm text-[#96a79d]">{formatEvidence(evidence.metadata)}</div>
              {evidenceReadUrls[evidence.id] ? (
                <a
                  className="mt-3 inline-flex items-center gap-2 rounded-md border border-[#2d6b55] px-3 py-2 text-xs font-semibold text-[#d8ffec] transition hover:border-[#48f0a4] hover:text-white"
                  href={evidenceReadUrls[evidence.id]}
                  rel="noreferrer"
                  target="_blank"
                >
                  <ExternalLink className="h-3.5 w-3.5" />
                  Open private file
                </a>
              ) : null}
            </div>
          ))
        )}
        {deal.dispute ? (
          <div className="rounded-lg border border-[#ff6159]/35 bg-[#20100f] p-3">
            <div className="text-sm font-semibold text-[#ffd1ce]">{deal.dispute.category}</div>
            <div className="mt-1 text-sm text-[#ffaaa5]">{deal.dispute.summary}</div>
          </div>
        ) : null}
      </div>
    </Panel>
  );
}

function formatEvidence(metadata: string) {
  try {
    return formatPaymentProofEvidence(JSON.parse(metadata));
  } catch {
    return formatPaymentProofEvidence(metadata);
  }
}
