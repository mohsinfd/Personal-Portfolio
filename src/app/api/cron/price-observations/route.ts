import { NextRequest, NextResponse } from "next/server";
import { isPrismaRepositoryEnabled } from "@/lib/repositories/repository";
import { authorizeCronRequest } from "@/lib/security/cron-auth";
import { runPriceObservationSync } from "@/lib/pricing/sync-price-observations";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  const authResult = authorizeCronRequest(request);
  if (authResult) return authResult;

  if (!isPrismaRepositoryEnabled()) {
    return NextResponse.json(
      { ok: false, error: "Price synchronization requires DATABASE_URL with USE_DEMO_STORE=false." },
      { status: 503 },
    );
  }

  try {
    const result = await runPriceObservationSync();
    return NextResponse.json(
      { ok: result.status !== "FAILED", priceObservations: result },
      { status: result.status === "FAILED" ? 502 : 200 },
    );
  } catch (error) {
    return NextResponse.json(
      { ok: false, error: error instanceof Error ? error.message : "Price synchronization failed." },
      { status: 502 },
    );
  }
}
