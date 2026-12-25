import { NextRequest, NextResponse } from "next/server";
import { createSteamSession, setSessionCookie } from "@/lib/auth/session";
import { getAppOrigin } from "@/lib/auth/steam-openid";
import { checkRateLimit, rateLimitKey, rateLimitResponse } from "@/lib/security/rate-limit";
import { isDemoAdminLoginEnabled } from "@/lib/runtime-config";

export async function GET(request: NextRequest) {
  const rateLimit = checkRateLimit(rateLimitKey(request, "demo-admin-login"), { limit: 20, windowMs: 60_000 });
  if (!rateLimit.ok) return rateLimitResponse(rateLimit.retryAfterSeconds);

  const origin = getAppOrigin(new URL(request.url));
  if (!isDemoAdminLoginEnabled()) {
    return NextResponse.json({ error: "Demo admin login is disabled." }, { status: 403 });
  }

  const session = createSteamSession("76561199000000003", "ADMIN", "demo");
  session.displayName = "SkinSherpa Ops";
  await setSessionCookie(session);

  return NextResponse.redirect(new URL("/admin", origin));
}
