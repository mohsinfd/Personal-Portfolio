import { describe, expect, it } from "vitest";
import { NextRequest } from "next/server";
import { authorizeCronRequest } from "../../src/lib/security/cron-auth";

describe("cron authorization", () => {
  it("allows local development when no cron secret is configured", () => {
    const previousSecret = process.env.CRON_SECRET;
    const previousNodeEnv = process.env.NODE_ENV;
    delete process.env.CRON_SECRET;
    setNodeEnvForTest("development");

    expect(authorizeCronRequest(new NextRequest("http://localhost/api/cron/test"))).toBeNull();

    restoreEnv("CRON_SECRET", previousSecret);
    restoreEnv("NODE_ENV", previousNodeEnv);
  });

  it("rejects production when the cron secret is missing", async () => {
    const previousSecret = process.env.CRON_SECRET;
    const previousNodeEnv = process.env.NODE_ENV;
    delete process.env.CRON_SECRET;
    setNodeEnvForTest("production");

    const response = authorizeCronRequest(new NextRequest("https://example.com/api/cron/test"));

    expect(response?.status).toBe(500);
    await expect(response?.json()).resolves.toEqual({ error: "CRON_SECRET is not configured." });

    restoreEnv("CRON_SECRET", previousSecret);
    restoreEnv("NODE_ENV", previousNodeEnv);
  });

  it("requires the configured bearer token", async () => {
    const previousSecret = process.env.CRON_SECRET;
    process.env.CRON_SECRET = "secret-token";

    const rejected = authorizeCronRequest(new NextRequest("https://example.com/api/cron/test"));
    const accepted = authorizeCronRequest(
      new NextRequest("https://example.com/api/cron/test", {
        headers: { authorization: "Bearer secret-token" },
      }),
    );

    expect(rejected?.status).toBe(401);
    await expect(rejected?.json()).resolves.toEqual({ error: "Unauthorized." });
    expect(accepted).toBeNull();

    restoreEnv("CRON_SECRET", previousSecret);
  });
});

function restoreEnv(key: string, value: string | undefined) {
  if (value === undefined) {
    delete process.env[key];
    return;
  }
  process.env[key] = value;
}

function setNodeEnvForTest(value: string) {
  (process.env as Record<string, string>).NODE_ENV = value;
}
