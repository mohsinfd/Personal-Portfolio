import { cookies } from "next/headers";
import { NextRequest, NextResponse } from "next/server";
import { STEAM_STATE_COOKIE } from "@/lib/auth/session";
import { buildSteamOpenIdUrl, createSteamOpenIdState, getAppOrigin } from "@/lib/auth/steam-openid";
import { checkRateLimit, rateLimitKey, rateLimitResponse } from "@/lib/security/rate-limit";

export async function GET(request: NextRequest) {
  const rateLimit = checkRateLimit(rateLimitKey(request, "steam-auth-start"), { limit: 12, windowMs: 60_000 });
  if (!rateLimit.ok) return rateLimitResponse(rateLimit.retryAfterSeconds);

  const requestUrl = new URL(request.url);
  const origin = getAppOrigin(requestUrl);
  const state = createSteamOpenIdState();
  const jar = await cookies();

  jar.set(STEAM_STATE_COOKIE, state, {
    httpOnly: true,
    maxAge: 60 * 10,
    path: "/",
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
  });

  return NextResponse.redirect(buildSteamOpenIdUrl(origin, state));
}
