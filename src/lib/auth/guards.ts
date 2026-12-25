import { redirect } from "next/navigation";
import { getCurrentSession, requireAdminSession, type SteamSession } from "@/lib/auth/session";
import type { SellerProfile, User } from "@/lib/domain";
import { getRepository } from "@/lib/repositories/repository";
import type { DealContext, OfferContext, SkinSherpaRepository } from "@/lib/repositories/types";

export type DealActorRole = "BUYER" | "SELLER" | "ADMIN";

export type DealActorContext = {
  session: SteamSession;
  user?: User;
  seller?: SellerProfile;
  context: DealContext;
  isBuyer: boolean;
  isSeller: boolean;
  isAdmin: boolean;
};

export type OfferActorContext = {
  session: SteamSession;
  user: User;
  seller?: SellerProfile;
  context: OfferContext;
  isBuyer: boolean;
  isSeller: boolean;
};

export async function requireSession() {
  const session = await getCurrentSession();
  if (!session) redirect("/seller/setup?error=Connect Steam to continue");
  return session;
}

export async function requireSessionUser() {
  const session = await requireSession();
  const repository = getRepository();
  let dashboard = await repository.getUserDashboard(session);

  if (!dashboard.user && session.role === "SELLER") {
    await repository.upsertSteamSellerSession(session);
    dashboard = await repository.getUserDashboard(session);
  }

  if (!dashboard.user) throw new Error("Connected Steam user was not found.");
  return { session, user: dashboard.user, seller: dashboard.seller };
}

export async function requireAdmin() {
  return requireAdminSession();
}

export async function requireDealActor(dealId: string) {
  const session = await requireSession();
  return getDealActorContextForSession(session, dealId);
}

export async function requireOfferActor(offerId: string) {
  const session = await requireSession();
  return getOfferActorContextForSession(session, offerId);
}

export async function getOfferActorContextForSession(
  session: SteamSession,
  offerId: string,
  repository: SkinSherpaRepository = getRepository(),
): Promise<OfferActorContext> {
  const [dashboard, context] = await Promise.all([
    repository.getUserDashboard(session),
    repository.getOfferContext(offerId),
  ]);
  if (!dashboard.user) throw new Error("Connected Steam user was not found.");
  if (!context) throw new Error("Offer not found.");
  const isBuyer = context.offer.buyerId === dashboard.user.id;
  const isSeller = Boolean(dashboard.seller && context.offer.sellerId === dashboard.seller.id);
  if (!isBuyer && !isSeller) throw new Error("You are not part of this offer.");
  return { session, user: dashboard.user, seller: dashboard.seller, context, isBuyer, isSeller };
}

export function requireOfferActorRole(actor: OfferActorContext, ...roles: Array<"BUYER" | "SELLER">) {
  const allowed = (roles.includes("BUYER") && actor.isBuyer) || (roles.includes("SELLER") && actor.isSeller);
  if (!allowed) throw new Error(`This action requires the ${roles.join(" or ").toLowerCase()} role.`);
  return actor;
}

export async function getDealActorContextForSession(
  session: SteamSession,
  dealId: string,
  repository: SkinSherpaRepository = getRepository(),
): Promise<DealActorContext> {
  const [dashboard, context] = await Promise.all([
    repository.getUserDashboard(session),
    repository.getDealContext(dealId),
  ]);

  if (!context) throw new Error("Deal not found.");

  const isAdmin = session.role === "ADMIN";
  const isBuyer = Boolean(dashboard.user && context.deal.buyerId === dashboard.user.id);
  const isSeller = Boolean(dashboard.seller && context.deal.sellerId === dashboard.seller.id);

  if (!isBuyer && !isSeller && !isAdmin) {
    throw new Error("You are not part of this deal.");
  }

  return {
    session,
    user: dashboard.user,
    seller: dashboard.seller,
    context,
    isBuyer,
    isSeller,
    isAdmin,
  };
}

export function requireDealActorRole(actor: DealActorContext, ...roles: DealActorRole[]) {
  const allowed =
    (roles.includes("BUYER") && actor.isBuyer) ||
    (roles.includes("SELLER") && actor.isSeller) ||
    (roles.includes("ADMIN") && actor.isAdmin);

  if (!allowed) throw new Error(`This action requires the ${roles.join(" or ").toLowerCase()} role.`);
  return actor;
}
