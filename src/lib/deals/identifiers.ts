import { randomBytes, randomUUID } from "node:crypto";

const publicCodeAlphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

export function createDealId() {
  return randomUUID();
}

export function createDealPublicCode() {
  const suffix = Array.from(randomBytes(8), (byte) => publicCodeAlphabet[byte % publicCodeAlphabet.length]).join("");
  return `SS-IND-${suffix}`;
}
