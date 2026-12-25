"use client";

import { RefreshCw, ShieldCheck } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";

type SyncPanelProps = {
  defaultSteamId?: string;
  defaultCurrency?: string;
  compact?: boolean;
};

export function SyncPanel({
  defaultSteamId = "",
  defaultCurrency = "INR",
  compact = false,
}: SyncPanelProps) {
  const router = useRouter();
  const [steamId, setSteamId] = useState(defaultSteamId);
  const [currency, setCurrency] = useState(defaultCurrency);
  const [syncToken, setSyncToken] = useState("");
  const [isSyncing, setIsSyncing] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  async function sync() {
    setIsSyncing(true);
    setMessage(null);

    try {
      const response = await fetch("/api/sync", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...(syncToken.trim() ? { "x-sync-token": syncToken.trim() } : {}),
        },
        body: JSON.stringify({ steamId, currency }),
      });
      const payload = (await response.json()) as { ok?: boolean; error?: string };

      if (!response.ok || !payload.ok) {
        throw new Error(payload.error ?? "Sync failed.");
      }

      window.localStorage.setItem("cs2-steam-id", steamId);
      setMessage("Synced");
      router.refresh();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Sync failed.");
    } finally {
      setIsSyncing(false);
    }
  }

  return (
    <div
      className={
        compact
          ? "flex w-full flex-col gap-2 sm:w-auto sm:flex-row sm:items-center"
          : "grid gap-4 rounded-lg border border-stone-800 bg-stone-950/70 p-4"
      }
    >
      <label className="sr-only" htmlFor="steam-id">
        Steam ID64
      </label>
      <input
        id="steam-id"
        inputMode="numeric"
        value={steamId}
        onChange={(event) => setSteamId(event.target.value)}
        placeholder="Steam ID64"
        className="h-10 min-w-0 rounded-md border border-stone-700 bg-stone-950 px-3 text-sm text-stone-100 outline-none transition focus:border-emerald-400"
      />
      <label className="sr-only" htmlFor="currency">
        Currency
      </label>
      <select
        id="currency"
        value={currency}
        onChange={(event) => setCurrency(event.target.value)}
        className="h-10 rounded-md border border-stone-700 bg-stone-950 px-3 text-sm text-stone-100 outline-none transition focus:border-emerald-400"
      >
        <option value="INR">INR</option>
        <option value="USD">USD</option>
        <option value="EUR">EUR</option>
        <option value="GBP">GBP</option>
        <option value="CAD">CAD</option>
        <option value="AUD">AUD</option>
      </select>
      <label className="sr-only" htmlFor="sync-token">
        Sync token
      </label>
      <input
        id="sync-token"
        value={syncToken}
        onChange={(event) => setSyncToken(event.target.value)}
        placeholder="Sync token"
        className="h-10 min-w-0 rounded-md border border-stone-700 bg-stone-950 px-3 text-sm text-stone-100 outline-none transition focus:border-emerald-400"
        type="password"
      />
      <button
        type="button"
        onClick={sync}
        disabled={isSyncing}
        className="inline-flex h-10 items-center justify-center gap-2 rounded-md bg-emerald-400 px-4 text-sm font-semibold text-stone-950 transition hover:bg-emerald-300 disabled:cursor-not-allowed disabled:opacity-60"
      >
        {isSyncing ? (
          <RefreshCw className="size-4 animate-spin" aria-hidden />
        ) : (
          <ShieldCheck className="size-4" aria-hidden />
        )}
        {isSyncing ? "Syncing" : "Sync"}
      </button>
      {message ? (
        <p className="min-w-0 text-sm text-stone-400 sm:max-w-80">{message}</p>
      ) : null}
    </div>
  );
}
