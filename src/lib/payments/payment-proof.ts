import { z } from "zod";

const allowedProofMimeTypes = new Set(["image/jpeg", "image/png", "image/webp", "application/pdf"]);
const maxProofSizeBytes = 8 * 1024 * 1024;
const upiVpaPattern = /^[a-zA-Z0-9._-]{2,256}@[a-zA-Z][a-zA-Z0-9._-]{2,64}$/;
const paymentProofMimeSignatures = {
  "application/pdf": "PDF document",
  "image/jpeg": "JPEG image",
  "image/png": "PNG image",
  "image/webp": "WebP image",
} as const;

export type PaymentProofInput = {
  utr: string;
  amountInr: number;
  payerName?: string;
  payerUpi?: string;
  screenshot: {
    fileName: string;
    mimeType: string;
    sizeBytes: number;
    storageKey: string;
    sha256?: string;
  };
};

export type PaymentProofSubmission = PaymentProofInput & {
  validation: {
    utrFormat: "VALID";
    amountMatchesDeal: true;
    screenshotCaptured: true;
    payerUpiFormat: "VALID" | "NOT_PROVIDED";
    settlementAuthority: "SELLER_CONFIRMATION_REQUIRED";
  };
};

export type PaymentProofEvidenceMetadata = Omit<PaymentProofSubmission, "payerName" | "payerUpi" | "validation"> & {
  payerName: string | null;
  payerUpi: string | null;
  validation: PaymentProofSubmission["validation"];
  claimedAt: string;
};

const paymentProofSchema = z.object({
  utr: z
    .string()
    .trim()
    .min(12, "Enter the UPI UTR/RRN from the bank transaction.")
    .max(22, "UTR/RRN is too long.")
    .regex(/^[A-Z0-9]+$/i, "UTR/RRN can contain only letters and numbers."),
  amountInr: z.number().int().positive("Enter the paid amount in INR."),
  payerName: z.string().trim().max(80).optional(),
  payerUpi: z.string().trim().max(320).optional(),
  screenshot: z.object({
    fileName: z.string().trim().min(1, "Upload a payment screenshot or receipt."),
    mimeType: z.string().trim().min(1, "Payment proof file type is missing."),
    sizeBytes: z.number().int().positive("Payment proof file is empty.").max(maxProofSizeBytes, "Payment proof must be 8 MB or smaller."),
    storageKey: z.string().trim().min(1, "Payment proof storage key is missing."),
    sha256: z.string().trim().regex(/^[a-f0-9]{64}$/i, "Payment proof fingerprint is invalid.").optional(),
  }),
});

export function validatePaymentProofInput(input: PaymentProofInput, deal: { agreedPriceInr: number }): PaymentProofSubmission {
  const parsed = paymentProofSchema.parse({
    ...input,
    utr: normalizeUtr(input.utr),
    payerName: optionalText(input.payerName),
    payerUpi: optionalText(input.payerUpi),
  });

  if (!allowedProofMimeTypes.has(parsed.screenshot.mimeType)) {
    throw new Error("Upload a JPG, PNG, WebP, or PDF payment proof.");
  }

  if (parsed.amountInr !== deal.agreedPriceInr) {
    throw new Error(`Payment proof amount must match the deal price of INR ${deal.agreedPriceInr}.`);
  }

  if (parsed.payerUpi && !upiVpaPattern.test(parsed.payerUpi)) {
    throw new Error("Enter a valid payer UPI ID, or leave it blank.");
  }

  return {
    ...parsed,
    validation: {
      utrFormat: "VALID",
      amountMatchesDeal: true,
      screenshotCaptured: true,
      payerUpiFormat: parsed.payerUpi ? "VALID" : "NOT_PROVIDED",
      settlementAuthority: "SELLER_CONFIRMATION_REQUIRED",
    },
  };
}

