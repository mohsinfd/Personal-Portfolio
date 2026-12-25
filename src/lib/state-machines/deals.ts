import type { Deal, DealStatus } from "@/lib/domain";

export const TRADE_PROTECTION_BUFFER_DAYS = 8;
export const DEAL_ROOM_RESERVATION_HOURS = 24;
export const PAYMENT_REVEAL_RESERVATION_HOURS = 4;

export type DealCancellationActorRole = "BUYER" | "SELLER" | "ADMIN" | "SYSTEM";

export type DealAction =
  | "CONFIRM_TERMS"
  | "ACCEPT_RISK"
  | "UPLOAD_PAYMENT_PROOF"
  | "REJECT_PAYMENT_PROOF"
  | "SELLER_CONFIRM_PAYMENT"
  | "MARK_TRADE_SENT"
  | "BUYER_CONFIRM_RECEIVED"
  | "FINALIZE"
  | "CANCEL"
  | "RAISE_DISPUTE";

const allowedTransitions: Record<DealAction, DealStatus[]> = {
  CONFIRM_TERMS: ["CREATED"],
  ACCEPT_RISK: ["TERMS_CONFIRMED"],
  UPLOAD_PAYMENT_PROOF: ["RISK_ACCEPTED", "PAYMENT_PROOF_REJECTED"],
  REJECT_PAYMENT_PROOF: ["PAYMENT_PROOF_UPLOADED"],
  SELLER_CONFIRM_PAYMENT: ["PAYMENT_PROOF_UPLOADED"],
  MARK_TRADE_SENT: ["SELLER_CONFIRMED_PAYMENT"],
  BUYER_CONFIRM_RECEIVED: ["TRADE_SENT"],
  FINALIZE: ["RECEIVED_TRADE_PROTECTED"],
  CANCEL: ["CREATED", "TERMS_CONFIRMED", "RISK_ACCEPTED"],
  RAISE_DISPUTE: [
    "TERMS_CONFIRMED",
    "RISK_ACCEPTED",
    "PAYMENT_PROOF_UPLOADED",
    "PAYMENT_PROOF_REJECTED",
    "SELLER_CONFIRMED_PAYMENT",
    "TRADE_SENT",
    "RECEIVED_TRADE_PROTECTED",
  ],
};

export function assertDealActionAllowed(deal: Deal, action: DealAction, now = new Date()) {
  if (!allowedTransitions[action].includes(deal.status)) {
    throw new Error(`${action} is not allowed from ${deal.status}`);
  }

  if (action === "FINALIZE") {
    const result = canFinalizeDeal(deal, now);
    if (!result.allowed) throw new Error(result.reason);
  }
}

export function canRaiseDealDispute(status: DealStatus) {
  return allowedTransitions.RAISE_DISPUTE.includes(status);
}

export function getDealReservationExpiresAt(status: Pick<Deal, "status">["status"], now = new Date()) {
  if (status === "CREATED" || status === "TERMS_CONFIRMED") {
    return new Date(now.getTime() + DEAL_ROOM_RESERVATION_HOURS * 60 * 60 * 1000);
  }
  if (status === "RISK_ACCEPTED") {
    return new Date(now.getTime() + PAYMENT_REVEAL_RESERVATION_HOURS * 60 * 60 * 1000);
  }
  return undefined;
}

export function assertDealCancellationAllowed(
  deal: Pick<Deal, "status" | "reservationExpiresAt">,
  actorRole: DealCancellationActorRole,
  reason: string,
  now = new Date(),
) {
  if (reason.trim().length < 8) throw new Error("Cancellation reason must be at least 8 characters.");
  if (["FINALIZED", "CANCELLED"].includes(deal.status)) {
    throw new Error(`Cancellation is not allowed from ${deal.status}.`);
  }
  if (actorRole === "SYSTEM") {
    if (!["CREATED", "TERMS_CONFIRMED", "RISK_ACCEPTED"].includes(deal.status)) {
      throw new Error("Automatic expiry stops once payment proof exists.");
    }
    if (!deal.reservationExpiresAt || deal.reservationExpiresAt > now) {
      throw new Error("Deal reservation has not expired.");
    }
    return;
  }
  if (actorRole !== "ADMIN" && !["CREATED", "TERMS_CONFIRMED", "RISK_ACCEPTED"].includes(deal.status)) {
    throw new Error("Buyer or seller cancellation stops once payment proof exists; raise a dispute instead.");
  }
}

export function getDealCancellationEventNote(actorRole: DealCancellationActorRole, reason: string) {
  if (actorRole === "SYSTEM") return `SYSTEM reservation expired: ${reason}`;
  if (actorRole === "ADMIN") return `ADMIN override cancelled deal and released exact-asset reservation: ${reason}`;
  return `${actorRole} cancelled before payment proof: ${reason}`;
}

export function getFinalizationAvailableAt(tradeAcceptedAt: Date) {
  const releaseAt = new Date(tradeAcceptedAt);
  releaseAt.setDate(releaseAt.getDate() + TRADE_PROTECTION_BUFFER_DAYS);
  return releaseAt;
}

export function canFinalizeDeal(deal: Pick<Deal, "status" | "tradeAcceptedAt" | "disputedAt">, now = new Date()) {
  if (deal.status !== "RECEIVED_TRADE_PROTECTED") {
    return { allowed: false, reason: "Deal must be in Trade Protection state before finalization." };
  }

  if (deal.disputedAt) {
    return { allowed: false, reason: "Open dispute blocks finalization." };
  }

  if (!deal.tradeAcceptedAt) {
    return { allowed: false, reason: "Buyer receipt time is required." };
  }

  const releaseAt = getFinalizationAvailableAt(deal.tradeAcceptedAt);
  if (now < releaseAt) {
    return { allowed: false, reason: "Steam Trade Protection buffer has not expired." };
  }

  return { allowed: true, reason: "Trade Protection buffer expired with no dispute." };
}
