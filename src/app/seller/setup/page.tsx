import Image from "next/image";
import Link from "next/link";
import { AlertTriangle, CheckCircle2, ExternalLink, Gamepad2, RefreshCw, ShieldCheck } from "lucide-react";
import {
  createListingFromSteamInventoryAction,
  declareSellerUpiAction,
  sellerRefreshListingOwnershipAction,
} from "@/app/actions";
import { ActionButton, Badge, Metric, Panel } from "@/components/primitives";
import { getCurrentSession, isDemoSteamSession } from "@/lib/auth/session";
import { formatIst } from "@/lib/format";
import { getRepository } from "@/lib/repositories/repository";
import { getInventoryProviderForSteamId } from "@/lib/steam/mock-inventory-provider";
import { isDemoSteamLoginEnabled } from "@/lib/runtime-config";

export const dynamic = "force-dynamic";

export default async function SellerSetupPage({
  searchParams,
}: {
  searchParams: Promise<{ connected?: string; error?: string; signedOut?: string }>;
}) {
  const params = await searchParams;
  const session = await getCurrentSession();
  const demoLoginEnabled = isDemoSteamLoginEnabled();

  if (!session) {
    return (
      <main className="hud-grid min-h-screen">
        <div className="mx-auto grid max-w-5xl gap-5 px-4 py-6">
          <Panel>
            <div className="flex items-center gap-2 text-[#9beef5]">
              <Gamepad2 className="h-5 w-5" />
              <h1 className="text-3xl font-semibold text-[#ecfdf5]">Seller setup</h1>
            </div>
            <p className="mt-3 max-w-3xl text-sm leading-6 text-[#c9d8cf]">
              Connect Steam through OpenID so SkinSherpa can identify your SteamID64 and fetch your public CS2 inventory. We never ask for Steam password, Steam Guard, API key, QR login, or recovery code.
            </p>
            {params.error ? (
              <div className="mt-4 rounded-lg border border-[#ff6159]/35 bg-[#241110] p-3 text-sm text-[#ffaaa5]">{params.error}</div>
            ) : null}
            {params.signedOut ? (
              <div className="mt-4 rounded-lg border border-[#3ee6a4]/30 bg-[#102019] p-3 text-sm text-[#8ff0ca]">Signed out.</div>
            ) : null}
            <div className="mt-6 flex flex-wrap gap-3">
              <Link className="scanline inline-flex min-h-10 items-center gap-2 rounded-md border border-[#3ee6a4]/35 bg-[#193326] px-4 py-2 text-sm font-semibold text-[#d8ffec]" href="/api/auth/steam/start">
                <Gamepad2 className="h-4 w-4" />
                Connect Steam
              </Link>
              {demoLoginEnabled ? (
                <Link className="inline-flex min-h-10 items-center gap-2 rounded-md border border-[#344138] bg-[#151a16] px-4 py-2 text-sm font-semibold text-[#d7e3dc]" href="/api/auth/steam/demo">
                  Use demo Steam
                </Link>
              ) : null}
            </div>
          </Panel>

          <Panel tone="warning">
            <div className="flex items-start gap-3">
              <AlertTriangle className="mt-1 h-5 w-5 text-[#f4b04f]" />
              <p className="text-sm leading-6 text-[#f3dfb6]">
                Your Steam inventory must be public for verified listing creation. Private inventory means SkinSherpa cannot verify exact item ownership.
              </p>
            </div>
          </Panel>
        </div>
      </main>
    );
  }

  const repository = getRepository();
  await repository.upsertSteamSellerSession(session);
  const seller = await repository.getSellerBySteamId(session.steamId64);
  const sellerListings = seller ? await repository.getListingsForSeller(seller.id) : [];
  const provider = getInventoryProviderForSteamId(session.steamId64);
  const inventory = await provider.refreshInventory(session.steamId64);
  const isDemo = isDemoSteamSession(session);

  return (
    <main className="hud-grid min-h-screen">
      <div className="mx-auto grid max-w-7xl gap-5 px-4 py-6">
        <Panel>
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <div className="flex items-center gap-2 text-[#9beef5]">
                <CheckCircle2 className="h-5 w-5" />
                <h1 className="text-3xl font-semibold text-[#ecfdf5]">{isDemo ? "Demo Steam connected" : "Steam connected"}</h1>
              </div>
              <p className="mt-2 text-sm leading-6 text-[#c9d8cf]">
                {isDemo ? "A seeded demo SteamID64" : "SteamID64"} <span className="font-mono text-[#ecfdf5]">{session.steamId64}</span>{" "}
                {isDemo ? "is active for local testing. This is not your Steam account." : "is linked for listing verification."}
              </p>
              <div className="mt-3 flex flex-wrap gap-2">
                <Badge tone={isDemo ? "warn" : "safe"}>{isDemo ? "Demo Steam Session" : "Steam Connected"}</Badge>
                <Badge tone={inventory.source === "mock" ? "warn" : "info"}>{inventory.source === "mock" ? "Seeded demo inventory" : "Steam public inventory"}</Badge>
                <Badge tone={inventory.status === "OK" ? "safe" : "risk"}>{inventory.status.replaceAll("_", " ")}</Badge>
              </div>
            </div>
            <div className="flex flex-wrap gap-2">
              {isDemo ? (
                <Link className="inline-flex min-h-10 items-center gap-2 rounded-md border border-[#3ee6a4]/35 bg-[#193326] px-4 py-2 text-sm font-semibold text-[#d8ffec]" href="/api/auth/steam/start">
                  Connect real Steam
                </Link>
              ) : null}
              <Link className="inline-flex min-h-10 items-center gap-2 rounded-md border border-[#344138] bg-[#151a16] px-4 py-2 text-sm font-semibold text-[#d7e3dc]" href={session.profileUrl} target="_blank">
                Steam profile <ExternalLink className="h-4 w-4" />
              </Link>
              <form action="/api/auth/logout" method="post">
                <ActionButton tone="secondary">Sign out</ActionButton>
              </form>
            </div>
          </div>
        </Panel>

        {isDemo ? (
          <Panel tone="warning">
            <div className="flex items-start gap-3">
              <AlertTriangle className="mt-1 h-5 w-5 text-[#f4b04f]" />
              <p className="text-sm leading-6 text-[#f3dfb6]">
                You are in demo mode. These inventory items are seeded local test items, so they do not prove ownership of your real Steam inventory. Use Connect real Steam or sign out to start over.
              </p>
            </div>
          </Panel>
        ) : null}

        <section className="grid gap-3 md:grid-cols-4">
          <Metric label="Inventory items" value={inventory.items.length} detail={`${inventory.totalCount ?? inventory.items.length} reported`} />
          <Metric label="Trust tier" value={seller?.trustTier.replaceAll("_", " ") ?? "T0"} />
          <Metric label="Ownership check" value={inventory.status === "OK" ? "Ready" : "Blocked"} detail={formatIst(inventory.refreshedAt)} />
          <Metric label="Listing source" value={isDemo ? "Demo only" : "Steam"} />
        </section>

        {seller ? (
          <Panel tone={seller.upiStatus === "NOT_DECLARED" ? "warning" : "default"}>
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div>
                <div className="flex items-center gap-2">
                  <ShieldCheck className="h-5 w-5 text-[#9beef5]" />
                  <h2 className="text-xl font-semibold text-[#ecfdf5]">Direct UPI payment identity</h2>
                </div>
                <p className="mt-2 max-w-2xl text-sm leading-6 text-[#c9d8cf]">
                  Declare the UPI ID buyers will see after accepting the deal risk disclosure. SkinSherpa stores it encrypted in database mode, but declaration is not bank verification.
                </p>
                {seller.upiStatus !== "NOT_DECLARED" ? (
                  <p className="mt-2 text-sm text-[#8ff0ca]">Current declaration: {seller.upiMasked}</p>
                ) : null}
              </div>
              <Badge tone={seller.upiStatus === "NOT_DECLARED" ? "warn" : "safe"}>
                {seller.upiStatus === "NOT_DECLARED" ? "Not declared" : "Seller declared"}
              </Badge>
            </div>
            <form action={declareSellerUpiAction} className="mt-4 flex flex-wrap items-end gap-2">
              <label className="grid gap-1 text-sm text-[#c9d8cf]">
                UPI ID
                <input
                  autoComplete="off"
                  className="min-h-10 w-72 max-w-full rounded-md border border-[#344138] bg-[#0b0f0d] px-3 text-[#ecfdf5] outline-none focus:border-[#51d8e8]"
                  name="upi"
                  placeholder="seller@bank"
                  required
                  type="text"
                />
              </label>
              <ActionButton>
                <ShieldCheck className="h-4 w-4" />
                {seller.upiStatus === "NOT_DECLARED" ? "Declare UPI" : "Update UPI"}
              </ActionButton>
            </form>
          </Panel>
        ) : null}

        {sellerListings.length > 0 ? (
          <Panel tone={sellerListings.some((listing) => listing.status === "STALE") ? "warning" : "default"}>
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <h2 className="text-xl font-semibold text-[#ecfdf5]">Listing ownership health</h2>
                <p className="mt-1 text-sm text-[#c9d8cf]">Listings expire after 24 hours. Refresh checks the exact Steam asset and tradability.</p>
              </div>
              <Badge tone={sellerListings.some((listing) => listing.status === "STALE") ? "warn" : "safe"}>
                {sellerListings.filter((listing) => listing.status === "STALE").length} stale
              </Badge>
            </div>
            <div className="mt-4 grid gap-2">
              {sellerListings.map((listing) => (
                <div key={listing.id} className="flex flex-wrap items-center justify-between gap-3 rounded-md border border-[#243027] bg-[#0b0f0d] p-3">
                  <div>
                    <div className="font-semibold text-[#ecfdf5]">{listing.item.marketHashName}</div>
                    <div className="mt-1 text-xs text-[#96a79d]">
                      {listing.ownershipVerificationStatus ?? "VERIFIED"} / last success {formatIst(listing.ownershipVerifiedAt)}
                    </div>
                    {listing.ownershipVerificationFailureReason ? <div className="mt-1 text-xs text-[#ffd58d]">{listing.ownershipVerificationFailureReason}</div> : null}
                  </div>
                  {listing.status === "ACTIVE" || listing.status === "STALE" ? (
                    <form action={sellerRefreshListingOwnershipAction}>
                      <input name="listingId" type="hidden" value={listing.id} />
                      <ActionButton tone="secondary">
                        <RefreshCw className="h-4 w-4" />
                        Verify exact asset
                      </ActionButton>
                    </form>
                  ) : <Badge tone="neutral">{listing.status}</Badge>}
                </div>
              ))}
            </div>
          </Panel>
        ) : null}

        <Panel tone={inventory.status === "OK" ? "strong" : "warning"}>
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h2 className="text-xl font-semibold text-[#ecfdf5]">CS2 inventory</h2>
              <p className="mt-1 max-w-3xl text-sm leading-6 text-[#c9d8cf]">
                Select an exact asset from the connected inventory. The listing snapshot stores the asset ID, class/instance IDs, inspect link, image, tradable status, and ownership verification timestamp.
              </p>
              {inventory.message ? <p className="mt-2 text-sm text-[#ffd58d]">{inventory.message}</p> : null}
            </div>
            <Link
              className="inline-flex min-h-10 items-center gap-2 rounded-md border border-[#344138] bg-[#151a16] px-4 py-2 text-sm font-semibold text-[#d7e3dc] transition hover:-translate-y-0.5 hover:border-[#51d8e8]/50"
              href="/seller/setup?refresh=1"
            >
                <RefreshCw className="h-4 w-4" />
                Refresh inventory
            </Link>
          </div>
        </Panel>

        {inventory.status !== "OK" ? (
          <Panel tone="warning">
            <div className="flex items-start gap-3">
              <AlertTriangle className="mt-1 h-5 w-5 text-[#f4b04f]" />
              <p className="text-sm leading-6 text-[#f3dfb6]">
                SkinSherpa cannot create verified listings until this Steam inventory is public and reachable. No manual override is provided here.
              </p>
            </div>
          </Panel>
        ) : (
          <div className="grid gap-4 lg:grid-cols-2">
            {inventory.items.map((item) => (
              <section key={item.assetId} className="rounded-lg border border-[#243027] bg-[#101411] p-4">
                <div className="grid gap-4 sm:grid-cols-[150px_1fr]">
                  <div className="flex min-h-32 items-center justify-center rounded-lg border border-[#243027] bg-[#0a0d0b] p-3">
                    <Image alt={item.marketHashName} className="h-28 w-full object-contain" height={150} src={item.imageUrl} width={220} />
                  </div>
                  <div>
                    <div className="text-xs uppercase tracking-[0.18em] text-[#51d8e8]">{item.category}</div>
                    <h3 className="mt-1 text-lg font-semibold text-[#ecfdf5]">{item.marketHashName}</h3>
                    <p className="mt-1 text-sm text-[#96a79d]">
                      Asset {item.assetId} / {item.wear} / {item.floatValue === undefined ? "Float provider pending" : `Float ${item.floatValue.toFixed(3)}`}
                    </p>
                    <div className="mt-3 flex flex-wrap gap-2">
                      <Badge tone={item.tradable ? "safe" : "warn"}>{item.tradable ? "Tradable" : "Tradability unknown"}</Badge>
                      <Badge tone={item.marketable ? "safe" : "neutral"}>{item.marketable ? "Marketable" : "Market status unknown"}</Badge>
                      <Badge tone="info">Ownership verified on refresh</Badge>
                    </div>
                    <form action={createListingFromSteamInventoryAction} className="mt-4 flex flex-wrap gap-2">
                      <input name="assetId" type="hidden" value={item.assetId} />
                      <input
                        className="min-h-10 w-36 rounded-md border border-[#243027] bg-[#0b0f0d] px-3 text-sm text-[#ecfdf5] outline-none focus:border-[#51d8e8]"
                        defaultValue={seller?.trustTier === "T0_UNVERIFIED" ? 950 : 8500}
                        min={1}
                        name="askingPriceInr"
                        type="number"
                      />
                      <ActionButton>
                        <ShieldCheck className="h-4 w-4" />
                        Create listing
                      </ActionButton>
                    </form>
                  </div>
                </div>
              </section>
            ))}
          </div>
        )}
      </div>
    </main>
  );
}
