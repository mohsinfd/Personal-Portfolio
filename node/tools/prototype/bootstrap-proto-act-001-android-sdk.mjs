#!/usr/bin/env node

import { spawnSync } from "node:child_process";
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const repoRoot = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  "..",
  "..",
);
const lockPath = path.join(
  repoRoot,
  "config",
  "toolchains",
  "prototype-android-sdk-lock.json",
);
const policyPath = path.join(
  repoRoot,
  "qa",
  "governance",
  "prototype-policy.json",
);
const exceptionsPath = path.join(repoRoot, "compliance", "exceptions.yaml");
const toolchainManifestPath = path.join(
  repoRoot,
  "config",
  "toolchains",
  "toolchain-manifest.json",
);
const licenseTextPath = path.join(
  repoRoot,
  "qa",
  "evidence",
  "SOLO-D0-POLICY-AMENDMENT-001",
  "android-sdk-license.txt",
);
const localRoot = path.join(repoRoot, ".local", "proto-act-001");
const sha256 = (value) =>
  crypto.createHash("sha256").update(value).digest("hex");
const sha1 = (value) =>
  crypto.createHash("sha1").update(value).digest("hex");
const fileSha256 = (file) => sha256(fs.readFileSync(file));

function fail(message) {
  throw new Error(message);
}

function parseArgs(argv) {
  const options = {
    mode: "verify-lock",
    host:
      process.platform === "win32"
        ? "windows-x64"
        : process.platform === "linux"
          ? "linux-x64"
          : null,
    artifactDir: null,
    snapshot: null,
    acceptLicense: false,
    acceptanceEvidence: null,
  };
  for (let index = 0; index < argv.length; index += 1) {
    const argument = argv[index];
    if (argument === "--mode") options.mode = argv[++index];
    else if (argument === "--host") options.host = argv[++index];
    else if (argument === "--artifact-dir") {
      options.artifactDir = path.resolve(argv[++index]);
    } else if (argument === "--snapshot") options.snapshot = argv[++index];
    else if (argument === "--accept-license") options.acceptLicense = true;
    else if (argument === "--acceptance-evidence") {
      options.acceptanceEvidence = path.resolve(argv[++index]);
    } else {
      fail(`Unknown argument: ${argument}`);
    }
  }
  if (!["windows-x64", "linux-x64"].includes(options.host)) {
    fail("Host must be windows-x64 or linux-x64.");
  }
  if (
    ![
      "verify-lock",
      "acquire",
      "snapshot",
      "install",
      "restore-offline",
    ].includes(options.mode)
  ) {
    fail(`Unsupported mode: ${options.mode}`);
  }
  return options;
}

function readJson(file) {
  return JSON.parse(fs.readFileSync(file, "utf8"));
}

function canonicalJson(value) {
  const normalize = (entry) => {
    if (Array.isArray(entry)) return entry.map(normalize);
    if (entry && typeof entry === "object") {
      return Object.fromEntries(
        Object.keys(entry)
          .sort()
          .map((key) => [key, normalize(entry[key])]),
      );
    }
    return entry;
  };
  return `${JSON.stringify(normalize(value))}\n`;
}

function assertLockAuthority(lock, requireEffective) {
  const policy = readJson(policyPath);
  const exceptions = readJson(exceptionsPath);
  const authority = policy.activity_authorizations.find(
    ({ prototype_activity_id: id }) => id === "PROTO-ACT-001",
  );
  if (!authority) fail("PROTO-ACT-001 policy authority is missing.");
  if (
    requireEffective &&
    authority.state !== "AUTHORIZED_NOT_STARTED"
  ) {
    fail(
      "PROTO-ACT-001 is not effective; amendment must be DONE_EVIDENCED first.",
    );
  }
  if (fileSha256(lockPath) !== authority.android_sdk_lock.sha256) {
    fail("Android SDK lock digest does not match the effective policy.");
  }
  const node = exceptions.exceptions.find(
    ({ exception_id: id }) =>
      id === "NODE-2026-07-PENDING-SECURITY-001",
  );
  const nodeTool = readJson(toolchainManifestPath).tools.find(
    ({ id }) => id === "node",
  );
  if (
    node?.state !== "CLOSED_REMEDIATED" ||
    node.expires_at !== "2026-08-10T00:00:00Z" ||
    JSON.stringify(node.allowed_prototype_activities) !==
      JSON.stringify(["PROTO-ACT-001"]) ||
    nodeTool?.version !== "22.23.2" ||
    nodeTool.exception_id !== null ||
    process.version !== "v22.23.2"
  ) {
    fail("The remediated repository-local Node toolchain is not exact.");
  }
  if (
    lock.lock_id !== "PROTO-ACT-001-ANDROID-SDK-LOCK" ||
    lock.activity_id !== "PROTO-ACT-001" ||
    lock.packages.length !== 9 ||
    lock.stable_channel_only !== true ||
    lock.floating_package_ids_allowed !== false
  ) {
    fail("Android SDK lock identity or closed-package controls are invalid.");
  }
  if (
    lock.license.identifier !== "android-sdk-license" ||
    fileSha256(licenseTextPath) !== lock.license.text_sha256 ||
    fs.statSync(licenseTextPath).size !== lock.license.byte_size
  ) {
    fail("Captured Android SDK license does not match the lock.");
  }
}

