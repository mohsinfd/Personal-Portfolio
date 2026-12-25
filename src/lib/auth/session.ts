import { createHmac, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";
import type { UserRole } from "@/lib/domain";
import { assertSafeRuntimeConfiguration, getAppRuntimeMode, type RuntimeEnvironment } from "@/lib/runtime-config";

export const SESSION_COOKIE = "skinsherpa_session";
export const STEAM_STATE_COOKIE = "skinsherpa_steam_state";

export type SteamSession = {
  steamId64: string;
  displayName: string;
  profileUrl: string;
  role: UserRole;
  authSource: "steam-openid" | "demo";
  issuedAt: number;
};

const demoSteamId64 = "76561199000000002";

const maxAgeSeconds = 60 * 60 * 24 * 14;

export function getSessionSecret(env: RuntimeEnvironment = process.env) {
  assertSafeRuntimeConfiguration(env);
  const configured = env.APP_SESSION_SECRET?.trim();
  if (configured) return configured;
  if (getAppRuntimeMode(env) === "production") throw new Error("APP_SESSION_SECRET is required in production.");
  return "dev-only-change-before-production";
}

export function signSession(payload: SteamSession) {
  const encoded = Buffer.from(JSON.stringify(payload), "utf8").toString("base64url");
  const signature = createHmac("sha256", getSessionSecret()).update(encoded).digest("base64url");
  return `${encoded}.${signature}`;
}

export function verifySessionCookie(value?: string) {
  if (!value) return null;

  const [encoded, signature] = value.split(".");
  if (!encoded || !signature) return null;

  const expected = createHmac("sha256", getSessionSecret()).update(encoded).digest("base64url");
  const actualBuffer = Buffer.from(signature);
  const expectedBuffer = Buffer.from(expected);

  if (actualBuffer.length !== expectedBuffer.length || !timingSafeEqual(actualBuffer, expectedBuffer)) {
    return null;
  }

  try {
    const payload = JSON.parse(Buffer.from(encoded, "base64url").toString("utf8")) as SteamSession;
    if (!/^\d{17,25}$/.test(payload.steamId64)) return null;
    if (Date.now() - payload.issuedAt > maxAgeSeconds * 1000) return null;
    payload.authSource ??= payload.steamId64 === demoSteamId64 ? "demo" : "steam-openid";
    return payload;
  } catch {
    return null;
  }
}

export async function getCurrentSession() {
  const jar = await cookies();
  return verifySessionCookie(jar.get(SESSION_COOKIE)?.value);
}

export async function setSessionCookie(session: SteamSession) {
  const jar = await cookies();
  jar.set(SESSION_COOKIE, signSession(session), {
    httpOnly: true,
    maxAge: maxAgeSeconds,
    path: "/",
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
  });
}

export async function clearSessionCookie() {
  const jar = await cookies();
  jar.delete(SESSION_COOKIE);
}

export function createSteamSession(
  steamId64: string,
  role: UserRole = "SELLER",
  authSource: SteamSession["authSource"] = "steam-openid",
): SteamSession {
  return {
    steamId64,
    displayName: `Steam ${steamId64.slice(-4)}`,
    profileUrl: `https://steamcommunity.com/profiles/${steamId64}`,
    role,
    authSource,
    issuedAt: Date.now(),
  };
}

export function isDemoSteamSession(session: SteamSession) {
  return session.authSource === "demo" || session.steamId64 === demoSteamId64;
}

export function getAdminSteamIds() {
  return new Set(
    (process.env.ADMIN_STEAM_IDS ?? "")
      .split(",")
      .map((id) => id.trim())
      .filter(Boolean),
  );
}

export function resolveSteamLoginRole(steamId64: string): UserRole {
  return getAdminSteamIds().has(steamId64) ? "ADMIN" : "SELLER";
}

export function isAdminSession(session: SteamSession | null | undefined) {
  return Boolean(session && session.role === "ADMIN");
}

export async function getCurrentAdminSession() {
  const session = await getCurrentSession();
  return isAdminSession(session) ? session : null;
}

export async function requireAdminSession() {
  const session = await getCurrentAdminSession();
  if (!session) {
    throw new Error("Admin access is required.");
  }
  return session;
}
