import { NextRequest, NextResponse } from "next/server";
import { clearSessionCookie } from "@/lib/auth/session";
import { getAppOrigin } from "@/lib/auth/steam-openid";

export async function POST(request: NextRequest) {
  const origin = getAppOrigin(new URL(request.url));
  await clearSessionCookie();
  return NextResponse.redirect(new URL("/seller/setup?signedOut=1", origin));
}

export async function GET(request: NextRequest) {
  return POST(request);
}
