import type { ReactNode } from "react";

export function MetricCard({
  icon,
  label,
  value,
  detail,
}: {
  icon: ReactNode;
  label: string;
  value: string;
  detail: string;
}) {
  return (
    <div className="rounded-lg border border-stone-800 bg-stone-900/50 p-4">
      <div className="flex items-center justify-between gap-3 text-stone-400">
        {icon}
        <span className="text-xs uppercase tracking-normal">{label}</span>
      </div>
      <p className="mt-4 text-2xl font-semibold text-stone-50">{value}</p>
      <p className="mt-1 text-sm text-stone-500">{detail}</p>
    </div>
  );
}
