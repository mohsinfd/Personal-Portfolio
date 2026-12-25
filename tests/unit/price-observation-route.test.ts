import { afterEach, describe, expect, it } from "vitest";
import { NextRequest } from "next/server";
import { GET } from "@/app/api/cron/price-observations/route";

const originalDatabaseUrl = process.env.DATABASE_URL;
const originalDemoStore = process.env.USE_DEMO_STORE;
const originalCronSecret = process.env.CRON_SECRET;

describe("price observation cron route", () => {
  afterEach(() => {
    restore("DATABASE_URL", originalDatabaseUrl);
    restore("USE_DEMO_STORE", originalDemoStore);
    restore("CRON_SECRET", originalCronSecret);
  });

  it("refuses to sync against the demo repository", async () => {
    delete process.env.CRON_SECRET;
    process.env.DATABASE_URL = "postgresql://example";
    process.env.USE_DEMO_STORE = "true";

    const response = await GET(new NextRequest("http://localhost/api/cron/price-observations"));

    expect(response.status).toBe(503);
    await expect(response.json()).resolves.toEqual({
      ok: false,
      error: "Price synchronization requires DATABASE_URL with USE_DEMO_STORE=false.",
    });
  });
});

function restore(key: string, value: string | undefined) {
  if (value === undefined) delete process.env[key];
  else process.env[key] = value;
}
