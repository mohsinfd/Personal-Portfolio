import { ActionBadge } from "@/components/dashboard/action-badge";
import { ItemImage } from "@/components/dashboard/item-image";
import { formatCurrency } from "@/lib/format";
import type { DashboardHolding } from "@/lib/types";

export function ActionRow({ holding, currency }: { holding: DashboardHolding; currency: string }) {
  return (
    <div className="rounded-lg border border-stone-800 bg-stone-900/45 p-4">
      <div className="flex items-start gap-3">
        <ItemImage holding={holding} />
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <ActionBadge action={holding.action} />
            <span className="font-mono text-xs text-stone-500">{holding.conviction}/100</span>
          </div>
          <p className="mt-2 truncate font-medium text-stone-100">{holding.name}</p>
          <p className="mt-1 text-sm leading-6 text-stone-400">{holding.rationale}</p>
        </div>
        <span className="font-mono text-sm text-stone-300">
          {formatCurrency(holding.totalValue, currency)}
        </span>
      </div>
    </div>
  );
}
