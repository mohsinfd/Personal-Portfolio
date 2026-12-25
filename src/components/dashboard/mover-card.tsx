import { ItemImage } from "@/components/dashboard/item-image";
import { Sparkline } from "@/components/dashboard/sparkline";
import { formatCurrency, formatPercent } from "@/lib/format";
import type { DashboardHolding } from "@/lib/types";

export function MoverCard({ holding, currency }: { holding: DashboardHolding; currency: string }) {
  return (
    <div className="rounded-lg border border-stone-800 bg-stone-900/50 p-4">
      <div className="flex items-start gap-3">
        <ItemImage holding={holding} />
        <div className="min-w-0">
          <p className="truncate font-medium text-stone-100">{holding.name}</p>
          <p className="mt-1 font-mono text-sm text-stone-400">
            {formatCurrency(holding.unitPrice, currency)}
          </p>
        </div>
      </div>
      <div className="mt-4 flex items-end justify-between gap-3">
        <div>
          <p className="text-xs text-stone-500">7d</p>
          <p className="font-mono text-lg text-emerald-300">{formatPercent(holding.trend7d)}</p>
        </div>
        <Sparkline values={holding.priceSeries} />
      </div>
    </div>
  );
}