export function assertPaymentProofFileSignature(body: ArrayBuffer, declaredMimeType: string) {
  if (!allowedProofMimeTypes.has(declaredMimeType)) {
    throw new Error("Upload a JPG, PNG, WebP, or PDF payment proof.");
  }

  const detectedMimeType = detectPaymentProofMimeType(body);
  if (!detectedMimeType) {
    throw new Error("Payment proof file does not match an allowed JPG, PNG, WebP, or PDF signature.");
  }

  const declared = declaredMimeType as keyof typeof paymentProofMimeSignatures;
  if (detectedMimeType !== declared) {
    throw new Error(
      `Payment proof file signature is ${paymentProofMimeSignatures[detectedMimeType]}, but the upload was declared as ${paymentProofMimeSignatures[declared]}.`,
    );
  }
}

export function detectPaymentProofMimeType(body: ArrayBuffer) {
  const bytes = new Uint8Array(body);

  if (bytes.length >= 4 && bytes[0] === 0x25 && bytes[1] === 0x50 && bytes[2] === 0x44 && bytes[3] === 0x46) {
    return "application/pdf" as const;
  }

  if (
    bytes.length >= 8 &&
    bytes[0] === 0x89 &&
    bytes[1] === 0x50 &&
    bytes[2] === 0x4e &&
    bytes[3] === 0x47 &&
    bytes[4] === 0x0d &&
    bytes[5] === 0x0a &&
    bytes[6] === 0x1a &&
    bytes[7] === 0x0a
  ) {
    return "image/png" as const;
  }

  if (bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) {
    return "image/jpeg" as const;
  }

  if (
    bytes.length >= 12 &&
    bytes[0] === 0x52 &&
    bytes[1] === 0x49 &&
    bytes[2] === 0x46 &&
    bytes[3] === 0x46 &&
    bytes[8] === 0x57 &&
    bytes[9] === 0x45 &&
    bytes[10] === 0x42 &&
    bytes[11] === 0x50
  ) {
    return "image/webp" as const;
  }

  return null;
}

export function buildPaymentProofEvidenceMetadata(proof: PaymentProofSubmission): PaymentProofEvidenceMetadata {
  return {
    ...proof,
    payerName: proof.payerName ?? null,
    payerUpi: proof.payerUpi ?? null,
    claimedAt: new Date().toISOString(),
  };
}

export function formatPaymentProofEvidence(metadata: unknown) {
  if (!isPaymentProofEvidenceMetadata(metadata)) {
    return typeof metadata === "string" ? metadata : JSON.stringify(metadata ?? {});
  }

  const payer = metadata.payerName ? `, payer ${metadata.payerName}` : "";
  const payerUpi = metadata.payerUpi ? ` (${metadata.payerUpi})` : "";
  const proofHash = metadata.screenshot.sha256 ? ` Proof hash ${metadata.screenshot.sha256.slice(0, 12)}.` : "";
  return `UTR ${metadata.utr}, amount INR ${metadata.amountInr}${payer}${payerUpi}.${proofHash} Seller confirmation still required.`;
}

export function evidenceMetadataHasUtr(metadata: unknown, utr: string) {
  return isPaymentProofEvidenceMetadata(metadata) && metadata.utr === normalizeUtr(utr);
}

export function evidenceMetadataHasScreenshotSha256(metadata: unknown, sha256?: string) {
  return Boolean(sha256 && isPaymentProofEvidenceMetadata(metadata) && metadata.screenshot.sha256?.toLowerCase() === sha256.toLowerCase());
}

export function normalizeUtr(value: string) {
  return value.replace(/[^a-zA-Z0-9]/g, "").toUpperCase();
}

function optionalText(value: string | undefined) {
  const text = value?.trim();
  return text ? text : undefined;
}

function isPaymentProofEvidenceMetadata(value: unknown): value is PaymentProofEvidenceMetadata {
  if (!value || typeof value !== "object") return false;
  const candidate = value as Partial<PaymentProofEvidenceMetadata>;
  return typeof candidate.utr === "string" && typeof candidate.amountInr === "number" && Boolean(candidate.screenshot);
}
