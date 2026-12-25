import { describe, expect, it } from "vitest";
import { getSessionSecret } from "@/lib/auth/session";
import {
  assertSafeRuntimeConfiguration,
  getAppRuntimeMode,
  getProductionRuntimeErrors,
  isDemoAdminLoginEnabled,
  isDemoSteamLoginEnabled,
} from "@/lib/runtime-config";

const safeProductionEnv = {
  APP_RUNTIME_MODE: "production",
  APP_SESSION_SECRET: "a-production-session-secret-longer-than-32-characters",
  DATABASE_URL: "postgresql://example.invalid/skinsherpa",
  SELLER_DATA_ENCRYPTION_KEY: "000102030405060708090a0b0c0d0e0f101112131415161718191a1b1c1d1e1f",
  USE_DEMO_STORE: "false",
};

describe("runtime configuration", () => {
  it("preserves zero-config local demo behavior", () => {
    expect(getAppRuntimeMode({ NODE_ENV: "development" })).toBe("local-demo");
    expect(getSessionSecret({ NODE_ENV: "development" })).toBe("dev-only-change-before-production");
    expect(isDemoSteamLoginEnabled({ NODE_ENV: "development" })).toBe(true);
  });

  it("fails closed when production storage or session configuration is unsafe", () => {
    const env = {
      APP_RUNTIME_MODE: "production",
      APP_SESSION_SECRET: "dev-only-change-before-production",
      ENABLE_DEMO_ADMIN_LOGIN: "true",
      USE_DEMO_STORE: "true",
    };

    expect(getProductionRuntimeErrors(env)).toEqual(expect.arrayContaining([
      "DATABASE_URL is required.",
      "USE_DEMO_STORE cannot be true.",
      "APP_SESSION_SECRET must be at least 32 non-placeholder characters.",
      "SELLER_DATA_ENCRYPTION_KEY must decode to exactly 32 bytes.",
      "ENABLE_DEMO_ADMIN_LOGIN cannot be true.",
    ]));
    expect(() => assertSafeRuntimeConfiguration(env)).toThrow(/Unsafe SkinSherpa production configuration/);
  });

  it("recognizes Vercel production and refuses demo-login override flags", () => {
    const env = { ...safeProductionEnv, VERCEL_ENV: "production", ENABLE_DEMO_STEAM_LOGIN: "true", ENABLE_DEMO_ADMIN_LOGIN: "true" };
    expect(getAppRuntimeMode(env)).toBe("production");
    expect(isDemoSteamLoginEnabled(env)).toBe(false);
    expect(isDemoAdminLoginEnabled(env)).toBe(false);
  });

  it("accepts an explicit safe production core configuration", () => {
    expect(() => assertSafeRuntimeConfiguration(safeProductionEnv)).not.toThrow();
    expect(getSessionSecret(safeProductionEnv)).toBe(safeProductionEnv.APP_SESSION_SECRET);
  });
});
