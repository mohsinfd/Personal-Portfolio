import type { DealStatus } from "@/lib/domain";

export const disputeResolutionOutcomes = ["RESUME_DEAL", "CANCEL_NO_FAULT", "BUYER_FAULT", "SELLER_FAULT"] as const;

export type DisputeResolutionOutcome = (typeof disputeResolutionOutcomes)[number];

export type DisputeReviewInput = {
  note: string | null;
};

export type DisputeResolutionInput = {
  outcome: DisputeResolutionOutcome;
  note: string | null;
};

const outcomeLabels: Record<DisputeResolutionOutcome, string> = {
  RESUME_DEAL: "Resume deal",
  CANCEL_NO_FAULT: "Cancel no-fault",
  BUYER_FAULT: "Cancel buyer fault",
  SELLER_FAULT: "Cancel seller fault",
};

export function isDisputeResolutionOutcome(value: string): value is DisputeResolutionOutcome {
  return disputeResolutionOutcomes.some((outcome) => outcome === value);
}

export function getDisputeResolutionOutcomeLabel(outcome: DisputeResolutionOutcome) {
  return outcomeLabels[outcome];
}

export function validateDisputeReview(input: DisputeReviewInput) {
  return {
    note: normalizeReviewNote(input.note, "Enter an admin review note before taking ownership of this dispute."),
  };
}

export function validateDisputeResolution(input: DisputeResolutionInput) {
  if (!isDisputeResolutionOutcome(input.outcome)) {
    throw new Error("Select a valid dispute resolution outcome.");
  }

  return {
    outcome: input.outcome,
    note: normalizeReviewNote(input.note, "Enter a resolution note before closing this dispute."),
  };
}

export function getResumeStatusForDisputedDeal(deal: {
  status?: DealStatus;
  events?: Array<{ type: string; fromStatus?: DealStatus }>;
  riskAcceptedAt?: Date;
  paymentProofUploadedAt?: Date;
  sellerConfirmedPaymentAt?: Date;
  tradeSentAt?: Date;
  tradeAcceptedAt?: Date;
}): DealStatus {
  const disputeOpenedFromStatus = deal.events
    ?.slice()
    .reverse()
    .find((event) => event.type === "DISPUTE_OPENED")
    ?.fromStatus;
  if (deal.status === "PAYMENT_PROOF_REJECTED" || disputeOpenedFromStatus === "PAYMENT_PROOF_REJECTED") {
    return "PAYMENT_PROOF_REJECTED";
  }
  if (deal.tradeAcceptedAt) return "RECEIVED_TRADE_PROTECTED";
  if (deal.tradeSentAt) return "TRADE_SENT";
  if (deal.sellerConfirmedPaymentAt) return "SELLER_CONFIRMED_PAYMENT";
  if (deal.paymentProofUploadedAt) return "PAYMENT_PROOF_UPLOADED";
  if (deal.riskAcceptedAt) return "RISK_ACCEPTED";
  return "TERMS_CONFIRMED";
}

export function getDisputeResolutionDealStatus(outcome: DisputeResolutionOutcome, deal: Parameters<typeof getResumeStatusForDisputedDeal>[0]) {
  return outcome === "RESUME_DEAL" ? getResumeStatusForDisputedDeal(deal) : "CANCELLED";
}

function normalizeReviewNote(value: string | null, emptyMessage: string) {
  const note = value?.trim() ?? "";
  if (note.length < 8) {
    throw new Error(emptyMessage);
  }
  return note.slice(0, 500);
}
