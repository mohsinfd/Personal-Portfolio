import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

export function Panel({
  children,
  className,
  tone = "default",
}: {
  children: ReactNode;
  className?: string;
  tone?: "default" | "strong" | "warning" | "danger";
}) {
  return (
    <section
      className={cn(
        "rounded-lg border p-4 shadow-[0_0_0_1px_rgba(255,255,255,0.02)]",
        tone === "default" && "border-[#243027] bg-[#101411]",
        tone === "strong" && "border-[#334337] bg-[#151a16]",
        tone === "warning" && "border-[#f4b04f]/40 bg-[#1b1710]",
        tone === "danger" && "border-[#ff6159]/40 bg-[#1c1110]",
        className,
      )}
    >
      {children}
    </section>
  );
}

export function Badge({ children, tone = "neutral" }: { children: ReactNode; tone?: "neutral" | "safe" | "warn" | "risk" | "info" }) {
  return (
    <span
      className={cn(
        "inline-flex items-center rounded-md border px-2 py-1 text-xs font-medium",
        tone === "neutral" && "border-[#344138] bg-[#141a16] text-[#c9d8cf]",
        tone === "safe" && "border-[#3ee6a4]/30 bg-[#102019] text-[#8ff0ca]",
        tone === "warn" && "border-[#f4b04f]/35 bg-[#221a0e] text-[#ffd58d]",
        tone === "risk" && "border-[#ff6159]/35 bg-[#241110] text-[#ffaaa5]",
        tone === "info" && "border-[#51d8e8]/35 bg-[#0d1d20] text-[#a8eff6]",
      )}
    >
      {children}
    </span>
  );
}

export function ActionButton({
  children,
  className,
  tone = "primary",
}: {
  children: ReactNode;
  className?: string;
  tone?: "primary" | "secondary" | "danger";
}) {
  return (
    <button
      className={cn(
        "scanline inline-flex min-h-10 items-center justify-center gap-2 rounded-md border px-4 py-2 text-sm font-semibold transition hover:-translate-y-0.5 disabled:cursor-not-allowed disabled:opacity-50",
        tone === "primary" && "border-[#3ee6a4]/35 bg-[#193326] text-[#d8ffec] hover:border-[#3ee6a4]",
        tone === "secondary" && "border-[#344138] bg-[#151a16] text-[#d7e3dc] hover:border-[#51d8e8]/50",
        tone === "danger" && "border-[#ff6159]/35 bg-[#2a1211] text-[#ffd1ce] hover:border-[#ff6159]",
        className,
      )}
      type="submit"
    >
      {children}
    </button>
  );
}

export function Metric({ label, value, detail }: { label: string; value: string | number; detail?: string }) {
  return (
    <div className="rounded-lg border border-[#243027] bg-[#0b0f0d] p-3">
      <div className="text-xs uppercase tracking-[0.16em] text-[#96a79d]">{label}</div>
      <div className="mt-2 font-mono text-2xl font-semibold text-[#ecfdf5]">{value}</div>
      {detail ? <div className="mt-1 text-xs text-[#96a79d]">{detail}</div> : null}
    </div>
  );
}
