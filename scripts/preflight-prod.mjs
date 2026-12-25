import { existsSync, readFileSync } from "node:fs";

const options = parseArgs(process.argv.slice(2));
if (options.envFile) {
  loadEnvFile(options.envFile);
}

const errors = [];
const warnings = [];

requirePresent("DATABASE_URL", "Production needs a PostgreSQL database.");
requirePresent("APP_RUNTIME_MODE", "Set APP_RUNTIME_MODE=production for a production deployment.");
requirePresent("APP_URL", "Set this to the deployed HTTPS origin.");
requirePresent("APP_SESSION_SECRET", "Signed Steam sessions require a strong secret.");
requirePresent("SELLER_DATA_ENCRYPTION_KEY", "Seller UPI declarations must be encrypted at rest.");
requirePresent("ADMIN_STEAM_IDS", "Admin SteamID64 allowlist cannot be empty.");
requirePresent("CRON_SECRET", "Vercel cron route uses Authorization: Bearer $CRON_SECRET.");

if (env("USE_DEMO_STORE") === "true") {
  errors.push("USE_DEMO_STORE must be false for production.");
}

if (env("APP_RUNTIME_MODE") !== "production") {
  errors.push("APP_RUNTIME_MODE must be production.");
}

if (env("ENABLE_DEMO_STEAM_LOGIN") === "true") {
  errors.push("ENABLE_DEMO_STEAM_LOGIN must be false for production.");
}

if (env("ENABLE_DEMO_ADMIN_LOGIN") === "true") {
  errors.push("ENABLE_DEMO_ADMIN_LOGIN must be false for production.");
}

const appUrl = env("APP_URL");
if (appUrl && !appUrl.startsWith("https://")) {
  errors.push("APP_URL must be an HTTPS URL in production.");
}
if (appUrl && /localhost|127\.0\.0\.1|0\.0\.0\.0/.test(appUrl)) {
  errors.push("APP_URL cannot point to localhost in production.");
}

const sessionSecret = env("APP_SESSION_SECRET");
if (isPlaceholder(sessionSecret) || sessionSecret.length < 32) {
  errors.push("APP_SESSION_SECRET must be at least 32 characters and not a placeholder.");
}

const cronSecret = env("CRON_SECRET");
if (isPlaceholder(cronSecret) || cronSecret.length < 24) {
  errors.push("CRON_SECRET must be at least 24 characters and not a placeholder.");
}

const sellerEncryptionKey = env("SELLER_DATA_ENCRYPTION_KEY");
if (!isValidEncryptionKey(sellerEncryptionKey)) {
  errors.push("SELLER_DATA_ENCRYPTION_KEY must be a 32-byte base64 value or 64-character hex value.");
}

const adminSteamIds = env("ADMIN_STEAM_IDS")
  .split(",")
  .map((id) => id.trim())
  .filter(Boolean);
if (adminSteamIds.length === 0) {
  errors.push("ADMIN_STEAM_IDS must include at least one SteamID64.");
}
if (adminSteamIds.some((id) => !/^\d{17,25}$/.test(id))) {
  errors.push("ADMIN_STEAM_IDS contains a value that is not a SteamID64.");
}

const evidenceStorage = env("PRIVATE_EVIDENCE_STORAGE") || "local";
if (evidenceStorage === "mock") {
  warnings.push("PRIVATE_EVIDENCE_STORAGE=mock stores metadata only; use managed private storage before real payments.");
}
if (evidenceStorage === "local") {
  warnings.push("PRIVATE_EVIDENCE_STORAGE=local is not durable on serverless deployments; replace with managed private object storage.");
}
if (evidenceStorage === "vercel-blob" && !env("BLOB_READ_WRITE_TOKEN") && !env("BLOB_STORE_ID")) {
  errors.push("PRIVATE_EVIDENCE_STORAGE=vercel-blob requires BLOB_READ_WRITE_TOKEN or a Vercel BLOB_STORE_ID integration.");
}
if (!["mock", "local", "vercel-blob"].includes(evidenceStorage)) {
  errors.push("PRIVATE_EVIDENCE_STORAGE must be mock, local, or vercel-blob.");
}

if (env("ENABLE_PARTNER_ESCROW") === "true") {
  warnings.push("ENABLE_PARTNER_ESCROW=true requires a reviewed settlement provider implementation and legal approval.");
}

printResult();
process.exit(errors.length > 0 ? 1 : 0);

function parseArgs(args) {
  const envFileArg = args.find((arg) => arg.startsWith("--env-file="));
  return {
    envFile: args.includes("--no-env-file") ? null : envFileArg?.slice("--env-file=".length) || ".env",
  };
}

function loadEnvFile(path) {
  if (!existsSync(path)) return;

  const lines = readFileSync(path, "utf8").split(/\r?\n/);
  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;

    const separatorIndex = trimmed.indexOf("=");
    if (separatorIndex === -1) continue;

    const key = trimmed.slice(0, separatorIndex).trim();
    const value = unquote(trimmed.slice(separatorIndex + 1).trim());
    if (!process.env[key]) {
      process.env[key] = value;
    }
  }
}

function requirePresent(key, message) {
  if (!env(key)) {
    errors.push(`${key} is required. ${message}`);
  }
}

function env(key) {
  return process.env[key]?.trim() ?? "";
}

function isPlaceholder(value) {
  return !value || /replace|change-before-production|dev-only|placeholder/i.test(value);
}

function isValidEncryptionKey(value) {
  if (isPlaceholder(value)) return false;
  if (/^[a-f0-9]{64}$/i.test(value)) return true;
  try {
    return Buffer.from(value, "base64").length === 32;
  } catch {
    return false;
  }
}

function unquote(value) {
  if ((value.startsWith('"') && value.endsWith('"')) || (value.startsWith("'") && value.endsWith("'"))) {
    return value.slice(1, -1);
  }
  return value;
}

function printResult() {
  console.log("SkinSherpa production preflight");
  if (errors.length === 0) {
    console.log("OK: no blocking production configuration issues found.");
  } else {
    console.error(`FAILED: ${errors.length} blocking issue${errors.length === 1 ? "" : "s"} found.`);
    for (const error of errors) {
      console.error(`- ${error}`);
    }
  }

  if (warnings.length > 0) {
    console.warn(`WARN: ${warnings.length} follow-up${warnings.length === 1 ? "" : "s"} found.`);
    for (const warning of warnings) {
      console.warn(`- ${warning}`);
    }
  }
}
