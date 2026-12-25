import Link from "next/link";
import type { ReactNode } from "react";
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  ExternalLink,
  Search,
  ShieldCheck,
  DatabaseZap,
} from "lucide-react";
import { requestPriceCoverageAction } from "@/app/actions";
import { RiskRadar } from "@/components/risk-radar";
import { SherpaVerdictCard } from "@/components/sherpa-verdict-card";
import { SkinCard } from "@/components/skin-card";
import { Badge, Panel } from "@/components/primitives";
import { getRepository } from "@/lib/repositories/repository";

type SkinCheckSearchParams = Promise<{
  marketHashName?: string;
  wear?: string;
  floatValue?: string;
  pattern?: string;
  stickers?: string;
  askingPriceInr?: string;
  source?: string;
  sellerSteamProfileUrl?: string;
  tradeOrInspectLink?: string;
  buyerGoal?: string;
}>;

const defaultValues = {
  marketHashName: "AWP | Asiimov",
  wear: "Battle-Scarred",
  floatValue: "",
  pattern: "",
  stickers: "",
  askingPriceInr: "10800",
  source: "Discord",
  sellerSteamProfileUrl: "https://steamcommunity.com/profiles/76561199000000002",
  tradeOrInspectLink: "steam://rungame/730/76561202255233023/+csgo_econ_action_preview%20MdemoB",
  buyerGoal: "PLAY",
};