function selectedPackages(lock, host) {
  return lock.packages.filter(
    ({ host_os_arch: platform, package_id: packageId }) =>
      platform === host ||
      (platform === "platform-generic" &&
        (host === "windows-x64" ||
          packageId === "platforms;android-36")),
  );
}

function assertArtifact(artifactDir, entry) {
  const archive = path.join(artifactDir, entry.archive_filename);
  if (!fs.existsSync(archive)) {
    fail(`Missing locked archive: ${entry.archive_filename}`);
  }
  const stat = fs.statSync(archive);
  if (stat.size !== entry.byte_size || fileSha256(archive) !== entry.sha256) {
    fail(`BLOCKED_ARTIFACT_DRIFT: ${entry.archive_filename}`);
  }
  return archive;
}

async function acquire(lock, options) {
  if (!options.artifactDir) fail("--artifact-dir is required for acquire.");
  fs.mkdirSync(options.artifactDir, { recursive: true });
  const acquired = [];
  for (const entry of selectedPackages(lock, options.host)) {
    const target = path.join(options.artifactDir, entry.archive_filename);
    const temporary = `${target}.partial`;
    const response = await fetch(entry.official_url, { redirect: "follow" });
    if (!response.ok) {
      fail(`${entry.official_url}: HTTP ${response.status}`);
    }
    const bytes = Buffer.from(await response.arrayBuffer());
    if (
      bytes.length !== entry.byte_size ||
      sha256(bytes) !== entry.sha256
    ) {
      fail(`BLOCKED_ARTIFACT_DRIFT: ${entry.official_url}`);
    }
    fs.writeFileSync(temporary, bytes);
    fs.renameSync(temporary, target);
    acquired.push({
      filename: entry.archive_filename,
      byte_size: bytes.length,
      sha256: entry.sha256,
    });
  }
  return { acquired };
}

function createSnapshot(lock, options) {
  if (!options.artifactDir) fail("--artifact-dir is required for snapshot.");
  const entries = selectedPackages(lock, options.host).map((entry) => {
    const source = assertArtifact(options.artifactDir, entry);
    return { entry, source };
  });
  const manifestPayload = {
    schema_version: 1,
    activity_id: "PROTO-ACT-001",
    host: options.host,
    offline_restore_only: true,
    artifacts: entries.map(({ entry }) => ({
      filename: entry.archive_filename,
      byte_size: entry.byte_size,
      sha256: entry.sha256,
    })),
  };
  const snapshotId = sha256(canonicalJson(manifestPayload));
  const snapshotRoot = path.join(
    localRoot,
    "android-sdk",
    options.host,
    ".snapshots",
    snapshotId,
  );
  const archives = path.join(snapshotRoot, "archives");
  fs.mkdirSync(archives, { recursive: true });
  for (const { entry, source } of entries) {
    fs.copyFileSync(source, path.join(archives, entry.archive_filename));
  }
  fs.writeFileSync(
    path.join(snapshotRoot, "manifest.json"),
    canonicalJson({ ...manifestPayload, snapshot_id: snapshotId }),
    "utf8",
  );
  return { snapshot_id: snapshotId, snapshot_root: snapshotRoot };
}

function safeRemove(target, host) {
  const resolved = path.resolve(target);
  const expectedRoot = path.resolve(
    localRoot,
    "android-sdk",
    host,
  );
  if (
    resolved === expectedRoot ||
    !resolved.startsWith(`${expectedRoot}${path.sep}`)
  ) {
    fail(`Refusing unsafe local SDK removal: ${resolved}`);
  }
  fs.rmSync(resolved, { recursive: true, force: true });
}

