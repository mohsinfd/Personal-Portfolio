import Image from "next/image";
import Link from "next/link";
import { Bookmark, BookmarkCheck, ExternalLink, GitCompareArrows, Search, ShieldCheck, SlidersHorizontal, X } from "lucide-react";
import { createDealAction, setListingShortlistedAction } from "@/app/actions";
import { ActionButton, Badge, Panel } from "@/components/primitives";
import { getCurrentSession } from "@/lib/auth/session";
import { formatInr } from "@/lib/format";
import { getRepository } from "@/lib/repositories/repository";
import type {
  MarketplaceListing,
  MarketplacePricePosition,
  MarketplaceQuery,
  MarketplaceSort,
} from "@/lib/services/marketplace";

export const dynamic = "force-dynamic";

type ListingsSearchParams = Record<string, string | string[] | undefined>;

export default async function ListingsPage({ searchParams }: { searchParams: Promise<ListingsSearchParams> }) {
  const rawParams = await searchParams;
  const session = await getCurrentSession();
  const query = parseMarketplaceQuery(rawParams);
  const repository = getRepository();
  const compareIds = parseCompareIds(rawParams.compare);
  const [marketplace, comparisonPool, viewerSeller] = await Promise.all([
    repository.getMarketplace(query, session ?? undefined),
    compareIds.length > 0 ? repository.getMarketplace({}, session ?? undefined) : Promise.resolve(undefined),
    session ? repository.getSellerBySteamId(session.steamId64) : Promise.resolve(undefined),
  ]);
  const comparison = compareIds.flatMap((id) => {
    const item = comparisonPool?.items.find((candidate) => candidate.listing.id === id);
    return item ? [item] : [];
  });
  const returnTo = marketplaceHref(rawParams);

  return (
    <main className="hud-grid min-h-screen">
      <div className="mx-auto grid max-w-7xl gap-5 px-4 py-6">
        <header className="flex flex-wrap items-end justify-between gap-4 border-b border-[#243027] pb-5">
          <div>
            <div className="flex items-center gap-2 text-xs font-semibold uppercase text-[#51d8e8]">
              <ShieldCheck className="h-4 w-4" /> Verified marketplace
            </div>
            <h1 className="mt-2 text-3xl font-semibold text-[#ecfdf5]">Buyer workspace</h1>
          </div>
          <div className="flex items-center gap-2">
            <Badge tone="safe">{marketplace.total} exact assets</Badge>
            {session ? <Badge tone="info">Steam connected</Badge> : <Badge tone="neutral">Public view</Badge>}
          </div>
        </header>

        <MarketplaceFilters compare={compareIds.join(",")} query={query} facets={marketplace.facets} />
        <ComparisonRail comparison={comparison} rawParams={rawParams} />
        {comparison.length >= 2 ? <MarketplaceComparison items={comparison} /> : null}

        {marketplace.items.length === 0 ? (
          <MarketplaceEmptyState hasFilters={hasMarketplaceFilters(query)} />
        ) : (
          <section aria-label="Verified listings" className="grid gap-3">
            {marketplace.items.map((item) => (
              <MarketplaceRow
                comparison={comparison}
                item={item}
                key={item.listing.id}
                rawParams={rawParams}
                returnTo={returnTo}
                signedIn={Boolean(session)}
                viewerSellerId={viewerSeller?.id}
              />
            ))}
          </section>
        )}
      </div>
    </main>
  );
}

