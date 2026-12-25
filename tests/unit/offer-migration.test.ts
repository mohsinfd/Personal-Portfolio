import { readFile } from "node:fs/promises";
import { describe, expect, it } from "vitest";

const migrationPath = new URL("../../prisma/migrations/20260823213000_guarded_offer_negotiation/migration.sql", import.meta.url);
const seedPath = new URL("../../prisma/seed.ts", import.meta.url);

describe("offer migration and seed", () => {
  it("creates offer history, actor, deal-link, expiry, and active-thread constraints", async () => {
    const sql = await readFile(migrationPath, "utf8");

    expect(sql).toContain('CREATE TABLE "ListingOffer"');
    expect(sql).toContain('CREATE TABLE "ListingOfferEvent"');
    expect(sql).toContain("'ADMIN'");
    expect(sql).toContain("'OFFER_ACCEPT'");
    expect(sql).toContain('CREATE UNIQUE INDEX "ListingOffer_dealId_key"');
    expect(sql).toContain('CREATE INDEX "ListingOffer_status_expiresAt_idx"');
    expect(sql).toMatch(/CREATE UNIQUE INDEX "ListingOffer_active_buyer_listing_key"[\s\S]+WHERE "status" IN \('OPEN', 'AWAITING_BUYER', 'MANUAL_REVIEW'\)/);
    expect(sql).toContain('FOREIGN KEY ("dealId") REFERENCES "Deal"("id")');
    expect(sql).toContain('FOREIGN KEY ("actorUserId") REFERENCES "User"("id")');
  });

  it("seeds representative immutable offer history", async () => {
    const seed = await readFile(seedPath, "utf8");

    expect(seed).toContain("prisma.listingOffer.upsert");
    expect(seed).toContain('id: "offer-seed-expired"');
    expect(seed).toContain('type: "BUYER_SUBMITTED"');
    expect(seed).toContain('type: "OFFER_EXPIRED"');
  });
});
