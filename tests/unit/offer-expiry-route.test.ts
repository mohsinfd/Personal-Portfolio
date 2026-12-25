import { describe, expect, it } from "vitest";
import { NextRequest } from "next/server";
import { GET } from "@/app/api/cron/offer-expiry/route";

describe("offer expiry route", () => {
  it("rejects requests without the configured cron bearer token", async () => {
    const previous = process.env.CRON_SECRET;
    process.env.CRON_SECRET = "offer-expiry-secret";

    const response = await GET(new NextRequest("https://example.com/api/cron/offer-expiry"));

    expect(response.status).toBe(401);
    await expect(response.json()).resolves.toEqual({ error: "Unauthorized." });
    if (previous === undefined) delete process.env.CRON_SECRET;
    else process.env.CRON_SECRET = previous;
  });
});
