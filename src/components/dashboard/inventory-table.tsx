import { ActionBadge } from "@/components/dashboard/action-badge";
import { ItemImage } from "@/components/dashboard/item-image";
import { formatCurrency, formatNumber, formatPercent } from "@/lib/format";
import type { DashboardHolding } from "@/lib/types";

export function InventoryTable({
  holdings,
  currency,
}: {
  holdings: DashboardHolding[];
  currency: string;
}) {
  return (
    <div className="overflow-hidden rounded-lg border border-stone-800">
      <div className="overflow-x-auto">
        <table className="w-full min-w-[920px] border-collapse text-left text-sm">
          <thead className="bg-stone-900 text-xs uppercase tracking-normal text-stone-500">
            <tr>
              <th className="px-4 py-3 font-medium">Item</th>
              <th className="px-4 py-3 font-medium">Action</th>
              <th className="px-4 py-3 font-medium">Value</th>
              <th className="px-4 py-3 font-medium">7d</th>
              <th className="px-4 py-3 font-medium">30d</th>
              <th className="px-4 py-3 font-medium">Liquidity</th>
              <th className="px-4 py-3 font-medium">Signal</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-stone-800 bg-stone-950">
            {holdings.map((holding) => (
              <InventoryRow key={holding.marketHashName} holding={holding} currency={currency} />
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function InventoryRow({ holding, currency }: { holding: DashboardHolding; currency: string }) {
  return (
    <tr className="align-middle transition hover:bg-stone-900/70">
      <td className="px-4 py-3">
        <div className="flex items-center gap-3">
          <ItemImage holding={holding} />
          <div className="min-w-0">
            <p className="truncate font-medium text-stone-100">{holding.name}</p>
            <p className="text-xs text-stone-500">
              {holding.quantity}x {holding.rarity ?? holding.category ?? "Item"}
            </p>
          </div>
        </div>
      </td>
      <td className="px-4 py-3">
        <ActionBadge action={holding.action} />
      </td>
      <td className="px-4 py-3 font-mono text-stone-300">
        {formatCurrency(holding.totalValue, currency)}
      </td>
      <td className="px-4 py-3 font-mono text-stone-300">{formatPercent(holding.trend7d)}</td>
      <td className="px-4 py-3 font-mono text-stone-300">{formatPercent(holding.trend30d)}</td>
      <td className="px-4 py-3 text-stone-400">
        {holding.providerQuantity === null ? "Unknown" : formatNumber(holding.providerQuantity)}
      </td>
      <td className="max-w-sm px-4 py-3 text-stone-400">{holding.rationale}</td>
    </tr>
  );
}
