"use client";

import { AlertTriangle, RotateCcw } from "lucide-react";

export default function DashboardError({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <main className="hud-grid min-h-screen">
      <div className="mx-auto max-w-3xl px-4 py-10">
        <section className="rounded-lg border border-[#763c39] bg-[#271514] p-5">
          <AlertTriangle className="h-6 w-6 text-[#ffaaa5]" />
          <h1 className="mt-3 text-xl font-semibold text-[#ecfdf5]">Dashboard unavailable</h1>
          <p className="mt-2 text-sm text-[#ffccc8]">Offers and deal rooms could not be loaded. No negotiation state was changed.</p>
          <button className="mt-4 inline-flex min-h-10 items-center gap-2 rounded-md border border-[#ff8f88]/40 bg-[#381b19] px-4 py-2 text-sm font-semibold text-[#ffe6e3]" onClick={reset} type="button">
            <RotateCcw className="h-4 w-4" /> Retry
          </button>
        </section>
      </div>
    </main>
  );
}
