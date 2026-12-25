import { ExternalLink, ShieldCheck } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import type { Listing } from "@/lib/domain";
import { formatInr, formatIst } from "@/lib/format";
import { Badge, Panel } from "@/components/primitives";

export function SkinCard({
  listing,
  compact = false,
  priority = false,
}: {
  listing: Listing;
  compact?: boolean;
  priority?: boolean;
}) {
  return (
    <Panel className="grid gap-4 sm:grid-cols-[168px_1fr]">
      <div className="flex min-h-36 items-center justify-center rounded-lg border border-[#243027] bg-[#0a0d0b] p-3">
        <Image
          alt={listing.item.marketHashName}
          className="h-28 w-full object-contain"
          height={160}
          loading={priority ? "eager" : undefined}
          src={listing.item.imageUrl}
          width={320}
        />
      </div>
      <div className="min-w-0">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <div className="text-xs uppercase tracking-[0.18em] text-[#51d8e8]">{listing.item.category}</div>
            <h3 className="mt-1 text-lg font-semibold text-[#ecfdf5]">{listing.item.marketHashName}</h3>
            <p className="mt-1 text-sm text-[#96a79d]">
              {listing.item.wear} / {listing.item.floatValue === undefined ? "Float not fetched" : `Float ${listing.item.floatValue.toFixed(3)}`}
              {listing.item.pattern ? ` / ${listing.item.pattern}` : ""}
            </p>
          </div>
          <div className="text-right">
            <div className="font-mono text-xl font-semibold text-[#ecfdf5]">{formatInr(listing.askingPriceInr)}</div>
            <div className="text-xs text-[#96a79d]">Seller ask</div>
          </div>
        </div>

        <div className="mt-4 grid gap-2 sm:grid-cols-3">
          <Badge tone="safe">Fair {formatInr(listing.fairLowInr)}-{formatInr(listing.fairHighInr)}</Badge>
          <Badge tone={listing.liquidityGrade === "SPECIALIST" ? "warn" : "info"}>Liquidity {listing.liquidityGrade}</Badge>
          <Badge tone={listing.confidence === "LOW" ? "warn" : "safe"}>{listing.confidence} confidence</Badge>
        </div>

        {!compact ? (
          <div className="mt-4 flex flex-wrap items-center gap-3 text-sm text-[#c9d8cf]">
            {listing.priceObservedAt ? (
              <span>
                Price checked {formatIst(listing.priceObservedAt)} from {listing.priceSourceCount ?? 0} independent source
                {(listing.priceSourceCount ?? 0) === 1 ? "" : "s"}
              </span>
            ) : (
              <span className="text-[#ffd58d]">Pricing provenance unavailable</span>
            )}
            <span className="inline-flex items-center gap-2">
              <ShieldCheck className="h-4 w-4 text-[#3ee6a4]" />
              Ownership checked {formatIst(listing.ownershipVerifiedAt)}
            </span>
            <a className="inline-flex items-center gap-1 text-[#9beef5] hover:text-white" href={listing.item.inspectLink}>
              Inspect link <ExternalLink className="h-3.5 w-3.5" />
            </a>
            <Link className="text-[#9beef5] hover:text-white" href={`/listings/${listing.id}`}>
              View listing
            </Link>
          </div>
        ) : null}
        {!compact && listing.pricingRationale?.length ? (
          <details className="mt-3 text-xs leading-5 text-[#96a79d]">
            <summary className="cursor-pointer text-[#9beef5]">Pricing methodology</summary>
            <ul className="mt-2 grid gap-1">
              {listing.pricingRationale.map((reason) => (
                <li key={reason}>{reason}</li>
              ))}
            </ul>
          </details>
        ) : null}
      </div>
    </Panel>
  );
}
