import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { NextRequest } from "next/server";
import { GET } from "@/app/api/cron/shortlist-alerts/route";
import { getDemoStore, resetDemoStoreForTests } from "@/lib/demo-store";

const originalCronSecret = process.env.CRON_SECRET;
const originalUseDemoStore = process.env.USE_DEMO_STORE;

describe("shortlist alert cron route", () => {
  beforeEach(() => {
    process.env.CRON_SECRET = "shortlist-secret";
    process.env.USE_DEMO_STORE = "true";
    resetDemoStoreForTests();
  });

  afterEach(() => {
    restore("CRON_SECRET", originalCronSecret);
    restore("USE_DEMO_STORE", originalUseDemoStore);
  });

  it("requires the cron bearer token", async () => {
    const response = await GET(new NextRequest("http://localhost/api/cron/shortlist-alerts"));
    expect(response.status).toBe(401);
  });

  it("reports created shortlist alerts", async () => {
    getDemoStore().listings[0].askingPriceInr = 7_500;
    const response = await GET(new NextRequest("http://localhost/api/cron/shortlist-alerts", {
      headers: { authorization: "Bearer shortlist-secret" },
    }));

    expect(response.status).toBe(200);
    await expect(response.json()).resolves.toMatchObject({
      ok: true,
      scannedEntries: 1,
      createdAlerts: 1,
      unchangedEntries: 0,
    });
  });
});

function restore(key: string, value: string | undefined) {
  if (value === undefined) delete process.env[key];
  else process.env[key] = value;
}
