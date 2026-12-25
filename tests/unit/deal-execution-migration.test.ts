import { readFile } from "node:fs/promises";
import { describe, expect, it } from "vitest";

const migrationPath = new URL("../../prisma/migrations/20260824113000_guarded_deal_execution/migration.sql", import.meta.url);
const seedPath = new URL("../../prisma/seed.ts", import.meta.url);

async function readMigration() {
  return (await readFile(migrationPath, "utf8")).replaceAll("\r\n", "\n");
}

describe("guarded deal execution migration and seed", () => {
  it("adds reservation, exact handoff, rollback, and reconciliation indexes", async () => {
    const sql = await readMigration();

    expect(sql).toContain("'RESERVED'");
    expect(sql).toContain("'CLOSED_LISTING_RESERVED'");
    expect(sql).toContain('ADD COLUMN "expectedAssetId" TEXT');
    expect(sql).toContain('ALTER COLUMN "expectedAssetId" SET NOT NULL');
    expect(sql).toContain('ADD COLUMN "tradeOfferId" TEXT');
    expect(sql).toContain('ADD COLUMN "rollbackReportedAt" TIMESTAMP(3)');
    expect(sql).toContain('CREATE UNIQUE INDEX "Listing_reservedByDealId_key"');
    expect(sql).toMatch(/CREATE UNIQUE INDEX "Deal_active_listing_key"[\s\S]+WHERE "status" NOT IN \('FINALIZED', 'CANCELLED'\)/);
    expect(sql).toContain('CREATE INDEX "Deal_status_reservationExpiresAt_idx"');
  });

  it("repairs competing legacy rooms before assigning one reservation winner", async () => {
    const sql = await readMigration();

    expect(sql).toContain("ROW_NUMBER() OVER");
    expect(sql).toContain("MIGRATION_CONFLICT_CANCELLED");
    expect(sql).toContain("reservation_rank > 1");
    expect(sql).toContain('SET\n  "status" = \'CANCELLED\'');
    expect(sql).toContain("SELECT DISTINCT ON (deal.\"listingId\")");
  });

  it("seeds live rooms with an explicit listing reservation", async () => {
    const seed = await readFile(seedPath, "utf8");
    expect(seed).toContain('status: "RESERVED"');
    expect(seed).toContain("reservedByDealId: seededDeal.id");
    expect(seed).toContain("reservationExpiresAt: seededDeal.reservationExpiresAt");
  });
});
