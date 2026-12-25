import { Clock3, ShieldAlert } from "lucide-react";
import type { Deal } from "@/lib/domain";
import { formatIst } from "@/lib/format";
import { CountdownText } from "@/components/countdown-text";
import { Panel } from "@/components/primitives";

export function TradeProtectionBanner({ deal }: { deal: Deal }) {
  if (deal.status !== "RECEIVED_TRADE_PROTECTED" || !deal.finalizationAvailableAt) return null;

  return (
    <Panel tone="warning">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-start gap-3">
          <ShieldAlert className="mt-1 h-5 w-5 text-[#f4b04f]" />
          <div>
            <h2 className="text-lg font-semibold text-[#ecfdf5]">Skin received, but not final</h2>
            <p className="mt-1 text-sm leading-6 text-[#f3dfb6]">
              Steam Trade Protection is active. This deal finalizes only after the protection window expires and no dispute is reported.
            </p>
          </div>
        </div>
        <div className="rounded-lg border border-[#f4b04f]/35 bg-[#120f0a] p-3">
          <div className="flex items-center gap-2 font-mono text-lg text-[#ffd58d]">
            <Clock3 className="h-4 w-4" />
            <CountdownText releaseAtIso={deal.finalizationAvailableAt.toISOString()} />
          </div>
          <div className="text-xs text-[#96a79d]">{formatIst(deal.finalizationAvailableAt)}</div>
        </div>
      </div>
    </Panel>
  );
}