export default async function SkinCheckPage({ searchParams }: { searchParams: SkinCheckSearchParams }) {
  const rawParams = await searchParams;
  const params = { ...defaultValues, ...withoutUndefined(rawParams) };
  const buyerGoal = normalizeBuyerGoal(params.buyerGoal);
  const repository = getRepository();
  const result = await repository.getSkinCheckResult({
    marketHashName: params.marketHashName,
    wear: params.wear,
    floatValue: optionalNumber(params.floatValue),
    pattern: params.pattern || undefined,
    stickers: params.stickers.split(",").map((sticker) => sticker.trim()).filter(Boolean),
    askingPriceInr: positiveNumber(params.askingPriceInr, 10800),
    source: params.source,
    sellerSteamProfileUrl: params.sellerSteamProfileUrl || undefined,
    tradeOrInspectLink: params.tradeOrInspectLink || undefined,
    buyerGoal,
  });
  const coverageRequest = result.pricing ? undefined : await repository.getPriceCoverageRequest(result.checkedMarketHashName);
  const returnTo = `/skin-check?${new URLSearchParams(params).toString()}`;

  return (
    <main className="hud-grid min-h-screen">
      <div className="mx-auto grid max-w-7xl gap-5 px-4 py-6">
        <Panel>
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="flex items-center gap-2 text-[#9beef5]">
              <Search className="h-5 w-5" />
              <h1 className="text-2xl font-semibold text-[#ecfdf5]">Skin Check</h1>
            </div>
            <Badge tone={result.exactListingMatch ? "safe" : "warn"}>
              {result.exactListingMatch ? "Exact verified listing" : "Independent deal check"}
            </Badge>
          </div>

          <form className="mt-5 grid gap-4">
            <div className="grid gap-3 lg:grid-cols-[1.5fr_1fr_0.8fr_0.9fr]">
              <Field label="Skin name">
                <input className={inputClass} defaultValue={params.marketHashName} name="marketHashName" required />
              </Field>
              <Field label="Wear">
                <select className={inputClass} defaultValue={params.wear} name="wear">
                  <option>Factory New</option>
                  <option>Minimal Wear</option>
                  <option>Field-Tested</option>
                  <option>Well-Worn</option>
                  <option>Battle-Scarred</option>
                  <option>Not Applicable</option>
                </select>
              </Field>
              <Field label="Float">
                <input className={inputClass} defaultValue={params.floatValue} max="1" min="0" name="floatValue" placeholder="Optional" step="0.000001" type="number" />
              </Field>
              <Field label="Asking price (INR)">
                <input className={inputClass} defaultValue={params.askingPriceInr} min="1" name="askingPriceInr" required type="number" />
              </Field>
            </div>

            <div className="grid gap-3 lg:grid-cols-[1fr_1.3fr_0.8fr]">
              <Field label="Pattern / phase">
                <input className={inputClass} defaultValue={params.pattern} name="pattern" placeholder="Optional" />
              </Field>
              <Field label="Stickers">
                <input className={inputClass} defaultValue={params.stickers} name="stickers" placeholder="Comma separated" />
              </Field>
              <Field label="Deal source">
                <select className={inputClass} defaultValue={params.source} name="source">
                  <option>Discord</option>
                  <option>WhatsApp</option>
                  <option>Steam</option>
                  <option>Instagram</option>
                  <option>Friend</option>
                </select>
              </Field>
            </div>

            <div className="grid gap-3 lg:grid-cols-2">
              <Field label="Seller Steam profile">
                <input className={inputClass} defaultValue={params.sellerSteamProfileUrl} name="sellerSteamProfileUrl" placeholder="https://steamcommunity.com/profiles/..." type="url" />
              </Field>
              <Field label="Trade offer or inspect link">
                <input className={inputClass} defaultValue={params.tradeOrInspectLink} name="tradeOrInspectLink" placeholder="Steam trade or inspect link" />
              </Field>
            </div>

            <fieldset>
              <legend className="text-xs uppercase tracking-[0.14em] text-[#96a79d]">Buyer goal</legend>
              <div className="mt-2 inline-grid w-full grid-cols-3 rounded-md border border-[#243027] bg-[#0b0f0d] p-1 sm:w-auto">
                {(["PLAY", "COLLECT", "RESELL"] as const).map((goal) => (
                  <label key={goal} className="cursor-pointer px-4 py-2 text-center text-sm text-[#c9d8cf] has-[:checked]:bg-[#193326] has-[:checked]:font-semibold has-[:checked]:text-[#d8ffec]">
                    <input className="sr-only" defaultChecked={buyerGoal === goal} name="buyerGoal" type="radio" value={goal} />
                    {goal === "PLAY" ? "Play" : goal === "COLLECT" ? "Collect" : "Resell"}
                  </label>
                ))}
              </div>
            </fieldset>

            <div className="flex justify-end">
              <button className="scanline inline-flex min-h-10 items-center gap-2 rounded-md border border-[#3ee6a4]/35 bg-[#193326] px-5 text-sm font-semibold text-[#d8ffec]" type="submit">
                <Search className="h-4 w-4" />
                Run Skin Check
              </button>
            </div>
          </form>
        </Panel>

        <div className="grid gap-4 xl:grid-cols-[0.8fr_1.2fr]">
          <Panel tone={result.exactListingMatch ? "strong" : "warning"}>
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <div className="text-xs uppercase tracking-[0.14em] text-[#96a79d]">Checked item</div>
                <h2 className="mt-2 text-xl font-semibold text-[#ecfdf5]">{result.checkedMarketHashName}</h2>
                <p className="mt-2 text-sm text-[#c9d8cf]">Source: {result.source} / Goal: {buyerGoal.toLowerCase()}</p>
              </div>
              <Badge tone={result.exactListingMatch ? "safe" : "warn"}>{result.exactListingMatch ? "OWNERSHIP MATCH" : "UNVERIFIED ASSET"}</Badge>
            </div>
            <div className="mt-5 grid gap-2 text-sm text-[#c9d8cf]">
              <EvidenceRow label="Seller profile" value={params.sellerSteamProfileUrl || "Not supplied"} />
              <EvidenceRow label="Float" value={params.floatValue || "Not supplied"} />
              <EvidenceRow label="Pattern" value={params.pattern || "Not supplied"} />
              <EvidenceRow label="Stickers" value={params.stickers || "Not supplied"} />
            </div>
            {!result.pricing ? (
              <div className="mt-5 flex flex-wrap items-center gap-3">
                <form action={requestPriceCoverageAction}>
                  <input name="marketHashName" type="hidden" value={result.checkedMarketHashName} />
                  <input name="returnTo" type="hidden" value={returnTo} />
                  <button className="inline-flex min-h-10 items-center gap-2 rounded-md border border-[#3ee6a4]/35 bg-[#193326] px-4 py-2 text-sm font-semibold text-[#d8ffec] disabled:cursor-not-allowed disabled:opacity-60" disabled={coverageRequest?.status === "PENDING"} type="submit">
                    <DatabaseZap className="h-4 w-4" />
                    {coverageRequest?.status === "PENDING" ? "Price coverage requested" : coverageRequest ? "Renew price request" : "Request price coverage"}
                  </button>
                </form>
                {coverageRequest ? (
                  <Badge tone={coverageRequest.status === "COVERED" ? "safe" : coverageRequest.status === "FAILED" ? "risk" : "info"}>
                    {coverageRequest.status}
                  </Badge>
                ) : null}
              </div>
            ) : (
              <Link className="mt-5 inline-flex min-h-10 items-center gap-2 rounded-md border border-[#3ee6a4]/35 bg-[#193326] px-4 py-2 text-sm font-semibold text-[#d8ffec]" href={result.nextStep.href}>
                {result.nextStep.kind === "OPEN_VERIFIED_LISTING" ? <ShieldCheck className="h-4 w-4" /> : <ArrowRight className="h-4 w-4" />}
                {result.nextStep.label}
              </Link>
            )}
          </Panel>

          <SherpaVerdictCard
            confidence={result.pricing?.confidence}
            fairHighInr={result.pricing?.fairHighInr}
            fairLowInr={result.pricing?.fairLowInr}
            mainRisk={result.mainRisk}
            negotiationTargetInr={result.pricing?.negotiationTargetInr}
            priceObservedAt={result.pricing?.observedAt}
            priceSourceCount={result.pricing?.sourceCount}
            recommendation={result.recommendation}
            safetyScore={result.safetyScore}
            verdict={result.verdict}
          />
        </div>

        <RiskRadar items={result.radar} />

        <div className="grid gap-4 lg:grid-cols-2">
          <Panel tone={result.warnings.some((warning) => warning.includes("Do not")) ? "danger" : "warning"}>
            <div className="flex items-center gap-2">
              <AlertTriangle className="h-5 w-5 text-[#f4b04f]" />
              <h2 className="text-lg font-semibold text-[#ecfdf5]">Deal warnings</h2>
            </div>
            <div className="mt-4 grid gap-2">
              {result.warnings.length > 0 ? result.warnings.map((warning) => (
                <div key={warning} className="rounded-md border border-[#3b321f] bg-[#120f0a] p-3 text-sm leading-6 text-[#f3dfb6]">{warning}</div>
              )) : <div className="text-sm text-[#8ff0ca]">No additional warnings from the supplied evidence.</div>}
            </div>
          </Panel>

          <Panel>
            <div className="flex items-center gap-2">
              <CheckCircle2 className="h-5 w-5 text-[#3ee6a4]" />
              <h2 className="text-lg font-semibold text-[#ecfdf5]">Before payment</h2>
            </div>
            <ol className="mt-4 grid gap-2">
              {result.checklist.map((item, index) => (
                <li key={item} className="grid grid-cols-[28px_1fr] gap-2 rounded-md border border-[#243027] bg-[#0b0f0d] p-3 text-sm leading-6 text-[#c9d8cf]">
                  <span className="font-mono text-[#51d8e8]">{index + 1}</span>
                  <span>{item}</span>
                </li>
              ))}
            </ol>
          </Panel>
        </div>

        {result.matchedListing ? (
          <section>
            <div className="mb-3 flex items-center justify-between gap-3">
              <h2 className="text-lg font-semibold text-[#ecfdf5]">Matched verified listing</h2>
              <Link className="inline-flex items-center gap-1 text-sm text-[#9beef5] hover:text-white" href={`/listings/${result.matchedListing.id}`}>
                Open listing <ExternalLink className="h-4 w-4" />
              </Link>
            </div>
            <SkinCard listing={result.matchedListing} />
          </section>
        ) : null}
      </div>
    </main>
  );
}

