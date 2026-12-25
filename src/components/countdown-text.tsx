"use client";

import { useEffect, useState } from "react";
import { formatDuration } from "@/lib/format";

export function CountdownText({ releaseAtIso }: { releaseAtIso: string }) {
  const [nowMs, setNowMs] = useState<number | null>(null);

  useEffect(() => {
    const update = () => setNowMs(Date.now());
    const firstTick = window.setTimeout(update, 0);
    const timer = window.setInterval(update, 60_000);
    return () => {
      window.clearTimeout(firstTick);
      window.clearInterval(timer);
    };
  }, []);

  if (nowMs === null) return "Calculating";

  return formatDuration(new Date(releaseAtIso).getTime() - nowMs);
}
