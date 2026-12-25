import { AlertTriangle, CircleHelp, ShieldCheck, Siren } from "lucide-react";
import type { RadarItem } from "@/lib/domain";
import { Panel } from "@/components/primitives";

export function RiskRadar({ items }: { items: RadarItem[] }) {
  return (
    <Panel>
      <div className="flex items-center justify-between gap-3">
        <h2 className="text-lg font-semibold text-[#ecfdf5]">Risk radar</h2>
        <span className="text-xs uppercase tracking-[0.18em] text-[#96a79d]">Seller • item • price • payment • protection</span>
      </div>
      <div className="mt-4 grid gap-3 md:grid-cols-5">
        {items.map((item) => {
          const Icon = item.state === "SAFE" ? ShieldCheck : item.state === "CAUTION" ? AlertTriangle : item.state === "RISK" ? Siren : CircleHelp;
          return (
            <div key={item.label} className="rounded-lg border border-[#243027] bg-[#0b0f0d] p-3">
              <div className="flex items-center gap-2">
                <Icon className={item.state === "SAFE" ? "h-4 w-4 text-[#3ee6a4]" : item.state === "CAUTION" ? "h-4 w-4 text-[#f4b04f]" : "h-4 w-4 text-[#ff6159]"} />
                <span className="text-sm font-semibold text-[#ecfdf5]">{item.label}</span>
              </div>
              <div className="mt-2 text-xs uppercase tracking-[0.14em] text-[#96a79d]">{item.state}</div>
              <p className="mt-2 text-sm leading-5 text-[#c9d8cf]">{item.detail}</p>
            </div>
          );
        })}
      </div>
    </Panel>
  );
}