function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <label className="grid gap-1">
      <span className="text-xs uppercase tracking-[0.14em] text-[#96a79d]">{label}</span>
      {children}
    </label>
  );
}

function EvidenceRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="grid min-w-0 gap-1 border-b border-[#243027] pb-2 sm:grid-cols-[120px_1fr]">
      <span className="text-[#96a79d]">{label}</span>
      <span className="min-w-0 break-all font-mono text-[#ecfdf5]">{value}</span>
    </div>
  );
}

function optionalNumber(value: string) {
  if (!value.trim()) return undefined;
  const parsed = Number(value);
  return Number.isFinite(parsed) && parsed >= 0 && parsed <= 1 ? parsed : undefined;
}

function positiveNumber(value: string, fallback: number) {
  const parsed = Number(value);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : fallback;
}

function normalizeBuyerGoal(value: string): "PLAY" | "COLLECT" | "RESELL" {
  if (value === "COLLECT" || value === "RESELL") return value;
  return "PLAY";
}

function withoutUndefined<T extends Record<string, string | undefined>>(value: T) {
  return Object.fromEntries(Object.entries(value).filter((entry): entry is [string, string] => entry[1] !== undefined));
}

const inputClass = "min-h-10 min-w-0 rounded-md border border-[#243027] bg-[#0b0f0d] px-3 text-sm text-[#ecfdf5] outline-none focus:border-[#51d8e8]";
