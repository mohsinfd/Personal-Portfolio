import type { ReactNode } from "react";

export function SectionTitle({ icon, title }: { icon: ReactNode; title: string }) {
  return (
    <div className="flex items-center gap-2 text-stone-50">
      <span className="text-emerald-300">{icon}</span>
      <h2 className="text-lg font-semibold">{title}</h2>
    </div>
  );
}
