import { HandCoins } from "lucide-react";
import { createListingOfferAction } from "@/app/actions";
import { ActionButton, Badge, Panel } from "@/components/primitives";
import type { Listing } from "@/lib/domain";
import { formatInr } from "@/lib/format";

export function OfferComposer({ listing, suggestedAmountInr }: { listing: Listing; suggestedAmountInr: number }) {
  const defaultAmount = Math.max(100, Math.min(listing.askingPriceInr, suggestedAmountInr));

  return (
    <Panel tone="strong">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold text-[#ecfdf5]">Make an offer</h2>
          <p className="mt-1 text-sm text-[#c9d8cf]">Negotiate this exact Steam asset before opening a deal room.</p>
        </div>
        <Badge tone="info">Ask {formatInr(listing.askingPriceInr)}</Badge>
      </div>
      <form action={createListingOfferAction} className="mt-4 grid gap-3">
        <input name="listingId" type="hidden" value={listing.id} />
        <input name="returnTo" type="hidden" value="/dashboard?view=offers" />
        <label className="grid gap-1 text-sm text-[#c9d8cf]">
          Offer amount
          <div className="flex min-h-11 items-center rounded-md border border-[#344138] bg-[#0b0f0d] px-3 focus-within:border-[#51d8e8]">
            <span className="pr-2 font-mono text-[#96a79d]">INR</span>
            <input
              className="min-w-0 flex-1 bg-transparent py-2 font-mono text-[#ecfdf5] outline-none"
              defaultValue={defaultAmount}
              inputMode="numeric"
              min={100}
              name="amountInr"
              required
              step={1}
              type="number"
            />
          </div>
        </label>
        <label className="grid gap-1 text-sm text-[#c9d8cf]">
          Expires
          <select className="min-h-11 rounded-md border border-[#344138] bg-[#0b0f0d] px-3 text-[#ecfdf5] outline-none focus:border-[#51d8e8]" defaultValue="48" name="expiresInHours">
            <option value="24">24 hours</option>
            <option value="48">48 hours</option>
            <option value="72">3 days</option>
            <option value="168">7 days</option>
          </select>
        </label>
        <label className="grid gap-1 text-sm text-[#c9d8cf]">
          Note <span className="text-xs text-[#96a79d]">Optional</span>
          <textarea
            className="min-h-20 resize-y rounded-md border border-[#344138] bg-[#0b0f0d] px-3 py-2 text-[#ecfdf5] outline-none focus:border-[#51d8e8]"
            maxLength={280}
            name="note"
            placeholder="Timing or price context"
          />
        </label>
        <ActionButton className="w-full">
          <HandCoins className="h-4 w-4" />
          Send offer
        </ActionButton>
      </form>
    </Panel>
  );
}
