export type AppRuntimeMode = "local-demo" | "production";
export type RuntimeEnvironment = Readonly<Record<string, string | undefined>>;

const placeholderPattern = /replace|change-before-production|dev-only|placeholder/i;

export function getAppRuntimeMode(env: RuntimeEnvironment = process.env): AppRuntimeMode {
  if (env.APP_RUNTIME_MODE === "production" || env.VERCEL_ENV === "production") return "production";
  return "local-demo";
}

export function getProductionRuntimeErrors(env: RuntimeEnvironment = process.env) {
  if (getAppRuntimeMode(env) !== "production") return [];

  const errors: string[] = [];
  const sessionSecret = env.APP_SESSION_SECRET?.trim() ?? "";
  if (!env.DATABASE_URL?.trim()) errors.push("DATABASE_URL is required.");
  if (env.USE_DEMO_STORE === "true") errors.push("USE_DEMO_STORE cannot be true.");
  if (sessionSecret.length < 32 || placeholderPattern.test(sessionSecret)) {
    errors.push("APP_SESSION_SECRET must be at least 32 non-placeholder characters.");
  }
  if (!validateSellerDataEncryptionKey(env.SELLER_DATA_ENCRYPTION_KEY)) {
    errors.push("SELLER_DATA_ENCRYPTION_KEY must decode to exactly 32 bytes.");
  }
  if (env.ENABLE_DEMO_STEAM_LOGIN === "true") errors.push("ENABLE_DEMO_STEAM_LOGIN cannot be true.");
  if (env.ENABLE_DEMO_ADMIN_LOGIN === "true") errors.push("ENABLE_DEMO_ADMIN_LOGIN cannot be true.");
  return errors;
}

export function assertSafeRuntimeConfiguration(env: RuntimeEnvironment = process.env) {
  const errors = getProductionRuntimeErrors(env);
  if (errors.length > 0) {
    throw new Error(`Unsafe SkinSherpa production configuration: ${errors.join(" ")}`);
  }
}

export function isDemoSteamLoginEnabled(env: RuntimeEnvironment = process.env) {
  if (getAppRuntimeMode(env) === "production") return false;
  return env.NODE_ENV !== "production" || env.ENABLE_DEMO_STEAM_LOGIN === "true";
}

export function isDemoAdminLoginEnabled(env: RuntimeEnvironment = process.env) {
  if (getAppRuntimeMode(env) === "production") return false;
  return env.NODE_ENV !== "production" || env.ENABLE_DEMO_ADMIN_LOGIN === "true";
}
import { validateSellerDataEncryptionKey } from "@/lib/security/sensitive-data";