function copyTree(source, destination) {
  fs.mkdirSync(destination, { recursive: true });
  for (const item of fs.readdirSync(source, { withFileTypes: true })) {
    const from = path.join(source, item.name);
    const to = path.join(destination, item.name);
    if (item.isSymbolicLink()) fail(`Archive created symlink: ${from}`);
    if (item.isDirectory()) copyTree(from, to);
    else if (item.isFile()) fs.copyFileSync(from, to);
    else fail(`Unsupported archive entry: ${from}`);
  }
}

function packageDestination(sdkRoot, entry) {
  if (entry.package_id === "cmdline-tools;22.0") {
    return ["cmdline-tools", "22.0"];
  }
  if (entry.package_id === "platform-tools") return ["platform-tools"];
  if (entry.package_id === "platforms;android-36") {
    return ["platforms", "android-36"];
  }
  if (entry.package_id === "build-tools;36.0.0") {
    return ["build-tools", "36.0.0"];
  }
  if (entry.package_id === "emulator") return ["emulator"];
  if (
    entry.package_id === "system-images;android-36;default;x86_64"
  ) {
    return ["system-images", "android-36", "default", "x86_64"];
  }
  fail(`No install destination for ${entry.package_id}`);
}

function topArchiveDirectory(entry) {
  return entry.source_properties_entry.split("/")[0];
}

function extractPackage(archive, entry, sdkRoot, stagingRoot) {
  const javaHome = path.join(repoRoot, ".tools", "java");
  const jar = path.join(
    javaHome,
    "bin",
    process.platform === "win32" ? "jar.exe" : "jar",
  );
  if (!fs.existsSync(jar)) fail("Repository-local JDK jar tool is missing.");
  const staging = path.join(
    stagingRoot,
    sha256(`${entry.package_id}:${entry.host_os_arch}`).slice(0, 16),
  );
  fs.mkdirSync(staging, { recursive: true });
  const result = spawnSync(jar, ["xf", archive], {
    cwd: staging,
    encoding: "utf8",
    env: {
      ...process.env,
      JAVA_HOME: javaHome,
    },
  });
  if (result.status !== 0) {
    fail(`Archive extraction failed: ${entry.archive_filename}`);
  }
  const source = path.join(staging, topArchiveDirectory(entry));
  const destination = path.join(
    sdkRoot,
    ...packageDestination(sdkRoot, entry),
  );
  if (!fs.existsSync(source)) {
    fail(`Expected archive root missing: ${topArchiveDirectory(entry)}`);
  }
  copyTree(source, destination);
}

function verifyInstalled(lock, host, sdkRoot) {
  const expectedTop = new Set([
    ".snapshots",
    "build-tools",
    "cmdline-tools",
    "platform-tools",
    "platforms",
  ]);
  if (host === "windows-x64") {
    expectedTop.add("emulator");
    expectedTop.add("system-images");
  }
  if (fs.existsSync(path.join(sdkRoot, "licenses"))) {
    expectedTop.add("licenses");
  }
  const observedTop = fs
    .readdirSync(sdkRoot, { withFileTypes: true })
    .filter(({ name }) => name !== ".staging")
    .map(({ name }) => name);
  for (const name of observedTop) {
    if (!expectedTop.has(name)) fail(`Undeclared SDK top-level path: ${name}`);
  }
  for (const entry of selectedPackages(lock, host)) {
    const properties = path.join(
      sdkRoot,
      ...packageDestination(sdkRoot, entry),
      "source.properties",
    );
    if (
      !fs.existsSync(properties) ||
      fileSha256(properties) !== entry.source_properties_sha256
    ) {
      fail(`Installed source.properties drift: ${entry.package_id}`);
    }
    const lines = fs
      .readFileSync(properties, "utf8")
      .replace(/\r\n?/g, "\n")
      .trimEnd()
      .split("\n");
    if (JSON.stringify(lines) !== JSON.stringify(entry.source_properties)) {
      fail(`Installed source.properties values drift: ${entry.package_id}`);
    }
  }
}

