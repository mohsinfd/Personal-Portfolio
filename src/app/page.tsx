import Link from "next/link";
import Image from "next/image";
import { ArrowRight, IndianRupee, ShieldCheck, TimerReset } from "lucide-react";
import { createDealAction } from "@/app/actions";
import { ActionButton, Metric, Panel } from "@/components/primitives";
import { RiskRadar } from "@/components/risk-radar";
import { SellerTrustProfile } from "@/components/seller-trust-profile";
import { SherpaVerdictCard } from "@/components/sherpa-verdict-card";
import { SkinCard } from "@/components/skin-card";
import { formatInr } from "@/lib/format";
import { getRepository } from "@/lib/repositories/repository";

export const dynamic = "force-dynamic";

export default async function Home() {
  const repository = getRepository();
  const [listings, demoDeal, check, overview, seller] = await Promise.all([
    repository.getActiveListings(),
    repository.getDemoDeal(),
    repository.getSkinCheckResult({
      marketHashName: "AWP | Asiimov",
      wear: "Battle-Scarred",
      askingPriceInr: 10800,
      source: "Discord",
      stickers: [],
      sellerSteamProfileUrl: "https://steamcommunity.com/profiles/76561199000000002",
      tradeOrInspectLink: "steam://rungame/730/76561202255233023/+csgo_econ_action_preview%20MdemoB",
      buyerGoal: "PLAY",
    }),
    repository.getAdminOverview(),
    repository.getSellerById("seller-rohan"),
  ]);
  const context = await repository.getDealContext(demoDeal.id);

  return (
    <main className="hud-grid min-h-screen">
      <div className="mx-auto grid max-w-7xl gap-6 px-4 py-6">
        <section className="grid gap-4 lg:grid-cols-[1.2fr_0.8fr]">
          <Panel className="overflow-hidden">
            <div className="grid gap-6 md:grid-cols-[1fr_220px]">
              <div>
                <div className="inline-flex items-center gap-2 rounded-md border border-[#3ee6a4]/35 bg-[#102019] px-2 py-1 text-xs font-medium uppercase tracking-[0.18em] text-[#8ff0ca]">
                  <ShieldCheck className="h-3.5 w-3.5" />
                  Non-custodial V1
                </div>
                <h1 className="mt-5 max-w-3xl text-4xl font-semibold text-[#ecfdf5] sm:text-5xl">
                  Check if your CS2 skin deal is fair before you pay.
                </h1>
                <p className="mt-4 max-w-2xl text-base leading-7 text-[#c9d8cf]">
                  INR price checks, seller trust, exact item verification, direct UPI evidence, and Steam Trade Protection monitoring for Indian CS2 traders.
                </p>
                <div className="mt-6 flex flex-wrap gap-3">
                  <Link className="scanline inline-flex min-h-10 items-center gap-2 rounded-md border border-[#3ee6a4]/35 bg-[#193326] px-4 py-2 text-sm font-semibold text-[#d8ffec]" href="/skin-check">
                    Check a deal <ArrowRight className="h-4 w-4" />
                  </Link>
                  <Link className="inline-flex min-h-10 items-center gap-2 rounded-md border border-[#344138] bg-[#151a16] px-4 py-2 text-sm font-semibold text-[#d7e3dc]" href="/listings">
                    Browse verified listings
                  </Link>
                  <Link className="inline-flex min-h-10 items-center gap-2 rounded-md border border-[#344138] bg-[#151a16] px-4 py-2 text-sm font-semibold text-[#d7e3dc]" href="/seller/setup">
                    Connect Steam
                  </Link>
                </div>
              </div>
              <div className="rounded-lg border border-[#243027] bg-[#090d0b] p-3">
                <Image alt="AK-47 Redline skin" className="h-full min-h-52 w-full object-contain" height={220} src="/skins/ak-redline.svg" width={320} />
              </div>
            </div>
          </Panel>
          <Panel tone="warning">
            <div className="flex items-center gap-2 text-[#ffd58d]">
              <TimerReset className="h-5 w-5" />
              <h2 className="text-lg font-semibold">Protection rule</h2>
            </div>
            <p className="mt-3 text-sm leading-6 text-[#f3dfb6]">
              Every direct Steam skin trade remains not final until the protection window expires. This MVP finalizes only after trade accepted time plus 8 days.
            </p>
            <div className="mt-4 grid gap-3">
              <Metric label="Live deal" value={demoDeal.publicCode} detail={demoDeal.status.replaceAll("_", " ")} />
              <Metric label="Active listings" value={overview.activeListings} detail="Repository backed" />
            </div>
          </Panel>
        </section>

        <section className="grid gap-4 xl:grid-cols-[1fr_1fr]">
          <SherpaVerdictCard
            fairHighInr={check.pricing?.fairHighInr}
            fairLowInr={check.pricing?.fairLowInr}
            confidence={check.pricing?.confidence}
            mainRisk={check.mainRisk}
            negotiationTargetInr={check.pricing?.negotiationTargetInr}
            priceObservedAt={check.pricing?.observedAt}
            priceSourceCount={check.pricing?.sourceCount}
            recommendation={check.recommendation}
            safetyScore={check.safetyScore}
            verdict={check.verdict}
          />
          <RiskRadar items={check.radar} />
        </section>

        <section className="grid gap-4 lg:grid-cols-[1fr_360px]">
          <div className="grid gap-4">
            <div className="flex items-center justify-between">
              <h2 className="text-2xl font-semibold text-[#ecfdf5]">Verified listings</h2>
              <Link className="text-sm text-[#9beef5]" href="/listings">View all</Link>
            </div>
            {listings.slice(0, 2).map((listing) => (
              <div key={listing.id} className="grid gap-3">
                <SkinCard listing={listing} />
                <form action={createDealAction}>
                  <input name="listingId" type="hidden" value={listing.id} />
                  <ActionButton>
                    Open deal room for {formatInr(listing.askingPriceInr)}
                  </ActionButton>
                </form>
              </div>
            ))}
          </div>
          <div className="grid content-start gap-4">
            {seller ? <SellerTrustProfile seller={seller} /> : null}
            {context ? (
              <Panel>
                <div className="flex items-center gap-2 text-[#9beef5]">
                  <IndianRupee className="h-5 w-5" />
                  <h2 className="text-lg font-semibold">Direct UPI deal room</h2>
                </div>
                <p className="mt-2 text-sm leading-6 text-[#c9d8cf]">
                  Payment details stay masked until risk is accepted. Every status change writes a timeline event.
                </p>
                <Link className="mt-4 inline-flex text-sm font-semibold text-[#9beef5]" href={`/deal/${context.deal.id}`}>
                  Continue demo flow
                </Link>
              </Panel>
            ) : null}
          </div>
        </section>
      </div>
    </main>
  );
}
