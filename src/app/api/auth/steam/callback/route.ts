import { cookies } from "next/headers";
import { NextRequest, NextResponse } from "next/server";
import { createSteamSession, resolveSteamLoginRole, setSessionCookie, STEAM_STATE_COOKIE } from "@/lib/auth/session";
import { assertSteamOpenIdCallback, getAppOrigin, verifySteamOpenIdAssertion } from "@/lib/auth/steam-openid";
import { getRepository } from "@/lib/repositories/repository";
import { checkRateLimit, rateLimitKey, rateLimitResponse } from "@/lib/security/rate-limit";

export async function GET(request: NextRequest) {
  const rateLimit = checkRateLimit(rateLimitKey(request, "steam-auth-callback"), { limit: 20, windowMs: 60_000 });
  if (!rateLimit.ok) return rateLimitResponse(rateLimit.retryAfterSeconds);

  const requestUrl = new URL(request.url);
  const origin = getAppOrigin(requestUrl);
  const jar = await cookies();
  const expectedState = jar.get(STEAM_STATE_COOKIE)?.value;
  const actualState = requestUrl.searchParams.get("state");

  try {
    if (!expectedState || expectedState !== actualState) {
      throw new Error("Steam login state mismatch.");
    }

    const steamId64 = assertSteamOpenIdCallback(requestUrl.searchParams, origin);
    const isValid = await verifySteamOpenIdAssertion(requestUrl.searchParams);
    if (!isValid) {
      throw new Error("Steam OpenID assertion was rejected by Steam.");
    }

    const role = resolveSteamLoginRole(steamId64);
    const session = createSteamSession(steamId64, role);
    if (role === "SELLER") {
      await getRepository().upsertSteamSellerSession(session);
    }
    await setSessionCookie(session);
    jar.delete(STEAM_STATE_COOKIE);

    return NextResponse.redirect(new URL(role === "ADMIN" ? "/admin" : "/seller/setup?connected=steam", origin));
  } catch (error) {
    return NextResponse.redirect(
      new URL(`/seller/setup?error=${encodeURIComponent(error instanceof Error ? error.message : "Steam login failed")}`, origin),
    );
  }
}
