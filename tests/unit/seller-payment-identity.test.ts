import { describe, expect, it } from "vitest";
import { declareSellerUpi, getDemoStore, resetDemoStoreForTests } from "@/lib/demo-store";
import { decryptSellerUpi, encryptSellerUpi, validateSellerDataEncryptionKey } from "@/lib/security/sensitive-data";
import { maskUpi, validateSellerUpiDeclaration } from "@/lib/sellers/payment-identity";

const key = "000102030405060708090a0b0c0d0e0f101112131415161718191a1b1c1d1e1f";

describe("seller payment identity", () => {
  it("normalizes and masks a valid UPI declaration", () => {
    expect(validateSellerUpiDeclaration("  Sample.Skins@OKSBI ")).toEqual({
      upi: "sample.skins@oksbi",
      upiMasked: "mo***@oksbi",
    });
    expect(maskUpi("ab@upi")).toBe("ab***@upi");
  });

  it("rejects malformed UPI declarations", () => {
    expect(() => validateSellerUpiDeclaration("not-a-vpa")).toThrow();
  });

  it("round-trips encrypted UPI data without exposing plaintext in the ciphertext", () => {
    const encrypted = encryptSellerUpi("sample@oksbi", { SELLER_DATA_ENCRYPTION_KEY: key });
    expect(encrypted).toMatch(/^v1:/);
    expect(encrypted).not.toContain("sample");
    expect(decryptSellerUpi(encrypted, { SELLER_DATA_ENCRYPTION_KEY: key })).toBe("sample@oksbi");
    expect(validateSellerDataEncryptionKey(key)).toBe(true);
  });

  it("refuses ciphertext decryption with a different key and supports legacy seeded plaintext", () => {
    const encrypted = encryptSellerUpi("sample@oksbi", { SELLER_DATA_ENCRYPTION_KEY: key });
    expect(() => decryptSellerUpi(encrypted, { SELLER_DATA_ENCRYPTION_KEY: "f".repeat(64) })).toThrow(
      "could not be decrypted",
    );
    expect(decryptSellerUpi("legacy@upi", {})).toBe("legacy@upi");
  });

  it("updates the demo seller and audits only the masked declaration", () => {
    resetDemoStoreForTests();
    const seller = getDemoStore().sellers[0];
    expect(seller).toBeDefined();

    declareSellerUpi(seller!.id, { upi: "private.seller@upi", upiMasked: "pr***@upi" }, seller!.userId);
    const audit = getDemoStore().auditLogs[0];

    expect(seller).toMatchObject({ upiStatus: "UPI_DECLARED", upiFull: "private.seller@upi", upiMasked: "pr***@upi" });
    expect(audit.reason).toContain("pr***@upi");
    expect(audit.reason).not.toContain("private.seller@upi");
  });
});
