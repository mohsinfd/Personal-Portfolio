import { describe, expect, it } from "vitest";
import { getAdminFilters } from "../../src/lib/admin/filters";
import { adminRowsToCsv, buildAdminExportRows, getAdminExportFileName } from "../../src/lib/admin/export";
import { demoRepository } from "../../src/lib/repositories/demo-repository";
import { resetDemoStoreForTests } from "../../src/lib/demo-store";

describe("admin exports", () => {
  it("exports a filtered seller queue to CSV", async () => {
    resetDemoStoreForTests();
    const snapshot = await demoRepository.getAdminSnapshot();
    const rows = buildAdminExportRows(snapshot, getAdminFilters({ queue: "sellers", q: "rohan" }));
    const csv = adminRowsToCsv(rows);

    expect(rows).toHaveLength(1);
    expect(csv).toContain("displayName");
    expect(csv).toContain("RohanSkins");
  });

  it("quotes CSV cells containing punctuation", () => {
    expect(adminRowsToCsv([{ note: "needs, review", quote: 'say "yes"' }])).toBe('note,quote\n"needs, review","say ""yes"""');
  });

  it("defaults all-queue exports to alerts filenames", () => {
    expect(getAdminExportFileName("all", new Date("2026-05-26T00:00:00.000Z"))).toBe("skinsherpa-alerts-2026-05-26.csv");
  });
});
