import { describe, expect, it } from "vitest";
import {
  assertPaymentProofFileSignature,
  detectPaymentProofMimeType,
  evidenceMetadataHasScreenshotSha256,
  formatPaymentProofEvidence,
  validatePaymentProofInput,
} from "../../src/lib/payments/payment-proof";

const baseProof = {
  utr: "6128-4599-0123",
  amountInr: 8500,
  payerName: "Aarav",
  payerUpi: "aarav@okhdfcbank",
  screenshot: {
    fileName: "receipt.png",
    mimeType: "image/png",
    sizeBytes: 120_000,
    storageKey: "mock-private/deal-demo-live/receipt.png",
    sha256: "a".repeat(64),
  },
};

describe("payment proof validation", () => {
  it("normalizes UTR and accepts matching payment proof", () => {
    const proof = validatePaymentProofInput(baseProof, { agreedPriceInr: 8500 });

    expect(proof.utr).toBe("612845990123");
    expect(proof.validation.amountMatchesDeal).toBe(true);
    expect(proof.validation.settlementAuthority).toBe("SELLER_CONFIRMATION_REQUIRED");
  });

  it("rejects amount mismatch", () => {
    expect(() =>
      validatePaymentProofInput(
        {
          ...baseProof,
          amountInr: 8400,
        },
        { agreedPriceInr: 8500 },
      ),
    ).toThrow("Payment proof amount must match the deal price");
  });

  it("rejects unsupported proof files", () => {
    expect(() =>
      validatePaymentProofInput(
        {
          ...baseProof,
          screenshot: {
            ...baseProof.screenshot,
            mimeType: "text/plain",
          },
        },
        { agreedPriceInr: 8500 },
      ),
    ).toThrow("Upload a JPG, PNG, WebP, or PDF payment proof.");
  });

  it("formats structured evidence for review", () => {
    expect(
      formatPaymentProofEvidence({
        ...validatePaymentProofInput(baseProof, { agreedPriceInr: 8500 }),
        claimedAt: "2026-05-20T00:00:00.000Z",
      }),
    ).toContain("Seller confirmation still required");
  });

  it("tracks screenshot fingerprints for duplicate proof detection", () => {
    const proof = validatePaymentProofInput(baseProof, { agreedPriceInr: 8500 });

    expect(proof.screenshot.sha256).toBe("a".repeat(64));
    expect(evidenceMetadataHasScreenshotSha256({ ...proof, claimedAt: "2026-05-20T00:00:00.000Z" }, "A".repeat(64))).toBe(true);
  });

  it("detects supported payment proof file signatures", () => {
    expect(detectPaymentProofMimeType(bytes([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))).toBe("image/png");
    expect(detectPaymentProofMimeType(bytes([0xff, 0xd8, 0xff, 0xdb]))).toBe("image/jpeg");
    expect(detectPaymentProofMimeType(bytes([0x25, 0x50, 0x44, 0x46, 0x2d]))).toBe("application/pdf");
    expect(
      detectPaymentProofMimeType(bytes([0x52, 0x49, 0x46, 0x46, 0x01, 0x00, 0x00, 0x00, 0x57, 0x45, 0x42, 0x50])),
    ).toBe("image/webp");
  });

  it("rejects proof files whose signature does not match the declared MIME type", () => {
    expect(() => assertPaymentProofFileSignature(bytes([0x25, 0x50, 0x44, 0x46]), "image/png")).toThrow(
      "Payment proof file signature is PDF document",
    );
    expect(() => assertPaymentProofFileSignature(bytes([0x48, 0x54, 0x4d, 0x4c]), "image/png")).toThrow(
      "Payment proof file does not match an allowed",
    );
  });
});

function bytes(values: number[]) {
  return new Uint8Array(values).buffer;
}
