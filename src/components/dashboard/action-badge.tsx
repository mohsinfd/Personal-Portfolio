import type { RecommendationAction } from "@/lib/types";

const actionStyles: Record<RecommendationAction, string> = {
  WATCH: "border-emerald-400/40 bg-emerald-400/12 text-emerald-200",
  HOLD: "border-sky-400/35 bg-sky-400/12 text-sky-200",
  TRIM: "border-rose-400/40 bg-rose-400/12 text-rose-200",
  UPGRADE: "border-amber-300/40 bg-amber-300/12 text-amber-100",
  "TRADE-UP": "border-fuchsia-300/40 bg-fuchsia-300/12 text-fuchsia-100",
};

export function ActionBadge({ action }: { action: RecommendationAction }) {
  return (
    <span className={`inline-flex rounded-md border px-2 py-1 text-xs font-semibold ${actionStyles[action]}`}>
      {action}
    </span>
  );
}
