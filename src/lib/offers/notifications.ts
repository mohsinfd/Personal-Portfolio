import type { OfferActorRole } from "@/lib/domain";
import type { OperationalAlertInput } from "@/lib/services/operational-alerts";

export type OfferNotificationKind =
  | "SUBMITTED"
  | "COUNTERED"
  | "REJECTED"
  | "WITHDRAWN"
  | "MANUAL_REVIEW"
  | "MANUAL_REJECTED"
  | "CONVERTED"
  | "EXPIRED";

type OfferNotificationContext = {
  kind: OfferNotificationKind;
  offerId: string;
  itemName: string;
  amountInr: number;
  buyerUserId: string;
  sellerUserId: string;
  actorRole?: OfferActorRole;
  dealId?: string;
  reviewReason?: string;
};

export function buildOfferAlerts(context: OfferNotificationContext): OperationalAlertInput[] {
  const amount = `INR ${context.amountInr.toLocaleString("en-IN")}`;
  const inboxHref = "/dashboard?view=offers";

  if (context.kind === "SUBMITTED") {
    return [offerAlert("SELLER", context.sellerUserId, context, "New offer received", `${context.itemName} received a ${amount} offer.`, "ACTION", inboxHref)];
  }
  if (context.kind === "COUNTERED") {
    return [offerAlert("BUYER", context.buyerUserId, context, "Seller sent a counteroffer", `${context.itemName} is now offered at ${amount}.`, "ACTION", inboxHref)];
  }
  if (context.kind === "WITHDRAWN") {
    return [offerAlert("SELLER", context.sellerUserId, context, "Buyer withdrew an offer", `The ${amount} offer for ${context.itemName} was withdrawn.`, "INFO", inboxHref)];
  }
  if (context.kind === "REJECTED") {
    const buyerRejected = context.actorRole === "BUYER";
    return [
      offerAlert(
        buyerRejected ? "SELLER" : "BUYER",
        buyerRejected ? context.sellerUserId : context.buyerUserId,
        context,
        "Offer declined",
        `The ${amount} offer for ${context.itemName} was declined.`,
        "INFO",
        inboxHref,
      ),
    ];
  }
  if (context.kind === "MANUAL_REVIEW") {
    const body = `${context.itemName} at ${amount} needs review before a direct deal can open. ${context.reviewReason ?? "Transaction policy review required."}`;
    return [
      offerAlert("ADMIN", undefined, context, "Offer needs manual review", body, "RISK", "/admin?queue=alerts"),
      offerAlert("BUYER", context.buyerUserId, context, "Offer paused for safety review", body, "ACTION", inboxHref),
      offerAlert("SELLER", context.sellerUserId, context, "Offer paused for safety review", body, "ACTION", inboxHref),
    ];
  }
  if (context.kind === "MANUAL_REJECTED") {
    const body = `${context.itemName} at ${amount} was not approved for a direct deal. ${context.reviewReason ?? "Operations review declined the offer."}`;
    return [
      offerAlert("BUYER", context.buyerUserId, context, "Offer review declined", body, "RISK", inboxHref),
      offerAlert("SELLER", context.sellerUserId, context, "Offer review declined", body, "RISK", inboxHref),
    ];
  }
  if (context.kind === "CONVERTED") {
    const href = context.dealId ? `/deal/${context.dealId}` : inboxHref;
    const body = `${context.itemName} was agreed at ${amount}. The guarded deal room is ready.`;
    return [
      offerAlert("BUYER", context.buyerUserId, context, "Offer accepted", body, "ACTION", href),
      offerAlert("SELLER", context.sellerUserId, context, "Offer accepted", body, "ACTION", href),
    ];
  }

  const body = `The ${amount} offer for ${context.itemName} expired without agreement.`;
  return [
    offerAlert("BUYER", context.buyerUserId, context, "Offer expired", body, "INFO", inboxHref),
    offerAlert("SELLER", context.sellerUserId, context, "Offer expired", body, "INFO", inboxHref),
  ];
}

function offerAlert(
  audience: OperationalAlertInput["audience"],
  userId: string | undefined,
  context: OfferNotificationContext,
  title: string,
  body: string,
  severity: OperationalAlertInput["severity"],
  actionHref: string,
): OperationalAlertInput {
  return {
    audience,
    userId,
    entityType: "ListingOffer",
    entityId: context.offerId,
    title,
    body,
    severity,
    actionHref,
  };
}
