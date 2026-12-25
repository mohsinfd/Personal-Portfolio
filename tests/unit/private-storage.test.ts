import { mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { LocalPrivateEvidenceStorage, VercelBlobPrivateEvidenceStorage } from "../../src/lib/storage/private-storage";

let tempDir: string | undefined;

afterEach(async () => {
  if (tempDir) {
    await rm(tempDir, { recursive: true, force: true });
    tempDir = undefined;
  }
});

describe("local private evidence storage", () => {
  it("writes uploaded evidence under the configured private directory", async () => {
    tempDir = await mkdtemp(path.join(tmpdir(), "skinsherpa-evidence-"));
    const storage = new LocalPrivateEvidenceStorage(tempDir);
    const body = new TextEncoder().encode("proof").buffer;

    const result = await storage.putEvidence({
      dealId: "deal/demo",
      fileName: "../receipt.png",
      mimeType: "image/png",
      sizeBytes: 5,
      body,
    });

    expect(result.storageKey).toContain("local-private/deal_demo/");
    expect(result.storageKey).toContain("receipt.png");

    const relativePath = result.storageKey.replace(/^local-private\//, "");
    await expect(readFile(path.join(tempDir, relativePath), "utf8")).resolves.toBe("proof");

    const readBack = await storage.readEvidence(result.storageKey);
    expect(readBack).not.toBeNull();
    expect(readBack?.mimeType).toBe("image/png");
    expect(new TextDecoder().decode(readBack!.body)).toBe("proof");

    await storage.deleteEvidence(result.storageKey);
    await expect(readFile(path.join(tempDir, relativePath), "utf8")).rejects.toMatchObject({ code: "ENOENT" });
  });

  it("returns admin-gated private evidence URLs without path segments", async () => {
    const storage = new LocalPrivateEvidenceStorage();

    await expect(storage.getSignedReadUrl("local-private/deal/receipt.png", 300)).resolves.toBe(
      "/api/private-evidence?key=local-private%2Fdeal%2Freceipt.png",
    );
  });

  it("rejects local storage keys that escape the evidence root", async () => {
    tempDir = await mkdtemp(path.join(tmpdir(), "skinsherpa-evidence-"));
    const storage = new LocalPrivateEvidenceStorage(tempDir);

    await expect(storage.readEvidence("local-private/../secret.png")).rejects.toThrow("Invalid private evidence storage key.");
  });
});

describe("Vercel Blob private evidence storage", () => {
  it("returns an admin-gated application URL for private blobs", async () => {
    const storage = new VercelBlobPrivateEvidenceStorage();
    const key = "vercel-blob-private/skinsherpa/evidence/deal-id/proof.png";

    await expect(storage.getSignedReadUrl(key, 300)).resolves.toBe(
      "/api/private-evidence?key=vercel-blob-private%2Fskinsherpa%2Fevidence%2Fdeal-id%2Fproof.png",
    );
  });

  it("rejects blob keys outside the private evidence prefix", async () => {
    const storage = new VercelBlobPrivateEvidenceStorage();

    await expect(storage.readEvidence("vercel-blob-private/skinsherpa/evidence/../secret.png")).rejects.toThrow(
      "Invalid private evidence storage key.",
    );
  });
});
