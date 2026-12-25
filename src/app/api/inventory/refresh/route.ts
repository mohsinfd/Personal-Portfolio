import { NextRequest, NextResponse } from "next/server";
import { getCurrentSession } from "@/lib/auth/session";
import { checkRateLimit, rateLimitKey, rateLimitResponse } from "@/lib/security/rate-limit";
import { getInventoryProviderForSteamId } from "@/lib/steam/mock-inventory-provider";

export async function POST(request: NextRequest) {
  const session = await getCurrentSession();
  if (!session) {
    return NextResponse.json({ error: "Connect Steam first." }, { status: 401 });
  }

  const rateLimit = checkRateLimit(rateLimitKey(request, "inventory-refresh", session.steamId64), { limit: 20, windowMs: 60_000 });
  if (!rateLimit.ok) return rateLimitResponse(rateLimit.retryAfterSeconds);

  const provider = getInventoryProviderForSteamId(session.steamId64);
  const inventory = await provider.refreshInventory(session.steamId64);
  return NextResponse.json(inventory);
}

export async function GET(request: NextRequest) {
  return POST(request);
}
