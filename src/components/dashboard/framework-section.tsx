import { Sparkles } from "lucide-react";
import { SectionTitle } from "@/components/dashboard/section-title";

export function FrameworkSection({ compact = false }: { compact?: boolean }) {
  const steps = [
    ["Fetch", "Steam community inventory, app 730, context 2"],
    ["Normalize", "Class, instance, tags, collection, rarity, market hash"],
    ["Price", "Skinport bulk quotes, Steam Market fallback"],
    ["Snapshot", "Local .data history for 7d and 30d movement"],
    ["Recommend", "Momentum, liquidity, duplicate value, trade-up eligibility"],
    ["Act", "Watch, hold, trim, upgrade, and trade-up review queues"],
  ];

  return (
    <section className={compact ? "space-y-4" : "space-y-4 border-t border-stone-800 pt-6"}>
      <SectionTitle icon={<Sparkles className="size-5" aria-hidden />} title="Framework" />
      <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
        {steps.map(([label, detail]) => (
          <div key={label} className="rounded-lg border border-stone-800 bg-stone-900/45 p-4">
            <p className="font-medium text-stone-100">{label}</p>
            <p className="mt-2 text-sm leading-6 text-stone-400">{detail}</p>
          </div>
        ))}
      </div>
    </section>
  );
}
