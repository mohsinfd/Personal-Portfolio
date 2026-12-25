import Image from "next/image";
import Link from "next/link";
import type { ReactNode } from "react";
import { Bell, ExternalLink, Gamepad2, ListPlus, LogOut, ShieldCheck, WalletCards } from "lucide-react";
import { Badge, Metric, Panel } from "@/components/primitives";
import { OfferInbox } from "@/components/offers/offer-inbox";
import { getCurrentSession, isDemoSteamSession } from "@/lib/auth/session";
import type { DealStatus, Listing, OperationalAlert } from "@/lib/domain";
import { formatInr, formatIst } from "@/lib/format";
import { getRepository } from "@/lib/repositories/repository";
import type { DealContext } from "@/lib/repositories/types";
import type { MarketplaceListing } from "@/lib/services/marketplace";
import { isDemoSteamLoginEnabled } from "@/lib/runtime-config";
import {
  getSellerTransactionLimitPolicy,
  recommendedUpiSingleTransferCeilingInr,
} from "@/lib/trust/transaction-limits";

export const dynamic = "force-dynamic";

const closedDealStatuses: DealStatus[] = ["FINALIZED", "CANCELLED"];

export default async function DashboardPage() {
  const session = await getCurrentSession();
  if (!session) return <SignedOutDashboard />;

  const dashboard = await getRepository().getUserDashboard(session);
  const isAdmin = session.role === "ADMIN";
  const isDemo = isDemoSteamSession(session);
  const liveDeals = dashboard.dealContexts.filter((context) => !closedDealStatuses.includes(context.deal.status));
  const protectionDeals = dashboard.dealContexts.filter((context) => context.deal.status === "RECEIVED_TRADE_PROTECTED");
  const activeListings = dashboard.listings.filter((listing) => listing.status === "ACTIVE");
  const activeOffers = dashboard.offers.filter((context) => ["OPEN", "AWAITING_BUYER", "MANUAL_REVIEW"].includes(context.offer.status));
  const policy = dashboard.seller ? getSellerTransactionLimitPolicy(dashboard.seller) : undefined;

  return (
    <main className="hud-grid min-h-screen">
      <div className="mx-auto grid max-w-7xl gap-5 px-4 py-6">
        <Panel>
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <Badge tone={isAdmin ? "risk" : session.role === "SELLER" ? "safe" : "info"}>{session.role}</Badge>
                {isDemo ? <Badge tone="warn">Demo session</Badge> : <Badge tone="safe">Steam session</Badge>}
              </div>
              <h1 className="mt-3 text-3xl font-semibold text-[#ecfdf5]">Your dashboard</h1>
              <p className="mt-2 text-sm leading-6 text-[#c9d8cf]">
                {session.displayName} / <span className="font-mono text-[#ecfdf5]">{session.steamId64}</span>
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <LinkButton href="/notifications" tone="secondary">
                <Bell className="h-4 w-4" />
                Alerts
              </LinkButton>
              <LinkButton href={session.profileUrl} tone="secondary" target="_blank">
                <ExternalLink className="h-4 w-4" />
                Steam
              </LinkButton>
              <form action="/api/auth/logout" method="post">
                <button className="inline-flex min-h-10 items-center gap-2 rounded-md border border-[#344138] bg-[#151a16] px-4 py-2 text-sm font-semibold text-[#d7e3dc]" type="submit">
                  <LogOut className="h-4 w-4" />
                  Sign out
                </button>
              </form>
            </div>
          </div>
        </Panel>

        {isAdmin ? <AdminShortcut alerts={dashboard.alerts} /> : null}

        <section className="grid gap-3 md:grid-cols-5">
          <Metric label="Open alerts" value={dashboard.alerts.length} detail={dashboard.alerts.length === 0 ? "clear" : "needs review"} />
          <Metric label="Active offers" value={activeOffers.length} detail={`${dashboard.offers.length} negotiation threads`} />
          <Metric label="Live deals" value={liveDeals.length} detail={`${dashboard.dealContexts.length} total rooms`} />
          <Metric label="Protection" value={protectionDeals.length} detail="8-day guard" />
          <Metric
            label={dashboard.seller ? "Active listings" : "Buyer shortlist"}
            value={dashboard.seller ? activeListings.length : dashboard.shortlist.length}
            detail={dashboard.seller ? `${dashboard.listings.length} total listings` : "shortlisted listings"}
          />
        </section>

        <section className="grid gap-4 xl:grid-cols-[1fr_380px]">
          <div className="grid gap-4">
            <DashboardAlerts alerts={dashboard.alerts} />
            <OfferInbox offers={dashboard.offers} user={dashboard.user} />
            <DealList contexts={dashboard.dealContexts} sessionRole={session.role} />
          </div>
          <div className="grid content-start gap-4">
            {dashboard.seller && policy ? (
              <SellerLimitPanel sellerName={dashboard.seller.displayName} policy={policy} />
            ) : isAdmin ? (
              <AdminAccountPanel steamId64={session.steamId64} />
            ) : (
              <BuyerAccountPanel steamId64={session.steamId64} />
            )}
            <BuyerShortlistPanel shortlist={dashboard.shortlist} />
            {dashboard.seller ? <SellerListingsPanel listings={dashboard.listings} /> : null}
          </div>
        </section>
      </div>
    </main>
  );
}

