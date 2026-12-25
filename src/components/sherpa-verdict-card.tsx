import { AlertTriangle, CheckCircle2, IndianRupee, ShieldAlert } from "lucide-react";
import type { Confidence, SkinCheckVerdict } from "@/lib/domain";
import { formatInr, formatIst } from "@/lib/format";
import { Badge, Panel } from "@/components/primitives";

const verdictCopy: Record<SkinCheckVerdict, { label: string; tone: "safe" | "warn" | "risk"; icon: "check" | "warn" | "risk" }> = {
  GOOD_DEAL: { label: "Good Deal", tone: "safe", icon: "check" },
  FAIR_DEAL: { label: "Fair Deal", tone: "safe", icon: "check" },
  NEGOTIATE: { label: "Negotiate", tone: "warn", icon: "warn" },
  HIGH_RISK: { label: "High Risk", tone: "risk", icon: "risk" },
  HARD_AVOID: { label: "Hard Avoid", tone: "risk", icon: "risk" },
  INSUFFICIENT_DATA: { label: "Pricing Unavailable", tone: "warn", icon: "warn" },
};

export function SherpaVerdictCard({
  verdict,
  recommendation,
  fairLowInr,
  fairHighInr,
  negotiationTargetInr,
  mainRisk,
  safetyScore,
  confidence,
  priceObservedAt,
  priceSourceCount,
}: {
  verdict: SkinCheckVerdict;
  recommendation: string;
  fairLowInr?: number;
  fairHighInr?: number;
  negotiationTargetInr?: number;
  mainRisk: string;
  safetyScore?: number;
  confidence?: Confidence;
  priceObservedAt?: Date;
  priceSourceCount?: number;
}) {
  const copy = verdictCopy[verdict];
  const Icon = copy.icon === "check" ? CheckCircle2 : copy.icon === "warn" ? AlertTriangle : ShieldAlert;

  return (
    <Panel tone={copy.tone === "safe" ? "strong" : copy.tone === "warn" ? "warning" : "danger"}>
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <Badge tone={copy.tone}>
            <Icon className="mr-1.5 h-3.5 w-3.5" />
            {copy.label}
          </Badge>
          <h2 className="mt-3 text-2xl font-semibold text-[#ecfdf5]">Sherpa verdict</h2>
          <p className="mt-2 max-w-2xl text-sm leading-6 text-[#c9d8cf]">{recommendation}</p>
        </div>
        <div className="rounded-lg border border-[#243027] bg-[#080b09] p-3 text-center">
          <div className="font-mono text-3xl font-semibold text-[#ecfdf5]">{safetyScore ?? "N/A"}</div>
          <div className="text-xs uppercase tracking-[0.16em] text-[#96a79d]">Safety</div>
        </div>
      </div>
      <div className="mt-5 grid gap-3 md:grid-cols-3">
        <div className="rounded-lg border border-[#243027] bg-[#0b0f0d] p-3">
          <IndianRupee className="h-4 w-4 text-[#3ee6a4]" />
          <div className="mt-2 text-sm text-[#96a79d]">Indian fair range</div>
          <div className="font-mono text-lg font-semibold text-[#ecfdf5]">
            {fairLowInr === undefined || fairHighInr === undefined ? "Unavailable" : `${formatInr(fairLowInr)}-${formatInr(fairHighInr)}`}
          </div>
        </div>
        <div className="rounded-lg border border-[#243027] bg-[#0b0f0d] p-3">
          <div className="text-sm text-[#96a79d]">Negotiation target</div>
          <div className="mt-2 font-mono text-lg font-semibold text-[#ecfdf5]">{negotiationTargetInr === undefined ? "Unavailable" : formatInr(negotiationTargetInr)}</div>
        </div>
        <div className="rounded-lg border border-[#243027] bg-[#0b0f0d] p-3">
          <div className="text-sm text-[#96a79d]">Main risk</div>
          <div className="mt-2 text-sm font-medium text-[#ecfdf5]">{mainRisk}</div>
        </div>
      </div>
      {confidence || priceObservedAt ? (
        <div className="mt-3 text-xs text-[#96a79d]">
          {confidence ? `${confidence} confidence` : "Confidence unavailable"}
          {priceObservedAt ? ` / observed ${formatIst(priceObservedAt)}` : ""}
          {priceSourceCount !== undefined ? ` / ${priceSourceCount} independent source${priceSourceCount === 1 ? "" : "s"}` : ""}
        </div>
      ) : null}
    </Panel>
  );
}
