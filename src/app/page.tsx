import {
  ArrowDownRight,
  ArrowUpRight,
  BadgeDollarSign,
  Boxes,
  CircleAlert,
  Crosshair,
  Layers3,
  LineChart,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  TrendingUp,
  WalletCards,
} from "lucide-react";
import { ActionRow } from "@/components/dashboard/action-row";
import { FrameworkSection } from "@/components/dashboard/framework-section";
import { InventoryTable } from "@/components/dashboard/inventory-table";
import { MetricCard } from "@/components/dashboard/metric-card";
import { MoverCard } from "@/components/dashboard/mover-card";
import { SectionTitle } from "@/components/dashboard/section-title";
import { SyncPanel } from "@/components/sync-panel";
import { buildDashboard } from "@/lib/analysis";
import { formatCurrency, formatNumber, timeAgo } from "@/lib/format";
import { loadSnapshots } from "@/lib/store";

export const dynamic = "force-dynamic";

export default async function Home() {
  const snapshots = await loadSnapshots();
  const dashboard = buildDashboard(snapshots);
  const latest = dashboard.latest;
  const defaultSteamId = process.env.STEAM_ID64 ?? latest?.steamId ?? "";
  const currency = latest?.currency ?? process.env.PRICE_CURRENCY ?? "INR";
  const topQueue = dashboard.holdings
    .filter((holding) => !["HOLD", "TRADE-UP"].includes(holding.action))
    .slice(0, 6);
  const topMovers = dashboard.holdings
    .filter((holding) => (holding.trend7d ?? holding.trend30d ?? 0) > 0)
    .sort((a, b) => (b.trend7d ?? b.trend30d ?? 0) - (a.trend7d ?? a.trend30d ?? 0))
    .slice(0, 5);

  return (
    <main className="min-h-screen bg-stone-950 text-stone-100">
      <div className="mx-auto flex w-full max-w-7xl flex-col gap-8 px-4 py-6 sm:px-6 lg:px-8">
        <header className="flex flex-col gap-5 border-b border-stone-800 pb-6 lg:flex-row lg:items-center lg:justify-between">
          <div className="space-y-3">
            <div className="flex flex-wrap items-center gap-3">
              <span className="inline-flex size-10 items-center justify-center rounded-md bg-emerald-400 text-stone-950">
                <Crosshair className="size-5" aria-hidden />
              </span>
              <div>
                <p className="text-sm font-medium text-emerald-300">Personal CS2 desk</p>
                <h1 className="text-3xl font-semibold tracking-normal text-stone-50 sm:text-4xl">
                  Skin watch, hold, trim, upgrade
                </h1>
              </div>
            </div>
            <p className="max-w-3xl text-sm leading-6 text-stone-400 sm:text-base">
              Inventory valuation, saved price movement, momentum signals, and trade-up review
              from your own Steam account.
            </p>
          </div>
          {latest ? (
            <SyncPanel defaultSteamId={defaultSteamId} defaultCurrency={currency} compact />
          ) : null}
        </header>

        {!latest ? (
          <EmptyState defaultSteamId={defaultSteamId} currency={currency} />
        ) : (
          <>
            <section className="grid gap-3 sm:grid-cols-2 xl:grid-cols-5">
              <MetricCard
                icon={<WalletCards className="size-5" aria-hidden />}
                label="Inventory value"
                value={formatCurrency(latest.totalValue, latest.currency)}
                detail={`${formatNumber(latest.totalInventoryCount)} Steam assets`}
              />
              <MetricCard
                icon={<BadgeDollarSign className="size-5" aria-hidden />}
                label="Priced holdings"
                value={`${latest.pricedHoldings}/${latest.holdings.length}`}
                detail={`${latest.unpricedHoldings} without quotes`}
              />
              <MetricCard
                icon={<TrendingUp className="size-5" aria-hidden />}
                label="Watch signals"
                value={String(dashboard.actionCounts.WATCH)}
                detail={`${dashboard.actionCounts.TRIM} trim / ${dashboard.actionCounts.UPGRADE} upgrade`}
              />
              <MetricCard
                icon={<Layers3 className="size-5" aria-hidden />}
                label="Trade-up buckets"
                value={String(dashboard.tradeups.length)}
                detail={`${dashboard.actionCounts["TRADE-UP"]} input candidates`}
              />
              <MetricCard
                icon={<RefreshCw className="size-5" aria-hidden />}
                label="Last sync"
                value={timeAgo(latest.fetchedAt)}
                detail={`${dashboard.snapshotCount} snapshot${dashboard.snapshotCount === 1 ? "" : "s"}`}
              />
            </section>

            <div className="rounded-lg border border-emerald-300/25 bg-emerald-300/10 p-4 text-sm leading-6 text-emerald-100">
              WATCH means momentum review, not an automatic purchase instruction. Use it as a
              shortlist signal until fair value, spread, volume, float, and sticker premium are
              modeled.
            </div>

            <section className="grid gap-6 lg:grid-cols-[1.1fr_0.9fr]">
              <div className="space-y-4">
                <SectionTitle icon={<Sparkles className="size-5" aria-hidden />} title="Insights" />
                <div className="grid gap-3">
                  {dashboard.insights.map((insight) => (
                    <div
                      key={insight}
                      className="rounded-lg border border-stone-800 bg-stone-900/45 p-4 text-sm leading-6 text-stone-300"
                    >
                      {insight}
                    </div>
                  ))}
                  {latest.warnings.length > 0 ? (
                    <div className="rounded-lg border border-amber-300/30 bg-amber-300/10 p-4 text-sm leading-6 text-amber-100">
                      <div className="mb-2 flex items-center gap-2 font-medium">
                        <CircleAlert className="size-4" aria-hidden />
                        Data warnings
                      </div>
                      {latest.warnings.slice(0, 3).map((warning) => (
                        <p key={warning}>{warning}</p>
                      ))}
                    </div>
                  ) : null}
                </div>
              </div>

              <div className="space-y-4">
                <SectionTitle icon={<ShieldCheck className="size-5" aria-hidden />} title="Action Queue" />
                <div className="grid gap-3">
                  {topQueue.length > 0 ? (
                    topQueue.map((holding) => (
                      <ActionRow key={holding.marketHashName} holding={holding} currency={currency} />
                    ))
                  ) : (
                    <div className="rounded-lg border border-stone-800 bg-stone-900/45 p-4 text-sm text-stone-400">
                      No non-hold actions yet. More snapshots will sharpen this list.
                    </div>
                  )}
                </div>
              </div>
            </section>

            <section className="space-y-4">
              <SectionTitle icon={<LineChart className="size-5" aria-hidden />} title="Trending Up" />
              {topMovers.length > 0 ? (
                <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-5">
                  {topMovers.map((holding) => (
                    <MoverCard key={holding.marketHashName} holding={holding} currency={currency} />
                  ))}
                </div>
              ) : (
                <div className="rounded-lg border border-stone-800 bg-stone-900/45 p-4 text-sm text-stone-400">
                  Sync daily to build 7-day and 30-day movement. The first snapshot is the baseline.
                </div>
              )}
            </section>

            <section className="space-y-4">
              <SectionTitle icon={<Boxes className="size-5" aria-hidden />} title="Inventory Signals" />
              <InventoryTable holdings={dashboard.holdings.slice(0, 40)} currency={currency} />
            </section>

            <section className="grid gap-6 lg:grid-cols-2">
              <div className="space-y-4">
                <SectionTitle icon={<ArrowUpRight className="size-5" aria-hidden />} title="Upgrade Paths" />
                <div className="grid gap-3">
                  {dashboard.upgrades.length > 0 ? (
                    dashboard.upgrades.map((upgrade) => (
                      <div
                        key={`${upgrade.targetName}-${upgrade.estimatedBudget}`}
                        className="rounded-lg border border-stone-800 bg-stone-900/45 p-4"
                      >
                        <div className="flex items-start justify-between gap-3">
                          <div>
                            <p className="font-medium text-stone-100">{upgrade.targetName}</p>
                            <p className="mt-2 text-sm leading-6 text-stone-400">{upgrade.rationale}</p>
                          </div>
                          <span className="font-mono text-sm text-emerald-300">
                            {formatCurrency(upgrade.estimatedBudget, currency)}
                          </span>
                        </div>
                        <p className="mt-3 text-xs text-stone-500">
                          Funding: {upgrade.sourceNames.slice(0, 3).join(", ")}
                        </p>
                      </div>
                    ))
                  ) : (
                    <div className="rounded-lg border border-stone-800 bg-stone-900/45 p-4 text-sm text-stone-400">
                      Upgrade paths appear once weaker holdings can realistically fund a stronger target.
                    </div>
                  )}
                </div>
              </div>

              <div className="space-y-4">
                <SectionTitle icon={<ArrowDownRight className="size-5" aria-hidden />} title="Trade-Up Review" />
                <div className="grid gap-3">
                  {dashboard.tradeups.length > 0 ? (
                    dashboard.tradeups.slice(0, 5).map((candidate) => (
                      <div key={candidate.key} className="rounded-lg border border-stone-800 bg-stone-900/45 p-4">
                        <div className="flex items-start justify-between gap-3">
                          <div>
                            <p className="font-medium text-stone-100">
                              {candidate.inputRarity} to {candidate.targetRarity}
                            </p>
                            <p className="mt-1 text-sm text-stone-400">
                              {candidate.collection} - {candidate.quality}
                            </p>
                          </div>
                          <span className="rounded-md border border-fuchsia-300/30 bg-fuchsia-300/10 px-2 py-1 text-xs font-medium text-fuchsia-100">
                            {candidate.count} inputs
                          </span>
                        </div>
                        <p className="mt-3 text-sm leading-6 text-stone-400">{candidate.rationale}</p>
                        <div className="mt-3 flex flex-wrap gap-2 text-xs text-stone-500">
                          <span>{formatCurrency(candidate.estimatedInputValue, currency)} inputs</span>
                          <span>{formatCurrency(candidate.averageInputPrice, currency)} avg</span>
                        </div>
                      </div>
                    ))
                  ) : (
                    <div className="rounded-lg border border-stone-800 bg-stone-900/45 p-4 text-sm text-stone-400">
                      No 10-item rarity/collection buckets found in this snapshot.
                    </div>
                  )}
                </div>
              </div>
            </section>

            <FrameworkSection />
          </>
        )}
      </div>
    </main>
  );
}

function EmptyState({ defaultSteamId, currency }: { defaultSteamId: string; currency: string }) {
  return (
    <section className="grid gap-6 lg:grid-cols-[0.9fr_1.1fr]">
      <div className="rounded-lg border border-stone-800 bg-stone-900/45 p-5">
        <h2 className="text-xl font-semibold text-stone-50">Connect your inventory</h2>
        <p className="mt-3 text-sm leading-6 text-stone-400">
          The first sync reads your CS2 inventory, prices marketable items, and saves a local
          baseline snapshot.
        </p>
        <div className="mt-5">
          <SyncPanel defaultSteamId={defaultSteamId} defaultCurrency={currency} />
        </div>
      </div>
      <FrameworkSection compact />
    </section>
  );
}