function BuyerShortlistPanel({ shortlist }: { shortlist: MarketplaceListing[] }) {
  return (
    <Panel>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold text-[#ecfdf5]">Buyer shortlist</h2>
          <p className="mt-1 text-sm text-[#c9d8cf]">{shortlist.length === 0 ? "No saved listings." : `${shortlist.length} exact asset${shortlist.length === 1 ? "" : "s"} tracked.`}</p>
        </div>
        <LinkButton href="/listings" tone="secondary">
          <WalletCards className="h-4 w-4" />
          Browse
        </LinkButton>
      </div>
      <div className="mt-4 grid gap-3">
        {shortlist.length === 0 ? (
          <div className="rounded-lg border border-[#243027] bg-[#0b0f0d] p-3 text-sm text-[#96a79d]">Shortlisted price and verification changes appear in alerts.</div>
        ) : (
          shortlist.slice(0, 4).map((item) => (
            <Link className="grid grid-cols-[56px_minmax(0,1fr)] gap-3 rounded-lg border border-[#243027] bg-[#0b0f0d] p-3 transition hover:border-[#51d8e8]/50" href={`/listings/${item.listing.id}`} key={item.listing.id}>
              <div className="flex h-14 w-14 items-center justify-center rounded-md border border-[#243027] bg-[#070908] p-1">
                <Image alt={item.listing.item.marketHashName} className="h-12 w-12 object-contain" height={56} src={item.listing.item.imageUrl} width={56} />
              </div>
              <div className="min-w-0">
                <div className="truncate text-sm font-semibold text-[#ecfdf5]">{item.listing.item.marketHashName}</div>
                <div className="mt-1 font-mono text-sm text-[#d7e3dc]">{formatInr(item.listing.askingPriceInr)}</div>
                <div className="mt-2 flex flex-wrap gap-2">
                  <Badge tone={item.listing.status === "ACTIVE" ? "safe" : "risk"}>{item.listing.status}</Badge>
                  <Badge tone={item.suspiciouslyLow || item.pricePosition === "ABOVE_RANGE" ? "warn" : "info"}>
                    {item.suspiciouslyLow ? "SUSPICIOUSLY LOW" : item.pricePosition.replaceAll("_", " ")}
                  </Badge>
                </div>
              </div>
            </Link>
          ))
        )}
      </div>
    </Panel>
  );
}

function SignedOutDashboard() {
  const demoEnabled = isDemoSteamLoginEnabled();
  return (
    <main className="hud-grid min-h-screen">
      <div className="mx-auto grid max-w-3xl gap-5 px-4 py-6">
        <Panel tone="danger">
          <h1 className="text-2xl font-semibold text-[#ecfdf5]">Steam login required</h1>
          <p className="mt-2 text-sm leading-6 text-[#ffaaa5]">The dashboard is scoped to the signed-in Steam account.</p>
          <div className="mt-4 flex flex-wrap gap-3">
            <LinkButton href="/seller/setup" tone="secondary">
              <Gamepad2 className="h-4 w-4" />
              Connect Steam
            </LinkButton>
            {demoEnabled ? <LinkButton href="/api/auth/steam/demo">Demo seller</LinkButton> : null}
            {demoEnabled ? <LinkButton href="/api/auth/buyer/demo" tone="secondary">Demo buyer</LinkButton> : null}
          </div>
        </Panel>
      </div>
    </main>
  );
}

function AdminShortcut({ alerts }: { alerts: OperationalAlert[] }) {
  return (
    <Panel tone={alerts.some((alert) => alert.severity === "RISK") ? "danger" : alerts.length > 0 ? "warning" : "strong"}>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold text-[#ecfdf5]">Ops console</h2>
          <p className="mt-1 text-sm text-[#c9d8cf]">Open payment proof, dispute, limit, and concierge queues.</p>
        </div>
        <LinkButton href="/admin">
          <ShieldCheck className="h-4 w-4" />
          Open admin
        </LinkButton>
      </div>
    </Panel>
  );
}

function DashboardAlerts({ alerts }: { alerts: OperationalAlert[] }) {
  return (
    <Panel tone={alerts.some((alert) => alert.severity === "RISK") ? "danger" : alerts.length > 0 ? "warning" : "default"}>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold text-[#ecfdf5]">Alerts</h2>
          <p className="mt-1 text-sm text-[#c9d8cf]">{alerts.length === 0 ? "No open account alerts." : `${alerts.length} open account alert${alerts.length === 1 ? "" : "s"}.`}</p>
        </div>
        <LinkButton href="/notifications" tone="secondary">
          <Bell className="h-4 w-4" />
          View all
        </LinkButton>
      </div>
      <div className="mt-4 grid gap-3">
        {alerts.length === 0 ? (
          <div className="rounded-lg border border-[#243027] bg-[#0b0f0d] p-3 text-sm text-[#96a79d]">Clear.</div>
        ) : (
          alerts.slice(0, 3).map((alert) => <AlertPreview key={alert.id} alert={alert} />)
        )}
      </div>
    </Panel>
  );
}

function AlertPreview({ alert }: { alert: OperationalAlert }) {
  return (
    <div className="rounded-lg border border-[#243027] bg-[#0b0f0d] p-3">
      <div className="flex flex-wrap items-center gap-2">
        <span className="font-semibold text-[#ecfdf5]">{alert.title}</span>
        <Badge tone={alert.severity === "RISK" ? "risk" : alert.severity === "ACTION" ? "warn" : "info"}>{alert.severity}</Badge>
      </div>
      <p className="mt-1 text-sm leading-6 text-[#c9d8cf]">{alert.body}</p>
      <div className="mt-2 flex flex-wrap items-center gap-2 text-xs text-[#96a79d]">
        <span>{formatIst(alert.createdAt)}</span>
        {alert.actionHref ? (
          <Link className="text-[#9beef5] hover:text-white" href={alert.actionHref}>
            Open
          </Link>
        ) : null}
      </div>
    </div>
  );
}

function DealList({ contexts, sessionRole }: { contexts: DealContext[]; sessionRole: string }) {
  return (
    <Panel>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold text-[#ecfdf5]">Deal rooms</h2>
          <p className="mt-1 text-sm text-[#c9d8cf]">{contexts.length === 0 ? "No deal rooms for this account." : `${contexts.length} room${contexts.length === 1 ? "" : "s"} linked to this Steam account.`}</p>
        </div>
        <LinkButton href="/listings" tone="secondary">
          <WalletCards className="h-4 w-4" />
          Listings
        </LinkButton>
      </div>
      <div className="mt-4 grid gap-3">
        {contexts.length === 0 ? (
          <div className="rounded-lg border border-[#243027] bg-[#0b0f0d] p-3 text-sm text-[#96a79d]">Open a verified listing to start a deal room.</div>
        ) : (
          contexts.map((context) => <DealCard key={context.deal.id} context={context} sessionRole={sessionRole} />)
        )}
      </div>
    </Panel>
  );
}

function DealCard({ context, sessionRole }: { context: DealContext; sessionRole: string }) {
  const { deal, listing, seller, buyer } = context;
  const counterpart = sessionRole === "SELLER" ? buyer.displayName : seller.displayName;

  return (
    <div className="rounded-lg border border-[#243027] bg-[#0b0f0d] p-3">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-mono text-sm font-semibold text-[#ecfdf5]">{deal.publicCode}</span>
            <Badge tone={deal.status === "DISPUTED" ? "risk" : deal.status === "FINALIZED" ? "safe" : "info"}>{deal.status.replaceAll("_", " ")}</Badge>
          </div>
          <h3 className="mt-2 break-words text-base font-semibold text-[#ecfdf5]">{listing.item.marketHashName}</h3>
          <p className="mt-1 text-sm text-[#96a79d]">
            {sessionRole === "SELLER" ? "Buyer" : "Seller"}: {counterpart}
          </p>
        </div>
        <div className="text-left sm:text-right">
          <div className="font-mono text-lg font-semibold text-[#ecfdf5]">{formatInr(deal.agreedPriceInr)}</div>
          <Link className="mt-2 inline-flex min-h-9 items-center rounded-md border border-[#344138] bg-[#151a16] px-3 py-1.5 text-sm font-semibold text-[#d7e3dc]" href={`/deal/${deal.id}`}>
            Open
          </Link>
        </div>
      </div>
    </div>
  );
}

function SellerLimitPanel({
  sellerName,
  policy,
}: {
  sellerName: string;
  policy: ReturnType<typeof getSellerTransactionLimitPolicy>;
}) {
  return (
    <Panel tone={policy.hasManualOverride ? "warning" : "strong"}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-lg font-semibold text-[#ecfdf5]">{sellerName}</h2>
          <p className="mt-1 text-sm text-[#c9d8cf]">{policy.tier.label} limits</p>
        </div>
        <Badge tone={policy.hasManualOverride ? "warn" : "info"}>{policy.tier.code}</Badge>
      </div>
      <div className="mt-4 grid gap-3">
        <Metric label="Single deal cap" value={formatInr(policy.maxSingleDirectP2PInr)} detail={`UPI reference cap ${formatInr(recommendedUpiSingleTransferCeilingInr)}`} />
        <Metric label="Active exposure" value={formatInr(policy.maxActiveExposureInr)} detail={`${policy.maxOpenDeals} open deal rooms`} />
      </div>
      {policy.reviewNote ? <p className="mt-3 text-sm leading-6 text-[#f3dfb6]">{policy.reviewNote}</p> : null}
    </Panel>
  );
}

function SellerListingsPanel({ listings }: { listings: Listing[] }) {
  return (
    <Panel>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold text-[#ecfdf5]">Seller listings</h2>
          <p className="mt-1 text-sm text-[#c9d8cf]">{listings.length === 0 ? "No verified listings yet." : `${listings.length} inventory-backed listing${listings.length === 1 ? "" : "s"}.`}</p>
        </div>
        <LinkButton href="/seller/setup" tone="secondary">
          <ListPlus className="h-4 w-4" />
          Add
        </LinkButton>
      </div>
      <div className="mt-4 grid gap-3">
        {listings.length === 0 ? (
          <div className="rounded-lg border border-[#243027] bg-[#0b0f0d] p-3 text-sm text-[#96a79d]">Connect Steam inventory to create the first listing.</div>
        ) : (
          listings.slice(0, 4).map((listing) => <SellerListingCard key={listing.id} listing={listing} />)
        )}
      </div>
    </Panel>
  );
}

function SellerListingCard({ listing }: { listing: Listing }) {
  return (
    <Link className="grid gap-3 rounded-lg border border-[#243027] bg-[#0b0f0d] p-3 transition hover:border-[#51d8e8]/50 sm:grid-cols-[88px_1fr]" href={`/listings/${listing.id}`}>
      <div className="flex h-20 w-20 items-center justify-center rounded-md border border-[#243027] bg-[#070908] p-2">
        <Image alt={listing.item.marketHashName} className="h-16 w-16 object-contain" height={80} src={listing.item.imageUrl} width={80} />
      </div>
      <div className="min-w-0">
        <div className="break-words text-sm font-semibold text-[#ecfdf5]">{listing.item.marketHashName}</div>
        <div className="mt-1 font-mono text-sm text-[#ecfdf5]">{formatInr(listing.askingPriceInr)}</div>
        <div className="mt-2 flex flex-wrap gap-2">
          <Badge tone={listing.status === "ACTIVE" ? "safe" : listing.status === "FROZEN" ? "risk" : "neutral"}>{listing.status}</Badge>
          <Badge tone="info">{listing.liquidityGrade}</Badge>
        </div>
      </div>
    </Link>
  );
}

function BuyerAccountPanel({ steamId64 }: { steamId64: string }) {
  return (
    <Panel>
      <h2 className="text-lg font-semibold text-[#ecfdf5]">Buyer account</h2>
      <p className="mt-2 break-all font-mono text-sm text-[#c9d8cf]">{steamId64}</p>
      <div className="mt-4 flex flex-wrap gap-2">
        <LinkButton href="/listings">
          <WalletCards className="h-4 w-4" />
          Browse listings
        </LinkButton>
        <LinkButton href="/seller/setup" tone="secondary">
          <Gamepad2 className="h-4 w-4" />
          Seller setup
        </LinkButton>
      </div>
    </Panel>
  );
}

function AdminAccountPanel({ steamId64 }: { steamId64: string }) {
  return (
    <Panel tone="strong">
      <h2 className="text-lg font-semibold text-[#ecfdf5]">Admin account</h2>
      <p className="mt-2 break-all font-mono text-sm text-[#c9d8cf]">{steamId64}</p>
      <div className="mt-4 flex flex-wrap gap-2">
        <LinkButton href="/admin">
          <ShieldCheck className="h-4 w-4" />
          Admin console
        </LinkButton>
        <LinkButton href="/notifications" tone="secondary">
          <Bell className="h-4 w-4" />
          Alerts
        </LinkButton>
      </div>
    </Panel>
  );
}

function LinkButton({
  children,
  href,
  target,
  tone = "primary",
}: {
  children: ReactNode;
  href: string;
  target?: string;
  tone?: "primary" | "secondary";
}) {
  return (
    <Link
      className={
        tone === "primary"
          ? "inline-flex min-h-10 items-center gap-2 rounded-md border border-[#3ee6a4]/35 bg-[#193326] px-4 py-2 text-sm font-semibold text-[#d8ffec] transition hover:-translate-y-0.5 hover:border-[#3ee6a4]"
          : "inline-flex min-h-10 items-center gap-2 rounded-md border border-[#344138] bg-[#151a16] px-4 py-2 text-sm font-semibold text-[#d7e3dc] transition hover:-translate-y-0.5 hover:border-[#51d8e8]/50"
      }
      href={href}
      rel={target === "_blank" ? "noreferrer" : undefined}
      target={target}
    >
      {children}
    </Link>
  );
}
