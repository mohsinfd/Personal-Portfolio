import { createCipheriv, createDecipheriv, randomBytes } from "node:crypto";
import type { RuntimeEnvironment } from "@/lib/runtime-config";

const encryptionVersion = "v1";
const encryptionAad = Buffer.from("skinsherpa:seller-upi:v1", "utf8");

export function encryptSellerUpi(value: string, env: RuntimeEnvironment = process.env) {
  const key = getSellerDataEncryptionKey(env);
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", key, iv);
  cipher.setAAD(encryptionAad);
  const ciphertext = Buffer.concat([cipher.update(value, "utf8"), cipher.final()]);
  const authTag = cipher.getAuthTag();
  return [encryptionVersion, iv.toString("base64url"), authTag.toString("base64url"), ciphertext.toString("base64url")].join(":");
}

export function decryptSellerUpi(value: string, env: RuntimeEnvironment = process.env) {
  if (!value.startsWith(`${encryptionVersion}:`)) return value;

  const [, encodedIv, encodedAuthTag, encodedCiphertext, extra] = value.split(":");
  if (!encodedIv || !encodedAuthTag || !encodedCiphertext || extra) {
    throw new Error("Seller UPI ciphertext is malformed.");
  }

  try {
    const decipher = createDecipheriv("aes-256-gcm", getSellerDataEncryptionKey(env), Buffer.from(encodedIv, "base64url"));
    decipher.setAAD(encryptionAad);
    decipher.setAuthTag(Buffer.from(encodedAuthTag, "base64url"));
    return Buffer.concat([
      decipher.update(Buffer.from(encodedCiphertext, "base64url")),
      decipher.final(),
    ]).toString("utf8");
  } catch {
    throw new Error("Seller UPI ciphertext could not be decrypted with the configured key.");
  }
}

export function validateSellerDataEncryptionKey(value: string | undefined) {
  try {
    parseEncryptionKey(value);
    return true;
  } catch {
    return false;
  }
}

function getSellerDataEncryptionKey(env: RuntimeEnvironment) {
  return parseEncryptionKey(env.SELLER_DATA_ENCRYPTION_KEY);
}

function parseEncryptionKey(value: string | undefined) {
  const configured = value?.trim();
  if (!configured) {
    throw new Error("SELLER_DATA_ENCRYPTION_KEY is required to protect seller payment identity data.");
  }

  const key = /^[a-f0-9]{64}$/i.test(configured)
    ? Buffer.from(configured, "hex")
    : Buffer.from(configured, "base64");
  if (key.length !== 32) {
    throw new Error("SELLER_DATA_ENCRYPTION_KEY must decode to exactly 32 bytes.");
  }
  return key;
}
