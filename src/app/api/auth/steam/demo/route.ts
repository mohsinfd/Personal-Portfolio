import { NextRequest, NextResponse } from "next/server";
import { createSteamSession, setSessionCookie } from "@/lib/auth/session";
import { getAppOrigin } from "@/lib/auth/steam-openid";
import { getRepository } from "@/lib/repositories/repository";
import { checkRateLimit, rateLimitKey, rateLimitResponse } from "@/lib/security/rate-limit";
import { isDemoSteamLoginEnabled } from "@/lib/runtime-config";

export async function GET(request: NextRequest) {
  const rateLimit = checkRateLimit(rateLimitKey(request, "demo-seller-login"), { limit: 20, windowMs: 60_000 });
  if (!rateLimit.ok) return rateLimitResponse(rateLimit.retryAfterSeconds);

  const origin = getAppOrigin(new URL(request.url));
  if (!isDemoSteamLoginEnabled()) {
    return NextResponse.json({ error: "Demo Steam login is disabled." }, { status: 403 });
  }

  const session = createSteamSession("76561199000000002", "SELLER", "demo");
  session.displayName = "RohanSkins";
  await getRepository().upsertSteamSellerSession(session);
  await setSessionCookie(session);

  return NextResponse.redirect(new URL("/seller/setup?connected=demo", origin));
}
