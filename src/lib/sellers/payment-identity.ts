import { z } from "zod";

const upiVpaPattern = /^[a-zA-Z0-9._-]{2,256}@[a-zA-Z][a-zA-Z0-9._-]{2,64}$/;

const sellerUpiSchema = z
  .string()
  .trim()
  .min(1, "Enter the UPI ID that will receive payment.")
  .max(320, "UPI ID is too long.")
  .regex(upiVpaPattern, "Enter a valid UPI ID, such as seller@bank.");

export type SellerUpiDeclaration = {
  upi: string;
  upiMasked: string;
};

export function validateSellerUpiDeclaration(input: string): SellerUpiDeclaration {
  const upi = sellerUpiSchema.parse(input).toLocaleLowerCase("en-IN");
  return { upi, upiMasked: maskUpi(upi) };
}

export function maskUpi(upi: string) {
  const separator = upi.lastIndexOf("@");
  if (separator < 1) return "Not declared";
  const localPart = upi.slice(0, separator);
  const handle = upi.slice(separator + 1);
  const visible = localPart.slice(0, Math.min(2, localPart.length));
  return `${visible}***@${handle}`;
}
