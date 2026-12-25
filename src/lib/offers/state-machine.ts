import type { ListingOffer, ListingOfferStatus, OfferActorRole } from "@/lib/domain";

export type OfferAction = "SELLER_COUNTER" | "SELLER_REJECT" | "BUYER_REJECT" | "BUYER_WITHDRAW" | "EXPIRE";

export type OfferTransition = {
  status: ListingOfferStatus;
  eventType: string;
};

const activeOfferStatuses: ListingOfferStatus[] = ["OPEN", "AWAITING_BUYER"];

export function assertOfferAcceptanceAllowed(offer: ListingOffer, actorRole: OfferActorRole, now = new Date()) {
  assertOfferNotExpired(offer, now);
  const allowed =
    (offer.status === "OPEN" && actorRole === "SELLER") ||
    (offer.status === "AWAITING_BUYER" && actorRole === "BUYER");
  if (!allowed) throw new Error("This actor cannot accept the offer in its current state.");
}

export function getOfferTransition(
  offer: ListingOffer,
  action: OfferAction,
  actorRole: OfferActorRole,
  now = new Date(),
): OfferTransition {
  if (action !== "EXPIRE") assertOfferNotExpired(offer, now);

  if (action === "SELLER_COUNTER" && offer.status === "OPEN" && actorRole === "SELLER") {
    return { status: "AWAITING_BUYER", eventType: "SELLER_COUNTERED" };
  }
  if (action === "SELLER_REJECT" && offer.status === "OPEN" && actorRole === "SELLER") {
    return { status: "REJECTED", eventType: "SELLER_REJECTED" };
  }
  if (action === "BUYER_REJECT" && offer.status === "AWAITING_BUYER" && actorRole === "BUYER") {
    return { status: "REJECTED", eventType: "BUYER_REJECTED_COUNTER" };
  }
  if (action === "BUYER_WITHDRAW" && activeOfferStatuses.includes(offer.status) && actorRole === "BUYER") {
    return { status: "WITHDRAWN", eventType: "BUYER_WITHDREW" };
  }
  if (action === "EXPIRE" && activeOfferStatuses.includes(offer.status) && actorRole === "SYSTEM" && offer.expiresAt <= now) {
    return { status: "EXPIRED", eventType: "OFFER_EXPIRED" };
  }
  throw new Error("Offer action is not allowed for this actor or state.");
}

export function assertOfferNotExpired(offer: ListingOffer, now = new Date()) {
  if (!activeOfferStatuses.includes(offer.status)) throw new Error("Offer is no longer active.");
  if (offer.expiresAt <= now) throw new Error("Offer has expired.");
}

export function isActiveOfferStatus(status: ListingOfferStatus) {
  return activeOfferStatuses.includes(status);
}