function recordLicenseAcceptance(lock, options, sdkRoot) {
  if (!options.acceptLicense) return null;
  if (!options.acceptanceEvidence) {
    fail("--acceptance-evidence is mandatory with --accept-license.");
  }
  const expectedEvidenceRoot = path.resolve(
    repoRoot,
    "qa",
    "evidence",
    "PROTO-ACT-001",
  );
  if (
    options.acceptanceEvidence === expectedEvidenceRoot ||
    !options.acceptanceEvidence.startsWith(
      `${expectedEvidenceRoot}${path.sep}`,
    )
  ) {
    fail("License acceptance evidence must be a file under PROTO-ACT-001.");
  }
  const licenseText = fs.readFileSync(licenseTextPath, "utf8");
  if (sha256(licenseText) !== lock.license.text_sha256) {
    fail("License text changed before acceptance.");
  }
  const acceptedFingerprint = sha1(licenseText.trim());
  const licenses = path.join(sdkRoot, "licenses");
  fs.mkdirSync(licenses, { recursive: true });
  fs.writeFileSync(
    path.join(licenses, "android-sdk-license"),
    `${acceptedFingerprint}\n`,
    "utf8",
  );
  fs.mkdirSync(path.dirname(options.acceptanceEvidence), {
    recursive: true,
  });
  const evidence = {
    schema_version: 1,
    activity_id: "PROTO-ACT-001",
    license_id: lock.license.identifier,
    license_text_sha256: lock.license.text_sha256,
    accepted_fingerprint_sha1: acceptedFingerprint,
    scope: "exact locked repository-local Android SDK packages only",
    specialist_approval: false,
    accepted_at: new Date().toISOString().replace(/\.\d{3}Z$/, "Z"),
  };
  fs.writeFileSync(
    options.acceptanceEvidence,
    `${JSON.stringify(evidence, null, 2)}\n`,
    "utf8",
  );
  return evidence;
}

function installFromArtifacts(lock, options, artifactDir) {
  const sdkRoot = path.join(localRoot, "android-sdk", options.host);
  const stagingRoot = path.join(sdkRoot, ".staging");
  safeRemove(stagingRoot, options.host);
  fs.mkdirSync(stagingRoot, { recursive: true });
  for (const entry of selectedPackages(lock, options.host)) {
    const archive = assertArtifact(artifactDir, entry);
    const destination = path.join(
      sdkRoot,
      ...packageDestination(sdkRoot, entry),
    );
    safeRemove(destination, options.host);
    extractPackage(archive, entry, sdkRoot, stagingRoot);
  }
  safeRemove(stagingRoot, options.host);
  const acceptance = recordLicenseAcceptance(
    lock,
    options,
    sdkRoot,
  );
  verifyInstalled(lock, options.host, sdkRoot);
  return { sdk_root: sdkRoot, acceptance };
}

function restoreOffline(lock, options) {
  if (!options.snapshot || !/^[0-9a-f]{64}$/u.test(options.snapshot)) {
    fail("--snapshot must be an exact SHA-256 snapshot ID.");
  }
  const snapshotRoot = path.join(
    localRoot,
    "android-sdk",
    options.host,
    ".snapshots",
    options.snapshot,
  );
  const manifestPath = path.join(snapshotRoot, "manifest.json");
  if (!fs.existsSync(manifestPath)) fail("Offline snapshot is missing.");
  const manifest = readJson(manifestPath);
  const payload = { ...manifest };
  delete payload.snapshot_id;
  if (
    manifest.snapshot_id !== options.snapshot ||
    sha256(canonicalJson(payload)) !== options.snapshot ||
    manifest.offline_restore_only !== true
  ) {
    fail("Offline snapshot identity is invalid.");
  }
  return installFromArtifacts(
    lock,
    options,
    path.join(snapshotRoot, "archives"),
  );
}

async function main() {
  const options = parseArgs(process.argv.slice(2));
  const lock = readJson(lockPath);
  assertLockAuthority(lock, options.mode !== "verify-lock");

  let result = {};
  if (options.mode === "acquire") {
    result = await acquire(lock, options);
  } else if (options.mode === "snapshot") {
    result = createSnapshot(lock, options);
  } else if (options.mode === "install") {
    if (!options.artifactDir) {
      fail("--artifact-dir is required for install.");
    }
    result = installFromArtifacts(lock, options, options.artifactDir);
  } else if (options.mode === "restore-offline") {
    result = restoreOffline(lock, options);
  }

  const sdkRoot = path.join(localRoot, "android-sdk", options.host);
  const processEnvironment = {
    ANDROID_HOME: sdkRoot,
    ANDROID_SDK_ROOT: sdkRoot,
    GRADLE_USER_HOME: path.join(localRoot, "gradle-home"),
    ANDROID_AVD_HOME: path.join(localRoot, "avd"),
  };
  console.log(
    JSON.stringify({
      result: "PASS",
      mode: options.mode,
      activity_id: "PROTO-ACT-001",
      host: options.host,
      lock_sha256: fileSha256(lockPath),
      package_count: selectedPackages(lock, options.host).length,
      process_local_environment: processEnvironment,
      persistent_environment_changed: false,
      network_used: options.mode === "acquire",
      ...result,
    }),
  );
}

main().catch((error) => {
  console.error(`FAIL PROTO-ACT-001 Android SDK bootstrap: ${error.message}`);
  process.exitCode = 1;
});