function MarketplaceFilters({
  query,
  facets,
  compare,
}: {
  query: MarketplaceQuery;
  facets: Awaited<ReturnType<ReturnType<typeof getRepository>["getMarketplace"]>>["facets"];
  compare: string;
}) {
  return (
    <Panel>
      <form className="grid gap-3 xl:grid-cols-[minmax(210px,1.5fr)_repeat(7,minmax(108px,1fr))_auto]" method="get">
        {compare ? <input name="compare" type="hidden" value={compare} /> : null}
        <label className="grid gap-1 text-xs text-[#96a79d]">
          Search
          <span className="relative">
            <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-[#607066]" />
            <input className={inputClassName("pl-9")} defaultValue={query.search} name="q" placeholder="Skin, sticker, seller" />
          </span>
        </label>
        <FilterSelect label="Category" name="category" options={facets.categories} value={query.category} />
        <FilterSelect label="Wear" name="wear" options={facets.wears} value={query.wear} />
        <FilterSelect label="Liquidity" name="liquidity" options={facets.liquidityGrades} value={query.liquidity} />
        <FilterSelect label="Confidence" name="confidence" options={facets.confidenceLevels} value={query.confidence} />
        <FilterSelect label="Price signal" name="price" options={["BELOW_RANGE", "IN_RANGE", "ABOVE_RANGE", "UNPRICED"]} value={query.pricePosition} />
        <label className="grid gap-1 text-xs text-[#96a79d]">
          Max INR
          <input className={inputClassName()} defaultValue={query.maxPriceInr} min="1" name="max" placeholder="No limit" type="number" />
        </label>
        <label className="grid min-w-[136px] gap-1 text-xs text-[#96a79d]">
          Sort
          <select className={inputClassName()} defaultValue={query.sort ?? "RECOMMENDED"} name="sort">
            <option value="RECOMMENDED">Best match</option>
            <option value="PRICE_ASC">Price: low first</option>
            <option value="PRICE_DESC">Price: high first</option>
            <option value="TRUST_DESC">Seller trust</option>
            <option value="NEWEST">Newest</option>
          </select>
        </label>
        <button className="inline-flex min-h-10 items-center justify-center gap-2 self-end rounded-md border border-[#3ee6a4]/35 bg-[#193326] px-4 py-2 text-sm font-semibold text-[#d8ffec]" type="submit">
          <SlidersHorizontal className="h-4 w-4" /> Apply
        </button>
      </form>
    </Panel>
  );
}

function FilterSelect({ label, name, options, value }: { label: string; name: string; options: readonly string[]; value?: string }) {
  return (
    <label className="grid gap-1 text-xs text-[#96a79d]">
      {label}
      <select className={inputClassName()} defaultValue={value ?? ""} name={name}>
        <option value="">All</option>
        {options.map((option) => <option key={option} value={option}>{formatOption(option)}</option>)}
      </select>
    </label>
  );
}

function ComparisonRail({ comparison, rawParams }: { comparison: MarketplaceListing[]; rawParams: ListingsSearchParams }) {
  if (comparison.length === 0) return null;
  return (
    <section className="flex flex-wrap items-center justify-between gap-3 border-y border-[#243027] py-3" aria-label="Comparison selection">
      <div className="flex min-w-0 flex-wrap items-center gap-2">
        <GitCompareArrows className="h-4 w-4 text-[#51d8e8]" />
        {comparison.map((item) => (
          <span className="max-w-64 truncate rounded-md border border-[#344138] bg-[#151a16] px-3 py-1.5 text-xs text-[#d7e3dc]" key={item.listing.id}>
            {item.listing.item.marketHashName}
          </span>
        ))}
        <span className="text-xs text-[#96a79d]">{comparison.length}/3</span>
      </div>
      <Link className="inline-flex min-h-9 items-center gap-2 text-sm text-[#9beef5]" href={marketplaceHref(rawParams, { compare: null })}>
        <X className="h-4 w-4" /> Clear
      </Link>
    </section>
  );
}

function MarketplaceRow({
  item,
  comparison,
  rawParams,
  returnTo,
  signedIn,
  viewerSellerId,
}: {
  item: MarketplaceListing;
  comparison: MarketplaceListing[];
  rawParams: ListingsSearchParams;
  returnTo: string;
  signedIn: boolean;
  viewerSellerId?: string;
}) {
  const selected = comparison.some((candidate) => candidate.listing.id === item.listing.id);
  const compareIds = selected
    ? comparison.filter((candidate) => candidate.listing.id !== item.listing.id).map((candidate) => candidate.listing.id)
    : [...comparison.map((candidate) => candidate.listing.id), item.listing.id].slice(0, 3);
  const compareBlocked = !selected && comparison.length >= 3;
  const listing = item.listing;
  const isOwnListing = viewerSellerId === item.seller.id;

  return (
    <article className="grid gap-4 rounded-lg border border-[#243027] bg-[#101411] p-4 md:grid-cols-[116px_minmax(0,1fr)_190px]">
      <Link className="flex h-28 items-center justify-center rounded-md border border-[#243027] bg-[#070908] p-2" href={`/listings/${listing.id}`}>
        <Image alt={listing.item.marketHashName} className="h-24 w-full object-contain" height={112} src={listing.item.imageUrl} width={160} />
      </Link>
      <div className="min-w-0">
        <div className="flex flex-wrap items-center gap-2">
          <Badge tone={item.suspiciouslyLow || item.pricePosition === "ABOVE_RANGE" ? "warn" : item.pricePosition === "UNPRICED" ? "neutral" : "safe"}>
            {item.suspiciouslyLow ? "Suspiciously low" : formatOption(item.pricePosition)}
          </Badge>
          <Badge tone="info">Liquidity {listing.liquidityGrade}</Badge>
          <Badge tone={listing.confidence === "HIGH" ? "safe" : listing.confidence === "UNKNOWN" ? "neutral" : "warn"}>{listing.confidence} confidence</Badge>
          {item.requiresManualReview ? <Badge tone="warn">Manual review</Badge> : null}
        </div>
        <Link className="mt-2 block break-words text-lg font-semibold text-[#ecfdf5] hover:text-white" href={`/listings/${listing.id}`}>{listing.item.marketHashName}</Link>
        <p className="mt-1 text-sm text-[#96a79d]">
          {listing.item.wear}{listing.item.floatValue === undefined ? "" : ` / Float ${listing.item.floatValue.toFixed(4)}`} / Verified {formatVerificationAge(item.verificationAgeMinutes)}
        </p>
        <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-2 text-sm text-[#c9d8cf]">
          <Link className="text-[#9beef5]" href={`/seller/${item.seller.id}`}>{item.seller.displayName} / Trust {item.seller.trustScore}</Link>
          <span>Fair {formatInr(listing.fairLowInr)}-{formatInr(listing.fairHighInr)}</span>
          {item.askVsFairPercent === undefined ? null : <span>{formatSignedPercent(item.askVsFairPercent)} vs fair midpoint</span>}
          <a className="inline-flex items-center gap-1 text-[#9beef5]" href={listing.item.inspectLink}><ExternalLink className="h-3.5 w-3.5" /> Inspect</a>
        </div>
      </div>
      <div className="flex flex-col justify-between gap-3 border-t border-[#243027] pt-3 md:border-l md:border-t-0 md:pl-4 md:pt-0">
        <div>
          <div className="font-mono text-xl font-semibold text-[#ecfdf5]">{formatInr(listing.askingPriceInr)}</div>
          <div className="text-xs text-[#96a79d]">Exact listing ask</div>
        </div>
        <div className="grid grid-cols-2 gap-2">
          {isOwnListing ? (
            <button aria-label="Your listing cannot be shortlisted" className={iconButtonClassName("cursor-not-allowed opacity-40")} disabled title="Your listing cannot be shortlisted" type="button"><Bookmark className="h-4 w-4" /></button>
          ) : signedIn ? (
            <form action={setListingShortlistedAction}>
              <input name="listingId" type="hidden" value={listing.id} />
              <input name="shortlisted" type="hidden" value={String(!item.shortlisted)} />
              <input name="returnTo" type="hidden" value={returnTo} />
              <button aria-label={item.shortlisted ? "Remove from shortlist" : "Add to shortlist"} className={iconButtonClassName()} title={item.shortlisted ? "Remove from shortlist" : "Add to shortlist"} type="submit">
                {item.shortlisted ? <BookmarkCheck className="h-4 w-4" /> : <Bookmark className="h-4 w-4" />}
              </button>
            </form>
          ) : (
            <Link aria-label="Connect Steam to shortlist" className={iconButtonClassName()} href="/seller/setup" title="Connect Steam to shortlist"><Bookmark className="h-4 w-4" /></Link>
          )}
          {compareBlocked ? (
            <button aria-label="Comparison is full" className={iconButtonClassName("cursor-not-allowed opacity-40")} disabled title="Comparison is full" type="button"><GitCompareArrows className="h-4 w-4" /></button>
          ) : (
            <Link aria-label={selected ? "Remove from comparison" : "Add to comparison"} className={iconButtonClassName(selected ? "border-[#51d8e8]/60 text-[#9beef5]" : "")} href={marketplaceHref(rawParams, { compare: compareIds.length ? compareIds.join(",") : null })} title={selected ? "Remove from comparison" : "Add to comparison"}><GitCompareArrows className="h-4 w-4" /></Link>
          )}
        </div>
        {item.requiresManualReview ? (
          <Link className="inline-flex min-h-10 w-full items-center justify-center rounded-md border border-[#d7a746]/45 bg-[#342b18] px-3 py-2 text-sm font-semibold text-[#fff0bd]" href={`/listings/${listing.id}`}>Review high-value route</Link>
        ) : (
          <form action={createDealAction}>
            <input name="listingId" type="hidden" value={listing.id} />
            <ActionButton className="w-full justify-center">Open deal room</ActionButton>
          </form>
        )}
      </div>
    </article>
  );
}

function MarketplaceComparison({ items }: { items: MarketplaceListing[] }) {
  const rows: Array<[string, (item: MarketplaceListing) => string]> = [
    ["Ask", (item) => formatInr(item.listing.askingPriceInr)],
    ["Asset ID", (item) => item.listing.item.assetId],
    ["Fair range", (item) => `${formatInr(item.listing.fairLowInr)}-${formatInr(item.listing.fairHighInr)}`],
    ["Vs fair", (item) => item.askVsFairPercent === undefined ? "Unknown" : formatSignedPercent(item.askVsFairPercent)],
    ["Liquidity", (item) => item.listing.liquidityGrade],
    ["Seller trust", (item) => `${item.seller.trustScore} / 100`],
    ["Verification", (item) => formatVerificationAge(item.verificationAgeMinutes)],
    ["Route", (item) => item.requiresManualReview ? "Manual review" : "Direct P2P"],
  ];
  return (
    <section className="overflow-x-auto rounded-lg border border-[#2f4037] bg-[#0d120f]" aria-label="Listing comparison">
      <table className="w-full min-w-[720px] table-fixed text-left text-sm">
        <thead className="border-b border-[#243027] text-[#ecfdf5]">
          <tr><th className="w-36 p-3">Compare</th>{items.map((item) => <th className="p-3" key={item.listing.id}>{item.listing.item.marketHashName}</th>)}</tr>
        </thead>
        <tbody className="divide-y divide-[#243027]">
          {rows.map(([label, value]) => <tr key={label}><th className="p-3 font-medium text-[#96a79d]">{label}</th>{items.map((item) => <td className="p-3 text-[#d7e3dc]" key={item.listing.id}>{value(item)}</td>)}</tr>)}
        </tbody>
      </table>
    </section>
  );
}

function MarketplaceEmptyState({ hasFilters }: { hasFilters: boolean }) {
  return (
    <Panel tone="warning">
      <div className="flex items-start gap-3">
        <Search className="mt-0.5 h-5 w-5 text-[#ffd58d]" />
        <div>
          <h2 className="font-semibold text-[#ecfdf5]">{hasFilters ? "No listings match" : "No verified listings available"}</h2>
          <p className="mt-1 text-sm text-[#c9d8cf]">{hasFilters ? "Clear filters or raise the price limit." : "Active exact-asset listings will appear here after ownership verification."}</p>
          {hasFilters ? <Link className="mt-3 inline-flex text-sm font-semibold text-[#9beef5]" href="/listings">Clear filters</Link> : null}
        </div>
      </div>
    </Panel>
  );
}

function parseMarketplaceQuery(params: ListingsSearchParams): MarketplaceQuery {
  return {
    search: firstParam(params.q),
    category: firstParam(params.category),
    wear: firstParam(params.wear),
    liquidity: oneOf(firstParam(params.liquidity), ["A", "B", "C", "D", "SPECIALIST"]),
    confidence: oneOf(firstParam(params.confidence), ["HIGH", "MEDIUM", "LOW", "UNKNOWN"]),
    pricePosition: oneOf(firstParam(params.price), ["BELOW_RANGE", "IN_RANGE", "ABOVE_RANGE", "UNPRICED"] satisfies MarketplacePricePosition[]),
    maxPriceInr: positiveNumber(firstParam(params.max)),
    sort: oneOf(firstParam(params.sort), ["RECOMMENDED", "PRICE_ASC", "PRICE_DESC", "TRUST_DESC", "NEWEST"] satisfies MarketplaceSort[]),
  };
}

function parseCompareIds(value: string | string[] | undefined) {
  return [...new Set(firstParam(value)?.split(",").map((id) => id.trim()).filter(Boolean) ?? [])].slice(0, 3);
}

function marketplaceHref(params: ListingsSearchParams, changes: Record<string, string | null> = {}) {
  const next = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    const first = firstParam(value);
    if (first) next.set(key, first);
  }
  for (const [key, value] of Object.entries(changes)) {
    if (value) next.set(key, value);
    else next.delete(key);
  }
  const query = next.toString();
  return query ? `/listings?${query}` : "/listings";
}

function firstParam(value: string | string[] | undefined) { return Array.isArray(value) ? value[0] : value; }
function positiveNumber(value?: string) { const number = Number(value); return Number.isFinite(number) && number > 0 ? number : undefined; }
function oneOf<const T extends string>(value: string | undefined, options: readonly T[]): T | undefined { return options.find((option) => option === value); }
function hasMarketplaceFilters(query: MarketplaceQuery) { return Boolean(query.search || query.category || query.wear || query.liquidity || query.confidence || query.pricePosition || query.maxPriceInr); }
function formatOption(value: string) { return value.replaceAll("_", " ").toLocaleLowerCase().replace(/(^|\s)\S/g, (letter) => letter.toLocaleUpperCase()); }
function formatSignedPercent(value: number) { return `${value > 0 ? "+" : ""}${value}%`; }
function formatVerificationAge(minutes: number) { return minutes < 60 ? `${minutes}m ago` : `${Math.floor(minutes / 60)}h ago`; }
function inputClassName(extra = "") { return `min-h-10 w-full rounded-md border border-[#344138] bg-[#0b0f0d] px-3 py-2 text-sm text-[#ecfdf5] outline-none focus:border-[#51d8e8] ${extra}`; }
function iconButtonClassName(extra = "") { return `inline-flex h-10 w-full items-center justify-center rounded-md border border-[#344138] bg-[#151a16] text-[#d7e3dc] ${extra}`; }
