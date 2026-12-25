import { Headset, ShieldCheck } from "lucide-react";
import type { ComponentProps } from "react";
import { ActionButton, Badge, Panel } from "@/components/primitives";
import { formatInr } from "@/lib/format";

export function HighValueConsultationForm({
  action,
  defaultItemName = "",
  defaultEstimatedValueInr,
  listingId,
  sellerId,
}: {
  action: ComponentProps<"form">["action"];
  defaultItemName?: string;
  defaultEstimatedValueInr?: number;
  listingId?: string;
  sellerId?: string;
}) {
  return (
    <Panel tone="warning">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-start gap-3">
          <Headset className="mt-1 h-5 w-5 text-[#ffd58d]" />
          <div>
            <h2 className="text-lg font-semibold text-[#ecfdf5]">High-value trade desk</h2>
            <p className="mt-1 max-w-3xl text-sm leading-6 text-[#f3dfb6]">
              Request representative-assisted consultation for expensive items before money or skins move. Ops reviews eligibility, limits, and whether a manual escrow path can be supported.
            </p>
          </div>
        </div>
        {defaultEstimatedValueInr ? <Badge tone="warn">{formatInr(defaultEstimatedValueInr)} review</Badge> : null}
      </div>

      <form action={action} className="mt-4 grid gap-3">
        <input name="listingId" type="hidden" value={listingId ?? ""} />
        <input name="sellerId" type="hidden" value={sellerId ?? ""} />
        <div className="grid gap-3 md:grid-cols-[1fr_160px_160px]">
          <input
            className="min-h-10 rounded-md border border-[#3a2e18] bg-[#0b0f0d] px-3 text-sm text-[#ecfdf5] outline-none focus:border-[#ffd58d]"
            defaultValue={defaultItemName}
            name="itemName"
            placeholder="Item name"
            required
          />
          <input
            className="min-h-10 rounded-md border border-[#3a2e18] bg-[#0b0f0d] px-3 text-sm text-[#ecfdf5] outline-none focus:border-[#ffd58d]"
            defaultValue={defaultEstimatedValueInr ?? ""}
            min={50000}
            name="estimatedValueInr"
            placeholder="Estimated INR"
            required
            type="number"
          />
          <select
            className="min-h-10 rounded-md border border-[#3a2e18] bg-[#0b0f0d] px-3 text-sm text-[#ecfdf5] outline-none focus:border-[#ffd58d]"
            defaultValue="BUYER"
            name="requesterRole"
          >
            <option value="BUYER">Buyer</option>
            <option value="SELLER">Seller</option>
            <option value="BROKER">Broker</option>
          </select>
        </div>
        <div className="grid gap-3 md:grid-cols-3">
          <input
            className="min-h-10 rounded-md border border-[#3a2e18] bg-[#0b0f0d] px-3 text-sm text-[#ecfdf5] outline-none focus:border-[#ffd58d]"
            name="requesterName"
            placeholder="Your name"
            required
          />
          <input
            className="min-h-10 rounded-md border border-[#3a2e18] bg-[#0b0f0d] px-3 text-sm text-[#ecfdf5] outline-none focus:border-[#ffd58d]"
            name="contact"
            placeholder="Telegram, WhatsApp, email, or phone"
            required
          />
          <input
            className="min-h-10 rounded-md border border-[#3a2e18] bg-[#0b0f0d] px-3 text-sm text-[#ecfdf5] outline-none focus:border-[#ffd58d]"
            name="steamProfileUrl"
            placeholder="Steam profile URL"
            type="url"
          />
        </div>
        <div className="grid gap-3 md:grid-cols-[1fr_auto]">
          <textarea
            className="min-h-24 rounded-md border border-[#3a2e18] bg-[#0b0f0d] px-3 py-2 text-sm text-[#ecfdf5] outline-none focus:border-[#ffd58d]"
            name="notes"
            placeholder="Trade context, counterparty, timing, and any escrow expectations"
          />
          <ActionButton className="self-start" tone="secondary">
            <ShieldCheck className="h-4 w-4" />
            Request review
          </ActionButton>
        </div>
      </form>
    </Panel>
  );
}
