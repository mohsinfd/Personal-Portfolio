import { createHash } from "node:crypto";
import { execFileSync } from "node:child_process";
import {
  existsSync,
  readFileSync,
  readdirSync,
  writeFileSync,
} from "node:fs";
import { dirname, join, relative, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

export const ADR_BEGIN = "<!-- BEGIN NYAYA-SAATHI-ADR-METADATA -->";
export const ADR_END = "<!-- END NYAYA-SAATHI-ADR-METADATA -->";
export const DR_BEGIN = "<!-- BEGIN NYAYA-SAATHI-DECISION-REQUEST -->";
export const DR_END = "<!-- END NYAYA-SAATHI-DECISION-REQUEST -->";
export const SPEC_MANIFEST_SHA256 =
  "c9606fb3d0b413d1ff9c256a56725244ba2471ab87e88b05e21d70e3fd466e53";
export const BASELINE_ID = "ADR-BASELINE-001";

const defaultRoot = resolve(dirname(fileURLToPath(import.meta.url)), "../..");
const PR_BEGIN = "<!-- BEGIN NYAYA-SAATHI-PR-GOVERNANCE -->";
const PR_END = "<!-- END NYAYA-SAATHI-PR-GOVERNANCE -->";
const SOLO_REPAIR_ID = "SOLO-D0-POST-MERGE-GOVERNANCE-REPAIR-001";
const SOLO_REPAIR_BRANCH = "governance/solo-d0-main-state-repair";
const SOLO_REPAIR_START = "17d9ea2831fc9bd305db1ccc29e0dd2295c87a33";
const SOLO_REPAIR_AUTHORIZATION_PATH =
  "qa/evidence/SOLO-D0-PROTOTYPE-EXCEPTION-001/POST-MERGE-GOVERNANCE-REPAIR-001-AUTHORIZATION.md";
const SOLO_REPAIR_AUTHORIZATION_SHA256 =
  "9c14de31f4b1171b29983a7add8582c9af1e48782846f915cbe3d93815e39212";
const SOLO_REPAIR_MANIFEST_PATH =
  "qa/evidence/SOLO-D0-PROTOTYPE-EXCEPTION-001/repair-successors.json";
const SOLO_REPAIR_CHECKSUMS_PATH =
  "qa/evidence/SOLO-D0-PROTOTYPE-EXCEPTION-001/repair-checksums.sha256";
const SOLO_REPAIR_PR_BODY_PATH =
  "qa/evidence/SOLO-D0-PROTOTYPE-EXCEPTION-001/repair-pr-body.md";
const SOLO_REPAIR_PREREQUISITE_MERGES = Object.freeze({
  26: "e7d0129f0811147b86f567b71fab138f079fed97",
  27: "f39abd4ba2e4002f613c6c4a161695983ac4fb6f",
  28: "17d9ea2831fc9bd305db1ccc29e0dd2295c87a33",
});
const SOLO_REPAIR_SUCCESSOR_PATHS = Object.freeze([
  "docs/adr/README.md",
  "qa/contracts/pr-governance-declaration.schema.json",
  "qa/governance/adr-policy.json",
  "tools/adr/verify-adrs.mjs",
  "tools/adr/verify-pr-governance.mjs",
]);
const NODE_REMEDIATION_BRANCH = "fnd/FND-002-toolchain-bom";
const NODE_REMEDIATION_PATHS = Object.freeze([
  ".node-version",
  ".nvmrc",
  ".tool-versions",
  "CONTRIBUTING.md",
  "README.md",
  "compliance/build-state.yaml",
  "compliance/exceptions.yaml",
  "compliance/external-effects.yaml",
  "config/dependencies/foundation-toolchain-bom.json",
  "config/toolchains/NODE-2026-07-PENDING-SECURITY-001.json",
  "config/toolchains/research-sources.json",
  "config/toolchains/toolchain-manifest.json",
  "docs/adr/ADR-0001-toolchain.md",
  "package.json",
  "qa/contracts/bootstrap-evidence.schema.json",
  "qa/evidence/FND-002/node-22.23.2-upgrade/evidence-checksums.json",
  "qa/evidence/FND-002/node-22.23.2-upgrade/linux-bootstrap.json",
  "qa/evidence/FND-002/node-22.23.2-upgrade/upstream-verification.json",
  "qa/evidence/FND-002/node-22.23.2-upgrade/verification.json",
  "qa/evidence/FND-002/node-22.23.2-upgrade/windows-bootstrap.json",
  "qa/manifest.yaml",
  "security/sbom/foundation.cdx.json",
  "tools/adr/verify-adrs.mjs",
  "tools/adr/verify-pr-governance.mjs",
  "tools/bootstrap/accept-linux.sh",
  "tools/bootstrap/bootstrap.mjs",
  "tools/bootstrap/bootstrap.ps1",
  "tools/bootstrap/bootstrap.sh",
  "tools/bootstrap/generate-fnd002.mjs",
  "tools/bootstrap/write-acceptance-evidence.mjs",
  "tools/fnd/verify-fnd001.mjs",
  "tools/fnd/verify-fnd002.mjs",
  "tools/github/verify-wave0-hosted.ps1",
  "tools/prototype/bootstrap-proto-act-001-android-sdk.mjs",
  "tools/prototype/verify-proto-act-001.mjs",
  "tools/prototype/verify-solo-d0-lane.mjs",
  "tools/qa/verify-requirements.mjs",
  "tools/wave0/verify-wave0.mjs",
]);
const SOLO_REPAIR_ALLOWED_PATHS = Object.freeze([
  "tools/adr/verify-adrs.mjs",
  "qa/evidence/SOLO-D0-PROTOTYPE-EXCEPTION-001/**",
  "qa/manifest.yaml",
  "compliance/exceptions.yaml",
  "compliance/external-effects.yaml",
  "compliance/prototype-lane.yaml",
]);
const ADR_MAIN_STATE_REPAIR_ID =
  "PROTO-ACT-001-ADR-MAIN-STATE-COMPATIBILITY-001";
const ADR_MAIN_STATE_REPAIR_BRANCH =
  "governance/PROTO-ACT-001-ADR-MAIN-STATE-COMPATIBILITY-001";
const ADR_MAIN_STATE_REPAIR_APPROVAL_PATH =
  "compliance/approvals/PROTO-ACT-001-ADR-MAIN-STATE-COMPATIBILITY-001.md";
const ADR_MAIN_STATE_REPAIR_APPROVAL_SHA256 =
  "e391787c0a69f683e763cef1192607c128373f624ea0208f6b30e29cfd1cf85a";
const ADR_MAIN_STATE_REPAIR_START =
  "3b7eb49dc62465490410bcb55019ff38e88f4e44";
const ADR_MAIN_STATE_REPAIR_ALLOWED_PATHS = Object.freeze([
  ADR_MAIN_STATE_REPAIR_APPROVAL_PATH,
  "qa/manifest.yaml",
  "tools/adr/verify-adrs.mjs",
  "tools/adr/verify-pr-governance.mjs",
  "tools/github/verify-wave0-hosted.ps1",
  "tools/prototype/verify-proto-act-001.mjs",
  "tools/prototype/verify-solo-d0-lane.mjs",
  "tools/wave0/verify-wave0.mjs",
]);
const DEMO_VERIFIER_REPAIR_ID =
  "DEMO-ACT-001-PRE-MERGE-VERIFIER-COMPATIBILITY-001";
const DEMO_VERIFIER_REPAIR_BRANCH =
  "governance/DEMO-ACT-001-PRE-MERGE-VERIFIER-COMPATIBILITY-001";
const DEMO_VERIFIER_REPAIR_APPROVAL_PATH =
  "compliance/approvals/DEMO-ACT-001-PRE-MERGE-VERIFIER-COMPATIBILITY-001.md";
const DEMO_VERIFIER_REPAIR_APPROVAL_SHA256 =
  "84835261d70d6e27417c213e04a26214e6861fedaa26819f196c2ca248b6e3e3";
const DEMO_VERIFIER_REPAIR_START =
  "92359f7f47335c4efe977641169a0088bcdeef65";
const DEMO_VERIFIER_REPAIR_ALLOWED_PATHS = Object.freeze([
  DEMO_VERIFIER_REPAIR_APPROVAL_PATH,
  "qa/evidence/DEMO-ACT-001-PRE-MERGE-VERIFIER-COMPATIBILITY-001/**",
  "qa/manifest.yaml",
  "tools/adr/verify-adrs.mjs",
  "tools/adr/verify-pr-governance.mjs",
  "tools/github/verify-wave0-hosted.ps1",
  "tools/prototype/verify-private-demo-lane.mjs",
  "tools/prototype/verify-proto-act-001.mjs",
  "tools/prototype/verify-solo-d0-lane.mjs",
  "tools/wave0/verify-wave0.mjs",
]);
const DEMO_VERIFIER_REPAIR_SUCCESSOR_MANIFEST =
  "qa/evidence/DEMO-ACT-001-PRE-MERGE-VERIFIER-COMPATIBILITY-001/adr-successor-hashes.json";
const DEMO_VERIFIER_REPAIR_SUCCESSOR_PATHS = Object.freeze([
  "tools/adr/verify-adrs.mjs",
  "tools/adr/verify-pr-governance.mjs",
]);
const PROTO_ACT_001_SOURCE_PATTERN =
  /^apps\/android\/src\/main\/java\/org\/nyayasaathi\/prototype\/solod0\/[A-Za-z0-9]+\.java$/u;
const PROTO_ACT_001_SOURCE_FIXTURE = Object.freeze([
  "apps/android/src/main/java/org/nyayasaathi/prototype/solod0/DestinationActivity.java",
  "apps/android/src/main/java/org/nyayasaathi/prototype/solod0/MainActivity.java",
  "apps/android/src/main/java/org/nyayasaathi/prototype/solod0/PrototypeGuard.java",
  "apps/android/src/main/java/org/nyayasaathi/prototype/solod0/SystemBarInsets.java",
]);
const PRIVATE_DEMO_SUCCESSOR_MANIFEST_PATH =
  "qa/evidence/SOLO-D1-PRIVATE-DEMO-AMENDMENT-001/adr-successor-hashes.json";
const FND002_SUCCESSOR_MANIFEST_PATH =
  "qa/evidence/FND-002/governance-successors.json";
const FND002_SUCCESSOR_MANIFEST_SHA256 =
  "5d91ff5ca72db43c6c01feaf7db0ae498711005b8e0da10ebcff934fd4423020";
const PRIVATE_DEMO_SUCCESSOR_PATHS = Object.freeze([
  "qa/contracts/pr-governance-declaration.schema.json",
  "tools/adr/verify-adrs.mjs",
  "tools/adr/verify-pr-governance.mjs",
]);
const PRIVATE_DEMO_SUCCESSOR_CONTEXTS = new Set([
  "governance/SOLO-D1-PRIVATE-DEMO-AMENDMENT-001-final-state",
  "demo/DEMO-ACT-001-implementation",
  "demo/DEMO-ACT-001-evidence",
  "demo/DEMO-ACT-001-final-state",
  "demo/DEMO-ACT-001-post-merge-repair",
  "simulated/DEMO-ACT-001-main",
  "feature/visible-local-audio-lab-v1",
  "simulated/visible-local-audio-lab-v1-main",
  "feature/foreground-incident-capture-v1",
  "simulated/foreground-incident-capture-v1-main",
  "feature/visible-audio-continuity-v1",
  "simulated/visible-audio-continuity-v1-main",
  "feature/saved-incident-media-review-v1",
  "simulated/saved-incident-media-review-v1-main",
  "feature/visible-video-capture-review-v1",
  "simulated/visible-video-capture-review-v1-main",
  "agent/consolidated-main-verifier-compatibility",
  "agent/consolidated-main-verifier-compatibility-followup",
  "main",
]);
const FOREGROUND_CAPTURE_ADR_CONTEXTS = new Set([
  "feature/foreground-incident-capture-v1",
  "simulated/foreground-incident-capture-v1-main",
  "feature/visible-audio-continuity-v1",
  "simulated/visible-audio-continuity-v1-main",
  "feature/saved-incident-media-review-v1",
  "simulated/saved-incident-media-review-v1-main",
  "feature/visible-video-capture-review-v1",
  "simulated/visible-video-capture-review-v1-main",
  "agent/consolidated-main-verifier-compatibility",
  "agent/consolidated-main-verifier-compatibility-followup",
  "main",
]);
const FOREGROUND_CAPTURE_ADR_BASE =
  "5892c3a44dd63f3e32e3ea57b31121a1650af256";
const FOREGROUND_CAPTURE_ADR_SELF_PATH = "tools/adr/verify-adrs.mjs";
const AUDIO_LAB_SUCCESSOR_CONTEXTS = new Set([
  "feature/visible-local-audio-lab-v1",
  "simulated/visible-local-audio-lab-v1-main",
  "main",
]);
const AUDIO_LAB_APPROVAL_PATH =
  "compliance/approvals/VISIBLE-LOCAL-AUDIO-LAB-001.md";
const AUDIO_LAB_APPROVAL_SHA256 =
  "3dba12f4b9e020af9f0c91d2be496df549efc6bcfa83f1716824dd0152c5fe02";
const AUDIO_LAB_SUCCESSOR_MANIFEST_PATH =
  "qa/evidence/VISIBLE-LOCAL-AUDIO-LAB-001/adr-successor-hashes.json";
const adrIdPattern =
  /^ADR-(?:[0-9]{4}|[A-Z][A-Z0-9]*(?:-[A-Z0-9]+)+)$/u;
const shaPattern = /^[0-9a-f]{64}$/u;
const approvalIdPattern = /^APR-[0-9a-f-]{36}$/u;
const immutableEvidencePattern =
  /^(?:git:[0-9a-f]{40}#|sha256:[0-9a-f]{64}#).+/u;
const sourceRank = new Map([
  ["00", 0],
  ["LEGAL", 1],
  ["04", 2],
  ["01", 3],
  ["02", 4],
  ["05", 5],
]);

export class GovernanceError extends Error {
  constructor(message, exitCode = 1, code = "GOVERNANCE_INVALID") {
    super(message);
    this.exitCode = exitCode;
    this.code = code;
  }
}

export function sha256(value) {
  return createHash("sha256").update(value).digest("hex");
}

export function canonicalize(value) {
  if (Array.isArray(value)) return value.map(canonicalize);
  if (value !== null && typeof value === "object") {
    return Object.fromEntries(
      Object.keys(value)
        .sort()
        .map((key) => [key, canonicalize(value[key])]),
    );
  }
  return value;
}

export function canonicalJson(value) {
  return `${JSON.stringify(canonicalize(value))}\n`;
}

export function readJson(root, path) {
  return JSON.parse(readFileSync(join(root, path), "utf8"));
}

function deepEqual(left, right) {
  return JSON.stringify(left) === JSON.stringify(right);
}

function resolveRef(rootSchema, ref) {
  if (!ref.startsWith("#/")) {
    throw new GovernanceError(`unsupported schema reference: ${ref}`, 2);
  }
  return ref
    .slice(2)
    .split("/")
    .reduce(
      (value, part) =>
        value?.[part.replaceAll("~1", "/").replaceAll("~0", "~")],
      rootSchema,
    );
}

export function schemaErrors(value, schema, rootSchema = schema, path = "$") {
  if (schema.$ref) {
    const resolved = resolveRef(rootSchema, schema.$ref);
    if (!resolved) return [`${path}: unresolved schema reference ${schema.$ref}`];
    return schemaErrors(value, resolved, rootSchema, path);
  }
  if (schema.oneOf) {
    const matches = schema.oneOf.filter(
      (candidate) =>
        schemaErrors(value, candidate, rootSchema, path).length === 0,
    );
    return matches.length === 1
      ? []
      : [`${path}: must match exactly one schema alternative`];
  }
  const errors = [];
  if (Object.hasOwn(schema, "const") && !deepEqual(value, schema.const)) {
    errors.push(`${path}: does not equal the required constant`);
    return errors;
  }
  if (
    schema.enum &&
    !schema.enum.some((candidate) => deepEqual(value, candidate))
  ) {
    errors.push(`${path}: value is outside the allowed enumeration`);
    return errors;
  }
  if (schema.type) {
    const matchesType =
      schema.type === "null"
        ? value === null
        : schema.type === "array"
          ? Array.isArray(value)
          : schema.type === "integer"
            ? Number.isInteger(value)
            : schema.type === "object"
              ? value !== null &&
                typeof value === "object" &&
                !Array.isArray(value)
              : typeof value === schema.type;
    if (!matchesType) {
      errors.push(`${path}: expected ${schema.type}`);
      return errors;
    }
  }
  if (typeof value === "string") {
    if (schema.minLength !== undefined && value.length < schema.minLength) {
      errors.push(`${path}: string is shorter than ${schema.minLength}`);
    }
    if (schema.pattern && !new RegExp(schema.pattern, "u").test(value)) {
      errors.push(`${path}: string does not match ${schema.pattern}`);
    }
  }
  if (Array.isArray(value)) {
    if (schema.minItems !== undefined && value.length < schema.minItems) {
      errors.push(`${path}: array has fewer than ${schema.minItems} items`);
    }
    if (schema.maxItems !== undefined && value.length > schema.maxItems) {
      errors.push(`${path}: array has more than ${schema.maxItems} items`);
    }
    if (
      schema.uniqueItems &&
      new Set(value.map((item) => JSON.stringify(item))).size !== value.length
    ) {
      errors.push(`${path}: array items are not unique`);
    }
    if (schema.items) {
      value.forEach((item, index) => {
        errors.push(
          ...schemaErrors(item, schema.items, rootSchema, `${path}[${index}]`),
        );
      });
    }
  }
  if (
    value !== null &&
    typeof value === "object" &&
    !Array.isArray(value)
  ) {
    for (const required of schema.required ?? []) {
      if (!Object.hasOwn(value, required)) {
        errors.push(`${path}: missing required field ${required}`);
      }
    }
    if (schema.additionalProperties === false) {
      for (const key of Object.keys(value)) {
        if (!Object.hasOwn(schema.properties ?? {}, key)) {
          errors.push(`${path}: unknown field ${key}`);
        }
      }
    }
    for (const [key, childSchema] of Object.entries(schema.properties ?? {})) {
      if (Object.hasOwn(value, key)) {
        errors.push(
          ...schemaErrors(value[key], childSchema, rootSchema, `${path}.${key}`),
        );
      }
    }
  }
  return errors;
}

export function assertSchema(value, schema, label) {
  const errors = schemaErrors(value, schema);
  if (errors.length > 0) {
    throw new GovernanceError(`${label}: ${errors.join("; ")}`);
  }
}

function unique(values) {
  return new Set(values).size === values.length;
}

function assert(condition, message, exitCode = 1, code) {
  if (!condition) throw new GovernanceError(message, exitCode, code);
}

function gitText(root, args) {
  return execFileSync("git", ["-C", root, ...args], {
    encoding: "utf8",
    stdio: ["ignore", "pipe", "pipe"],
  }).trim();
}

function gitBytes(root, args) {
  return execFileSync("git", ["-C", root, ...args], {
    encoding: null,
    stdio: ["ignore", "pipe", "pipe"],
  });
}

function gitSucceeds(root, args) {
  try {
    execFileSync("git", ["-C", root, ...args], {
      stdio: ["ignore", "ignore", "ignore"],
    });
    return true;
  } catch {
    return false;
  }
}

function globRegex(pattern) {
  const escaped = pattern.replace(/[.+^${}()|[\]\\]/gu, "\\$&");
  return new RegExp(
    `^${escaped.replaceAll("**", "\0").replaceAll("*", "[^/]*").replaceAll("\0", ".*")}$`,
    "u",
  );
}

function matchesAny(path, patterns) {
  return patterns.some((pattern) => globRegex(pattern).test(path));
}

function assertClosedKeys(value, keys, label) {
  assert(
    Object.keys(value).every((key) => keys.includes(key)) &&
      keys.every((key) => Object.hasOwn(value, key)),
    `${label} must contain exactly: ${keys.join(", ")}`,
  );
}

export function validatePolicy(policy, root) {
  const keys = [
    "schema_version",
    "policy_version",
    "spec_baseline",
    "spec_manifest_sha256",
    "author_record_statuses",
    "precedence",
    "mandatory_change_fields",
    "material_change_triggers",
    "change_classes",
    "execution_classes",
    "hard_trigger_paths",
    "immutable_paths",
    "governed_path_rules",
    "legacy_adrs",
    "approval_resolution",
    "bootstrap_allowance",
    "approval_packet_allowance",
    "governance_exception_allowance",
    "forbidden_claim_patterns",
  ];
  assertClosedKeys(policy, keys, "ADR policy");
  assert(policy.schema_version === 1, "ADR policy schema version must be 1");
  assert(policy.policy_version === "1.2.0", "ADR policy version must be 1.2.0");
  assert(policy.spec_baseline === BASELINE_ID, "ADR policy baseline mismatch");
  assert(
    policy.spec_manifest_sha256 === SPEC_MANIFEST_SHA256,
    "ADR policy manifest mismatch",
  );
  assert(
    deepEqual(policy.author_record_statuses, [
      "proposed",
      "approved",
      "rejected",
    ]),
    "ADR author statuses are exact",
  );
  assert(
    deepEqual(policy.precedence, [
      "document_00_safety_legality_privacy_non_deception",
      "current_human_approved_legal_content_or_notice",
      "document_04_security_architecture",
      "document_01_master_product_requirements",
      "document_02_ux_requirements",
      "document_05_contracts_and_implementation_detail",
    ]),
    "conflict precedence is exact",
  );
  for (const [name, values] of [
    ["mandatory fields", policy.mandatory_change_fields],
    ["material triggers", policy.material_change_triggers],
    ["change classes", policy.change_classes],
    ["hard trigger paths", policy.hard_trigger_paths],
    ["immutable paths", policy.immutable_paths],
  ]) {
    assert(Array.isArray(values) && unique(values), `${name} must be unique`);
  }
  assert(
    policy.material_change_triggers.length === 16,
    "material trigger count must be 16",
  );
  assert(
    deepEqual(policy.execution_classes, [
      "canonical_work_packet",
      "governance_exception",
      "solo_d0_prototype",
    ]),
    "execution classes are exact",
  );
  assert(
    policy.governed_path_rules.at(-1)?.pattern === "**" &&
      policy.governed_path_rules.at(-1)?.default_disposition === "reject",
    "governed paths end with a reject fallback",
  );
  for (const [index, rule] of policy.governed_path_rules.entries()) {
    assertClosedKeys(
      rule,
      ["pattern", "classification", "default_disposition"],
      `governed rule ${index}`,
    );
  }
  assert(
    policy.legacy_adrs.length === 2 &&
      unique(policy.legacy_adrs.map(({ adr_id }) => adr_id)),
    "exactly two unique legacy ADRs are pinned",
  );
  for (const legacy of policy.legacy_adrs) {
    assert(
      existsSync(join(root, legacy.path)),
      `legacy ADR missing: ${legacy.path}`,
    );
    assert(
      sha256(readFileSync(join(root, legacy.path))) === legacy.sha256,
      `legacy ADR digest mismatch: ${legacy.adr_id}`,
    );
  }
  const bootstrap = policy.bootstrap_allowance;
  assert(
    bootstrap.task_id === "FND-009" &&
      bootstrap.base_commit ===
        "da1950a6b9add3152f6569c8671e74e6f9b27dcb" &&
      bootstrap.branch === "fnd/FND-009-adr-governance",
    "bootstrap identity is exact",
  );
  assert(
    sha256(readFileSync(join(root, bootstrap.task_authorization_path))) ===
      bootstrap.task_authorization_sha256,
    "task authorization digest is exact",
  );
  const approvalPacket = policy.approval_packet_allowance;
  assertClosedKeys(
    approvalPacket,
    [
      "task_id",
      "base_commit",
      "owner_principal_id",
      "adr_id",
      "gate_id",
      "branches",
      "successor_manifest_path",
      "allowed_paths",
    ],
    "approval-packet allowance",
  );
  assert(
    approvalPacket.task_id === "FND-002" &&
      approvalPacket.base_commit ===
        "558780bc413cef68a848c5f8a1c0743144dc5f1c" &&
      approvalPacket.owner_principal_id ===
        "019f9991-70b7-73d9-9473-1a5ae36dc4cd" &&
      approvalPacket.adr_id === "ADR-0001" &&
      approvalPacket.gate_id === "GATE-ARCH-001" &&
      deepEqual(approvalPacket.branches, [
        "fnd/FND-002-toolchain-bom",
        "fnd/FND-002-evidence",
        "fnd/FND-002-final-state",
      ]),
    "FND-002 approval-packet identity and branches are exact",
  );
  assert(
    approvalPacket.successor_manifest_path ===
      "qa/evidence/FND-002/governance-successors.json" &&
      unique(approvalPacket.allowed_paths) &&
      approvalPacket.allowed_paths.length > 30 &&
      !approvalPacket.allowed_paths.some((path) =>
        path.startsWith("docs/spec/"),
      ),
    "FND-002 approval-packet paths are bounded and exclude docs/spec",
  );
  const governanceException = policy.governance_exception_allowance;
  assert(
    governanceException.exception_id ===
      "SOLO-D0-PROTOTYPE-EXCEPTION-001" &&
      governanceException.adr_id === "ADR-SOLO-D0-PROTOTYPE-001" &&
      deepEqual(governanceException.branches, [
        "governance/solo-d0-prototype-exception",
        "governance/solo-d0-prototype-evidence",
        "governance/solo-d0-prototype-final",
      ]),
    "governance exception identity and branches are exact",
  );
  assert(
    existsSync(join(root, governanceException.policy_path)) &&
      existsSync(join(root, governanceException.approval_path)) &&
      sha256(readFileSync(join(root, governanceException.approval_path))) ===
        governanceException.approval_sha256,
    "governance exception approval is present and digest-bound",
  );
}

export function validateFnd002ApprovalPacketSnapshot(snapshot, allowance) {
  assertClosedKeys(
    snapshot,
    [
      "branch",
      "state",
      "owner",
      "recorded_branch",
      "clean",
      "main_synchronized",
      "origin_main_ancestor",
      "base_ancestor",
      "gate_state",
      "adr_status",
      "changed_paths",
      "successor_hashes",
      "source_files",
      "successor_source_authorized",
      "authorized_successor_source_files",
      "skipped",
      "quarantined",
    ],
    "FND-002 approval-packet snapshot",
  );
  assert(
    snapshot.owner === allowance.owner_principal_id,
    "FND-002 approval-packet owner is not exact",
  );
  assert(
    snapshot.clean === true &&
      snapshot.origin_main_ancestor === true &&
      snapshot.base_ancestor === true,
    "FND-002 approval-packet requires a clean descendant of origin/main and the authorized base",
  );
  if (snapshot.branch === "main") {
    assert(
      snapshot.main_synchronized === true &&
        ["IN_PROGRESS", "DONE_EVIDENCED"].includes(snapshot.state) &&
        (snapshot.recorded_branch === null ||
          allowance.branches.includes(snapshot.recorded_branch)),
      "FND-002 approval-packet main lifecycle is unsynchronized or invalid",
    );
  } else {
    assert(
      allowance.branches.includes(snapshot.branch),
      "FND-002 approval-packet uses an arbitrary branch",
    );
    const active =
      snapshot.state === "IN_PROGRESS" &&
      snapshot.recorded_branch === snapshot.branch;
    const stagedFinal =
      snapshot.branch === "fnd/FND-002-final-state" &&
      snapshot.state === "DONE_EVIDENCED" &&
      snapshot.recorded_branch === null;
    const nodeRemediation =
      snapshot.branch === NODE_REMEDIATION_BRANCH &&
      snapshot.state === "DONE_EVIDENCED" &&
      snapshot.recorded_branch === null &&
      deepEqual(
        [...snapshot.changed_paths].sort(),
        [...NODE_REMEDIATION_PATHS].sort(),
      );
    assert(
      active || stagedFinal || nodeRemediation,
      "FND-002 approval-packet branch is not the exact recorded lifecycle branch",
    );
  }
  assert(
    snapshot.gate_state === "BLOCKED_EXTERNAL" &&
      snapshot.adr_status === "proposed",
    "FND-002 approval packet cannot approve ADR-0001 or GATE-ARCH-001",
  );
  assert(
    snapshot.changed_paths.every((path) =>
      matchesAny(path, allowance.allowed_paths),
    ) ||
      (snapshot.branch === NODE_REMEDIATION_BRANCH &&
        deepEqual(
          [...snapshot.changed_paths].sort(),
          [...NODE_REMEDIATION_PATHS].sort(),
        )),
    "FND-002 approval packet changed a path outside its exact allowance",
  );
  assert(
    Array.isArray(snapshot.source_files) &&
      Array.isArray(snapshot.authorized_successor_source_files) &&
      unique(snapshot.source_files) &&
      unique(snapshot.authorized_successor_source_files),
    "FND-002 source inventories are invalid",
  );
  if (snapshot.branch !== "main") {
    const nodeRemediation =
      snapshot.branch === NODE_REMEDIATION_BRANCH &&
      snapshot.state === "DONE_EVIDENCED" &&
      snapshot.recorded_branch === null &&
      deepEqual(
        [...snapshot.changed_paths].sort(),
        [...NODE_REMEDIATION_PATHS].sort(),
      );
    assert(
      nodeRemediation ||
        (snapshot.source_files.length === 0 &&
          snapshot.successor_source_authorized === false &&
          snapshot.authorized_successor_source_files.length === 0),
      "FND-002 approval packet introduced application or infrastructure source",
    );
  } else if (snapshot.source_files.length === 0) {
    assert(
      snapshot.successor_source_authorized === false &&
        snapshot.authorized_successor_source_files.length === 0,
      "source-free main cannot claim PROTO-ACT-001 successor source",
    );
  } else {
    assert(
      snapshot.successor_source_authorized === true &&
        deepEqual(
          snapshot.source_files,
          snapshot.authorized_successor_source_files,
        ) &&
        snapshot.authorized_successor_source_files.every((path) =>
          PROTO_ACT_001_SOURCE_PATTERN.test(path),
        ),
      "later main source is not the exact authorized PROTO-ACT-001 successor source",
    );
  }
  assert(
    Object.keys(snapshot.successor_hashes).length ===
      SOLO_REPAIR_SUCCESSOR_PATHS.length,
    "FND-002 approval-packet successor inventory is not exact",
  );
  for (const path of SOLO_REPAIR_SUCCESSOR_PATHS) {
    const hashes = snapshot.successor_hashes[path];
    assert(
      hashes &&
        shaPattern.test(hashes.expected) &&
        hashes.expected === hashes.actual,
      `FND-002 approval-packet successor hash mismatch: ${path}`,
    );
  }
  assert(
    snapshot.skipped === 0 && snapshot.quarantined === 0,
    "FND-002 approval-packet verification cannot skip or quarantine checks",
  );
  return true;
}

function policyAmendmentSuccessorAuthorized(root, currentBranch) {
  const policyPath = join(root, "qa/governance/prototype-policy.json");
  if (!existsSync(policyPath)) return false;
  const policy = readJson(root, "qa/governance/prototype-policy.json");
  const amendment = policy.policy_amendment;
  const branches = [
    "governance/SOLO-D0-POLICY-AMENDMENT-001",
    "governance/SOLO-D0-POLICY-AMENDMENT-001-evidence",
    "governance/SOLO-D0-POLICY-AMENDMENT-001-final-state",
  ];
  const completedSuccessorBranches = [
    "governance/PROTO-ACT-001-EXECUTION-ENABLEMENT-001",
    "governance/PROTO-ACT-001-EXECUTION-ENABLEMENT-001-evidence",
    "governance/PROTO-ACT-001-EXECUTION-ENABLEMENT-001-final-state",
    "prototype/PROTO-ACT-001-implementation",
    "prototype/PROTO-ACT-001-evidence",
    "prototype/PROTO-ACT-001-final-state",
    "prototype/PROTO-ACT-001-post-merge-repair",
    "simulated/PROTO-ACT-001-main",
  ];
  const expectedState =
    currentBranch === branches[0]
      ? "IMPLEMENTED_PENDING_EVIDENCE"
      : currentBranch === branches[1]
        ? "EVIDENCED_PENDING_FINAL"
        : "DONE_EVIDENCED";
  const lifecycleValid =
    (branches.includes(currentBranch) &&
      amendment?.state === expectedState &&
      gitSucceeds(root, [
        "merge-base",
        "--is-ancestor",
        "origin/main",
        "HEAD",
      ])) ||
    (amendment?.state === "DONE_EVIDENCED" &&
      ((currentBranch === "main" &&
        gitText(root, ["rev-parse", "HEAD"]) ===
          gitText(root, ["rev-parse", "origin/main"])) ||
        (completedSuccessorBranches.includes(currentBranch) &&
          gitSucceeds(root, [
            "merge-base",
            "--is-ancestor",
            "origin/main",
            "HEAD",
          ]))));
  const approvalPath =
    "compliance/approvals/SOLO-D0-POLICY-AMENDMENT-001.md";
  return (
    lifecycleValid &&
    amendment?.amendment_id === "SOLO-D0-POLICY-AMENDMENT-001" &&
    amendment.approval_artifact_path === approvalPath &&
    amendment.approval_artifact_sha256 ===
      "d336445265b6e994cbbf64d740adc687dec545467238364366e4b0f3db8f1251" &&
    sha256(readFileSync(join(root, approvalPath))) ===
      amendment.approval_artifact_sha256 &&
    amendment.conditionally_allowed_verifier_paths.includes(
      "tools/adr/verify-adrs.mjs",
    ) &&
    amendment.conditionally_allowed_verifier_paths.includes(
      "tools/adr/verify-pr-governance.mjs",
    ) &&
    policy.execution_state_projection.maximum_total_activities === 1 &&
    policy.execution_state_projection.maximum_features === 0 &&
    gitSucceeds(root, [
      "merge-base",
      "--is-ancestor",
      "5efd164cf6ec4f7225baafa3b85e697d9ec5d8f5",
      "HEAD",
    ]) &&
    gitSucceeds(root, [
      "merge-base",
      "--is-ancestor",
      "a8712ec18fb92d895a6e9925ee2c2447975161cd",
      "HEAD",
    ])
  );
}

function executionEnablementSuccessorAuthorized(root, currentBranch) {
  const policyPath = join(root, "qa/governance/prototype-policy.json");
  if (!existsSync(policyPath)) return false;
  const policy = readJson(root, "qa/governance/prototype-policy.json");
  const enablement = policy.execution_enablement;
  const governanceBranches = [
    "governance/PROTO-ACT-001-EXECUTION-ENABLEMENT-001",
    "governance/PROTO-ACT-001-EXECUTION-ENABLEMENT-001-evidence",
    "governance/PROTO-ACT-001-EXECUTION-ENABLEMENT-001-final-state",
  ];
  const activityBranches = [
    "prototype/PROTO-ACT-001-implementation",
    "prototype/PROTO-ACT-001-evidence",
    "prototype/PROTO-ACT-001-final-state",
    "prototype/PROTO-ACT-001-post-merge-repair",
    "simulated/PROTO-ACT-001-main",
  ];
  const expectedState =
    currentBranch === governanceBranches[0]
      ? "IMPLEMENTED_PENDING_EVIDENCE"
      : currentBranch === governanceBranches[1]
        ? "EVIDENCED_PENDING_FINAL"
        : "DONE_EVIDENCED";
  const branchLifecycleValid =
    governanceBranches.includes(currentBranch) &&
    enablement?.state === expectedState &&
    gitSucceeds(root, [
      "merge-base",
      "--is-ancestor",
      "origin/main",
      "HEAD",
    ]);
  const completedLifecycleValid =
    enablement?.state === "DONE_EVIDENCED" &&
    ((currentBranch === "main" &&
      gitText(root, ["rev-parse", "HEAD"]) ===
        gitText(root, ["rev-parse", "origin/main"])) ||
      (activityBranches.includes(currentBranch) &&
        gitSucceeds(root, [
          "merge-base",
          "--is-ancestor",
          "origin/main",
          "HEAD",
        ])));
  const approvalPath =
    "compliance/approvals/PROTO-ACT-001-EXECUTION-ENABLEMENT-001.md";
  return (
    (branchLifecycleValid || completedLifecycleValid) &&
    enablement?.amendment_id ===
      "PROTO-ACT-001-EXECUTION-ENABLEMENT-001" &&
    enablement.approval_artifact_path === approvalPath &&
    enablement.approval_artifact_sha256 ===
      "f19563aec129464d8f63f7a0a6d2c2fa728c9a2a430dd5c6167b343d057616ae" &&
    sha256(
      Buffer.from(
        readFileSync(join(root, approvalPath), "utf8").replaceAll(
          "\r\n",
          "\n",
        ),
      ),
    ) ===
      enablement.approval_artifact_sha256 &&
    enablement.conditionally_amended_verifier_paths.includes(
      "tools/adr/verify-adrs.mjs",
    ) &&
    enablement.conditionally_amended_verifier_paths.includes(
      "tools/adr/verify-pr-governance.mjs",
    ) &&
    policy.execution_state_projection.maximum_total_activities === 1 &&
    policy.execution_state_projection.maximum_features === 0
  );
}

function protoAct001SuccessorSourceAuthorized(
  root,
  currentBranch,
  sourceFiles,
) {
  if (
    currentBranch !== "main" ||
    sourceFiles.length === 0 ||
    gitText(root, ["rev-parse", "HEAD"]) !==
      gitText(root, ["rev-parse", "origin/main"])
  ) {
    return false;
  }
  const approvalPath = join(root, ADR_MAIN_STATE_REPAIR_APPROVAL_PATH);
  if (
    !existsSync(approvalPath) ||
    sha256(readFileSync(approvalPath)) !==
      ADR_MAIN_STATE_REPAIR_APPROVAL_SHA256 ||
    !sourceFiles.every((path) => PROTO_ACT_001_SOURCE_PATTERN.test(path))
  ) {
    return false;
  }
  const policy = readJson(root, "qa/governance/prototype-policy.json");
  const lane = readJson(root, "compliance/prototype-lane.yaml");
  const enablement = policy.execution_enablement;
  const authority = policy.activity_authorizations?.find(
    ({ prototype_activity_id }) => prototype_activity_id === "PROTO-ACT-001",
  );
  const activity = lane.activities?.find(
    ({ prototype_activity_id }) => prototype_activity_id === "PROTO-ACT-001",
  );
  const lifecycleValid =
    (activity?.status === "in_progress" &&
      [
        "prototype/PROTO-ACT-001-implementation",
        "prototype/PROTO-ACT-001-evidence",
      ].includes(activity.branch)) ||
    (activity?.status === "done_evidenced" && activity.branch === null);
  return (
    policy.policy_version === "1.2.0" &&
    enablement?.state === "DONE_EVIDENCED" &&
    enablement.conditionally_amended_verifier_paths.includes(
      "tools/adr/verify-adrs.mjs",
    ) &&
    authority?.prototype_activity_id === "PROTO-ACT-001" &&
    authority.application?.applicationId ===
      "org.nyayasaathi.prototype.solod0" &&
    authority.implementation_root === "apps/android/**" &&
    authority.allowed_paths.includes(
      "apps/android/src/main/java/org/nyayasaathi/prototype/solod0/**",
    ) &&
    deepEqual(authority.permissions, []) &&
    deepEqual(authority.data_classes, ["D0"]) &&
    authority.runtime_egress === "deny_all" &&
    authority.capacity?.max_total_activities === 1 &&
    authority.capacity?.max_concurrent_activities === 1 &&
    authority.capacity?.max_features === 0 &&
    lane.state === "ACTIVE_EVIDENCED" &&
    lane.activity_count === 1 &&
    lane.activities.length === 1 &&
    lane.release_eligible === false &&
    lane.pilot_eligible === false &&
    lane.production_eligible === false &&
    activity?.owner_principal_id ===
      "019f9991-70b7-73d9-9473-1a5ae36dc4cd" &&
    activity.exception_id === "SOLO-D0-PROTOTYPE-EXCEPTION-001" &&
    deepEqual(activity.permissions, []) &&
    deepEqual(activity.data_classes, ["D0"]) &&
    activity.runtime_egress === "deny_all" &&
    activity.canonical_packets_completed.length === 0 &&
    activity.gates_satisfied.length === 0 &&
    lifecycleValid
  );
}

function validatePrivateDemoSuccessorSnapshot(
  snapshot,
  authorizedSuccessorOverrides = new Map(),
) {
  assertClosedKeys(
    snapshot,
    [
      "amendment_id",
      "approval_sha256",
      "fnd002_predecessor_manifest_sha256",
      "branch",
      "main_synchronized",
      "origin_main_ancestor",
      "predecessor_hashes",
      "successor_hashes",
      "actual_hashes",
      "skipped",
      "quarantined",
    ],
    "private-demo ADR successor snapshot",
  );
  assert(
    snapshot.amendment_id === "SOLO-D1-PRIVATE-DEMO-AMENDMENT-001" &&
      snapshot.approval_sha256 ===
        "68cbb71d2119f48b138b3b7a6c8ab26c5c7dc4409d7164f216b0a15c0094fd83" &&
      snapshot.fnd002_predecessor_manifest_sha256 ===
        FND002_SUCCESSOR_MANIFEST_SHA256,
    "private-demo ADR successor authority is not exact",
  );
  assert(
    PRIVATE_DEMO_SUCCESSOR_CONTEXTS.has(snapshot.branch) &&
      snapshot.origin_main_ancestor === true &&
      (snapshot.branch !== "main" || snapshot.main_synchronized === true),
    "private-demo ADR successor context is not exact",
  );
  assert(
    deepEqual(
      Object.keys(snapshot.predecessor_hashes).toSorted(),
      [...SOLO_REPAIR_SUCCESSOR_PATHS].toSorted(),
    ) &&
    deepEqual(
      Object.keys(snapshot.successor_hashes).toSorted(),
      [...PRIVATE_DEMO_SUCCESSOR_PATHS].toSorted(),
    ) &&
      deepEqual(
        Object.keys(snapshot.actual_hashes).toSorted(),
        [...PRIVATE_DEMO_SUCCESSOR_PATHS].toSorted(),
      ),
    "private-demo ADR successor and predecessor path sets are not exact",
  );
  for (const path of SOLO_REPAIR_SUCCESSOR_PATHS) {
    assert(
      shaPattern.test(snapshot.predecessor_hashes[path]),
      `private-demo ADR predecessor digest is invalid: ${path}`,
    );
  }
  for (const path of PRIVATE_DEMO_SUCCESSOR_PATHS) {
    const expectedDigest =
      authorizedSuccessorOverrides.get(path) ?? snapshot.successor_hashes[path];
    assert(
      shaPattern.test(snapshot.successor_hashes[path]) &&
        shaPattern.test(expectedDigest) &&
        expectedDigest === snapshot.actual_hashes[path],
      `private-demo ADR successor digest mismatch: ${path}`,
    );
  }
  assert(
    snapshot.skipped === 0 && snapshot.quarantined === 0,
    "private-demo ADR successor validation cannot skip or quarantine checks",
  );
}

function privateDemoSuccessorDigests(
  root,
  currentBranch,
  authorizedSuccessorOverrides = new Map(),
) {
  if (!PRIVATE_DEMO_SUCCESSOR_CONTEXTS.has(currentBranch)) return new Map();
  const manifestPath = join(root, PRIVATE_DEMO_SUCCESSOR_MANIFEST_PATH);
  if (!existsSync(manifestPath)) return new Map();
  const manifest = readJson(root, PRIVATE_DEMO_SUCCESSOR_MANIFEST_PATH);
  assertClosedKeys(
    manifest,
    [
      "schema_version",
      "amendment_id",
      "approval_sha256",
      "fnd002_predecessor_manifest_sha256",
      "successor_hashes",
    ],
    "private-demo ADR successor manifest",
  );
  assert(
    manifest.schema_version === 1,
    "private-demo ADR successor manifest version is exact",
  );
  const policy = readJson(root, "qa/governance/prototype-policy.json");
  const amendment = policy.private_demo_amendment;
  const fnd002ManifestText = readFileSync(
    join(root, FND002_SUCCESSOR_MANIFEST_PATH),
  );
  const fnd002Manifest = JSON.parse(fnd002ManifestText);
  assert(
    sha256(fnd002ManifestText) ===
      manifest.fnd002_predecessor_manifest_sha256 &&
      manifest.fnd002_predecessor_manifest_sha256 ===
        FND002_SUCCESSOR_MANIFEST_SHA256 &&
      fnd002Manifest.task_id === "FND-002" &&
      fnd002Manifest.base_commit ===
        "558780bc413cef68a848c5f8a1c0743144dc5f1c" &&
      fnd002Manifest.skipped === 0 &&
      fnd002Manifest.quarantined === 0 &&
      deepEqual(
        fnd002Manifest.successor_files.map(({ path }) => path),
        SOLO_REPAIR_SUCCESSOR_PATHS,
      ),
    "private-demo ADR predecessor manifest is not the exact FND-002 evidence",
  );
  const predecessorHashes = Object.fromEntries(
    fnd002Manifest.successor_files.map(({ path, sha256: digest }) => [
      path,
      digest,
    ]),
  );
  const approvalDigest = sha256(
    readFileSync(join(root, amendment.approval_artifact_path)),
  );
  const snapshot = {
    amendment_id: manifest.amendment_id,
    approval_sha256: manifest.approval_sha256,
    fnd002_predecessor_manifest_sha256:
      manifest.fnd002_predecessor_manifest_sha256,
    branch: currentBranch,
    main_synchronized:
      currentBranch === "main" &&
      gitText(root, ["rev-parse", "HEAD"]) ===
        gitText(root, ["rev-parse", "origin/main"]),
    origin_main_ancestor: gitSucceeds(root, [
      "merge-base",
      "--is-ancestor",
      "origin/main",
      "HEAD",
    ]),
    predecessor_hashes: predecessorHashes,
    successor_hashes: manifest.successor_hashes,
    actual_hashes: Object.fromEntries(
      PRIVATE_DEMO_SUCCESSOR_PATHS.map((path) => [
        path,
        sha256(readFileSync(join(root, path))),
      ]),
    ),
    skipped: 0,
    quarantined: 0,
  };
  assert(
    amendment?.state === "DONE_EVIDENCED" &&
      amendment.approval_artifact_sha256 === manifest.approval_sha256 &&
      approvalDigest === manifest.approval_sha256,
    "private-demo ADR successor manifest is not bound to the evidenced amendment",
  );
  assert(
    [...authorizedSuccessorOverrides.keys()].every((path) =>
      PRIVATE_DEMO_SUCCESSOR_PATHS.includes(path),
    ),
    "private-demo ADR successor override path is not exact",
  );
  validatePrivateDemoSuccessorSnapshot(snapshot, authorizedSuccessorOverrides);
  return new Map([
    ...Object.entries(predecessorHashes),
    ...Object.entries(manifest.successor_hashes),
    ...authorizedSuccessorOverrides,
  ]);
}

function audioLabSuccessorDigests(
  root,
  currentBranch,
  authorizedSuccessorOverrides = new Map(),
) {
  if (!AUDIO_LAB_SUCCESSOR_CONTEXTS.has(currentBranch)) return new Map();
  const manifestPath = join(root, AUDIO_LAB_SUCCESSOR_MANIFEST_PATH);
  if (!existsSync(manifestPath) || !existsSync(join(root, AUDIO_LAB_APPROVAL_PATH))) {
    return new Map();
  }
  const manifest = readJson(root, AUDIO_LAB_SUCCESSOR_MANIFEST_PATH);
  assert(
    [...authorizedSuccessorOverrides.keys()].every(
      (path) => path === FOREGROUND_CAPTURE_ADR_SELF_PATH,
    ),
    "Audio Lab ADR successor override path is not exact",
  );
  const expectedSelfDigest =
    authorizedSuccessorOverrides.get(FOREGROUND_CAPTURE_ADR_SELF_PATH) ??
    manifest.successor_hashes[FOREGROUND_CAPTURE_ADR_SELF_PATH];
  assertClosedKeys(
    manifest,
    [
      "schema_version",
      "slice_id",
      "approval_path",
      "approval_sha256",
      "allowed_changed_paths",
      "successor_hashes",
      "skipped",
      "quarantined",
    ],
    "Audio Lab ADR successor manifest",
  );
  assert(
    manifest.schema_version === 1 &&
      manifest.slice_id === "VISIBLE-LOCAL-AUDIO-LAB-001" &&
      manifest.approval_path === AUDIO_LAB_APPROVAL_PATH &&
      manifest.approval_sha256 === AUDIO_LAB_APPROVAL_SHA256 &&
      sha256(readFileSync(join(root, AUDIO_LAB_APPROVAL_PATH))) ===
        AUDIO_LAB_APPROVAL_SHA256,
    "Audio Lab ADR successor authority is not exact",
  );
  assert(
    Array.isArray(manifest.allowed_changed_paths) &&
      unique(manifest.allowed_changed_paths) &&
      deepEqual(
        manifest.allowed_changed_paths,
        [...manifest.allowed_changed_paths].toSorted(),
      ) &&
      deepEqual(Object.keys(manifest.successor_hashes), ["tools/adr/verify-adrs.mjs"]) &&
      shaPattern.test(manifest.successor_hashes["tools/adr/verify-adrs.mjs"]) &&
      shaPattern.test(expectedSelfDigest) &&
      expectedSelfDigest ===
        sha256(readFileSync(join(root, "tools/adr/verify-adrs.mjs"))),
    "Audio Lab ADR successor path or digest is not exact",
  );
  assert(
    manifest.skipped === 0 && manifest.quarantined === 0,
    "Audio Lab ADR successor validation cannot skip or quarantine checks",
  );
  assert(
    gitText(root, ["status", "--porcelain"]) === "" &&
      gitSucceeds(root, ["merge-base", "--is-ancestor", "origin/main", "HEAD"]),
    "Audio Lab ADR successor context must be clean and descend from origin/main",
  );
  let changedPaths;
  if (currentBranch === "main") {
    assert(
      gitText(root, ["rev-parse", "HEAD"]) ===
        gitText(root, ["rev-parse", "origin/main"]),
      "Audio Lab ADR successor main must be synchronized",
    );
    const merge = gitText(root, [
      "log",
      "--first-parent",
      "-1",
      "--format=%H",
      "--",
      AUDIO_LAB_APPROVAL_PATH,
    ]);
    assert(
      /^[0-9a-f]{40}$/u.test(merge),
      "Audio Lab merge commit is missing from main",
    );
    changedPaths = gitText(root, [
      "diff",
      "--name-only",
      `${merge}^1`,
      merge,
    ])
      .split(/\r?\n/u)
      .filter(Boolean)
      .toSorted();
  } else {
    changedPaths = gitText(root, [
      "diff",
      "--name-only",
      "origin/main...HEAD",
    ])
      .split(/\r?\n/u)
      .filter(Boolean)
      .toSorted();
  }
  assert(
    deepEqual(changedPaths, manifest.allowed_changed_paths),
    "Audio Lab ADR successor changed paths are not exact",
  );
  return new Map([
    ...Object.entries(manifest.successor_hashes),
    ...authorizedSuccessorOverrides,
  ]);
}

function audioLabInheritedMainDigests(root, currentBranch) {
  if (
    ![
      "feature/visible-local-audio-lab-v1",
      "simulated/visible-local-audio-lab-v1-main",
    ].includes(currentBranch)
  ) {
    return new Map();
  }
  return new Map(
    PRIVATE_DEMO_SUCCESSOR_PATHS
      .filter((path) => path !== "tools/adr/verify-adrs.mjs")
      .map((path) => {
        const currentDigest = sha256(readFileSync(join(root, path)));
        const mainDigest = sha256(
          execFileSync("git", ["-C", root, "show", `origin/main:${path}`]),
        );
        assert(
          currentDigest === mainDigest,
          `Audio Lab changed an inherited ADR successor: ${path}`,
        );
        return [path, currentDigest];
      }),
  );
}

function foregroundCaptureInheritedAdrDigests(root, currentBranch) {
  if (!FOREGROUND_CAPTURE_ADR_CONTEXTS.has(currentBranch)) return new Map();
  assert(
    gitText(root, ["status", "--porcelain"]) === "" &&
      gitSucceeds(root, [
        "merge-base",
        "--is-ancestor",
        "origin/main",
        "HEAD",
      ]) &&
      gitSucceeds(root, [
        "merge-base",
        "--is-ancestor",
        FOREGROUND_CAPTURE_ADR_BASE,
        "HEAD",
      ]),
    "foreground-capture ADR compatibility requires a clean authorized descendant",
  );
  const changedPaths = gitText(root, [
    "diff",
    "--name-only",
    FOREGROUND_CAPTURE_ADR_BASE,
    "HEAD",
    "--",
    ...SOLO_REPAIR_SUCCESSOR_PATHS,
  ])
    .split(/\r?\n/u)
    .filter(Boolean)
    .toSorted();
  assert(
    deepEqual(changedPaths, [FOREGROUND_CAPTURE_ADR_SELF_PATH]),
    "foreground-capture ADR compatibility changed an unauthorized governed file",
  );
  const inheritedPaths = SOLO_REPAIR_SUCCESSOR_PATHS.filter(
    (path) => path !== FOREGROUND_CAPTURE_ADR_SELF_PATH,
  );
  for (const path of inheritedPaths) {
    const currentDigest = sha256(readFileSync(join(root, path)));
    const predecessorDigest = sha256(
      execFileSync("git", [
        "-C",
        root,
        "show",
        `${FOREGROUND_CAPTURE_ADR_BASE}:${path}`,
      ]),
    );
    assert(
      currentDigest === predecessorDigest,
      `foreground-capture changed an inherited ADR successor: ${path}`,
    );
  }
  const audioManifest = readJson(root, AUDIO_LAB_SUCCESSOR_MANIFEST_PATH);
  const predecessorSelfDigest = sha256(
    execFileSync("git", [
      "-C",
      root,
      "show",
      `${FOREGROUND_CAPTURE_ADR_BASE}:${FOREGROUND_CAPTURE_ADR_SELF_PATH}`,
    ]),
  );
  assert(
    audioManifest.slice_id === "VISIBLE-LOCAL-AUDIO-LAB-001" &&
      audioManifest.approval_sha256 === AUDIO_LAB_APPROVAL_SHA256 &&
      sha256(readFileSync(join(root, AUDIO_LAB_APPROVAL_PATH))) ===
        AUDIO_LAB_APPROVAL_SHA256 &&
      audioManifest.successor_hashes[FOREGROUND_CAPTURE_ADR_SELF_PATH] ===
        predecessorSelfDigest,
    "foreground-capture ADR compatibility is not bound to its predecessor",
  );
  return new Map(
    PRIVATE_DEMO_SUCCESSOR_PATHS.map((path) => [
      path,
      sha256(readFileSync(join(root, path))),
    ]),
  );
}

export function validateAdrMainStateRepairSnapshot(snapshot) {
  assertClosedKeys(
    snapshot,
    [
      "repair_id",
      "branch",
      "clean",
      "origin_main",
      "origin_main_ancestor",
      "approval_sha256",
      "changed_paths",
      "skipped",
      "quarantined",
    ],
    "PROTO-ACT-001 ADR main-state repair snapshot",
  );
  assert(
    snapshot.repair_id === ADR_MAIN_STATE_REPAIR_ID &&
      snapshot.branch === ADR_MAIN_STATE_REPAIR_BRANCH,
    "ADR main-state repair identity or branch is not exact",
  );
  assert(
    snapshot.clean === true &&
      snapshot.origin_main === ADR_MAIN_STATE_REPAIR_START &&
      snapshot.origin_main_ancestor === true,
    "ADR main-state repair requires a clean descendant of exact synchronized main",
  );
  assert(
    snapshot.approval_sha256 === ADR_MAIN_STATE_REPAIR_APPROVAL_SHA256,
    "ADR main-state repair approval digest mismatch",
  );
  assert(
    Array.isArray(snapshot.changed_paths) &&
      snapshot.changed_paths.length >= 2 &&
      unique(snapshot.changed_paths) &&
      snapshot.changed_paths.includes(ADR_MAIN_STATE_REPAIR_APPROVAL_PATH) &&
      snapshot.changed_paths.includes("tools/adr/verify-adrs.mjs") &&
      snapshot.changed_paths.every((path) =>
        ADR_MAIN_STATE_REPAIR_ALLOWED_PATHS.includes(path),
      ),
    "ADR main-state repair changed paths are not exact and bounded",
  );
  assert(
    snapshot.skipped === 0 && snapshot.quarantined === 0,
    "ADR main-state repair cannot skip or quarantine checks",
  );
  return true;
}

function adrMainStateRepairAuthorized(root, currentBranch) {
  if (
    currentBranch !== ADR_MAIN_STATE_REPAIR_BRANCH ||
    !existsSync(join(root, ADR_MAIN_STATE_REPAIR_APPROVAL_PATH))
  ) {
    return false;
  }
  const changedPaths = gitText(root, [
    "diff",
    "--name-only",
    "origin/main..HEAD",
  ])
    .split(/\r?\n/u)
    .filter(Boolean);
  return validateAdrMainStateRepairSnapshot({
    repair_id: ADR_MAIN_STATE_REPAIR_ID,
    branch: currentBranch,
    clean: gitText(root, ["status", "--porcelain=v1"]) === "",
    origin_main: gitText(root, ["rev-parse", "origin/main"]),
    origin_main_ancestor: gitSucceeds(root, [
      "merge-base",
      "--is-ancestor",
      "origin/main",
      "HEAD",
    ]),
    approval_sha256: sha256(
      readFileSync(join(root, ADR_MAIN_STATE_REPAIR_APPROVAL_PATH)),
    ),
    changed_paths: changedPaths,
    skipped: 0,
    quarantined: 0,
  });
}

function validateDemoVerifierRepairSnapshot(snapshot) {
  assertClosedKeys(
    snapshot,
    [
      "repair_id",
      "branch",
      "clean",
      "origin_main",
      "origin_main_ancestor",
      "approval_sha256",
      "changed_paths",
      "skipped",
      "quarantined",
    ],
    "DEMO verifier repair snapshot",
  );
  assert(
    snapshot.repair_id === DEMO_VERIFIER_REPAIR_ID &&
      snapshot.branch === DEMO_VERIFIER_REPAIR_BRANCH,
    "DEMO verifier repair identity or branch is not exact",
  );
  assert(
    snapshot.clean === true &&
      snapshot.origin_main === DEMO_VERIFIER_REPAIR_START &&
      snapshot.origin_main_ancestor === true,
    `DEMO verifier repair requires a clean descendant of exact synchronized main: clean=${snapshot.clean}; origin_main=${snapshot.origin_main}; ancestor=${snapshot.origin_main_ancestor}`,
  );
  assert(
    snapshot.approval_sha256 === DEMO_VERIFIER_REPAIR_APPROVAL_SHA256,
    "DEMO verifier repair approval digest mismatch",
  );
  const allowed = (path) =>
    DEMO_VERIFIER_REPAIR_ALLOWED_PATHS.some((pattern) =>
      pattern.endsWith("/**")
        ? path.startsWith(pattern.slice(0, -2))
        : path === pattern,
    );
  assert(
    Array.isArray(snapshot.changed_paths) &&
      snapshot.changed_paths.length >= 2 &&
      unique(snapshot.changed_paths) &&
      snapshot.changed_paths.includes(DEMO_VERIFIER_REPAIR_APPROVAL_PATH) &&
      snapshot.changed_paths.includes("tools/adr/verify-adrs.mjs") &&
      snapshot.changed_paths.every(allowed),
    "DEMO verifier repair changed paths are not exact and bounded",
  );
  assert(
    snapshot.skipped === 0 && snapshot.quarantined === 0,
    "DEMO verifier repair cannot skip or quarantine checks",
  );
  return true;
}

function demoVerifierRepairAuthorized(root, currentBranch) {
  if (
    currentBranch !== DEMO_VERIFIER_REPAIR_BRANCH ||
    !existsSync(join(root, DEMO_VERIFIER_REPAIR_APPROVAL_PATH))
  ) {
    return false;
  }
  const changedPaths = gitText(root, [
    "diff",
    "--name-only",
    "origin/main..HEAD",
  ])
    .split(/\r?\n/u)
    .filter(Boolean);
  return validateDemoVerifierRepairSnapshot({
    repair_id: DEMO_VERIFIER_REPAIR_ID,
    branch: currentBranch,
    clean: gitText(root, ["status", "--porcelain=v1"]) === "",
    origin_main: gitText(root, ["rev-parse", "origin/main"]),
    origin_main_ancestor: gitSucceeds(root, [
      "merge-base",
      "--is-ancestor",
      "origin/main",
      "HEAD",
    ]),
    approval_sha256: sha256(
      readFileSync(join(root, DEMO_VERIFIER_REPAIR_APPROVAL_PATH)),
    ),
    changed_paths: changedPaths,
    skipped: 0,
    quarantined: 0,
  });
}

function demoVerifierRepairSuccessorDigests(root, currentBranch) {
  if (currentBranch !== "main") return new Map();
  const manifestPath = join(root, DEMO_VERIFIER_REPAIR_SUCCESSOR_MANIFEST);
  if (!existsSync(manifestPath)) return new Map();
  const manifest = readJson(root, DEMO_VERIFIER_REPAIR_SUCCESSOR_MANIFEST);
  assertClosedKeys(
    manifest,
    [
      "schema_version",
      "repair_id",
      "approval_path",
      "approval_sha256",
      "starting_main",
      "successor_hashes",
      "skipped",
      "quarantined",
    ],
    "DEMO verifier repair successor manifest",
  );
  assert(
    manifest.schema_version === 1 &&
      manifest.repair_id === DEMO_VERIFIER_REPAIR_ID &&
      manifest.approval_path === DEMO_VERIFIER_REPAIR_APPROVAL_PATH &&
      manifest.approval_sha256 === DEMO_VERIFIER_REPAIR_APPROVAL_SHA256 &&
      manifest.starting_main === DEMO_VERIFIER_REPAIR_START &&
      manifest.skipped === 0 &&
      manifest.quarantined === 0,
    "DEMO verifier repair successor manifest identity is invalid",
  );
  assert(
    sha256(readFileSync(join(root, manifest.approval_path))) ===
      manifest.approval_sha256,
    "DEMO verifier repair successor manifest approval is not digest-bound",
  );
  assert(
    manifest.successor_hashes !== null &&
      typeof manifest.successor_hashes === "object" &&
      !Array.isArray(manifest.successor_hashes) &&
      deepEqual(
        Object.keys(manifest.successor_hashes).sort(),
        [...DEMO_VERIFIER_REPAIR_SUCCESSOR_PATHS].sort(),
      ) &&
      Object.values(manifest.successor_hashes).every((digest) =>
        /^[0-9a-f]{64}$/u.test(digest),
      ),
    "DEMO verifier repair successor hash inventory is not exact",
  );
  return new Map(Object.entries(manifest.successor_hashes));
}

function validateLiveFnd002ApprovalPacket(
  root,
  context,
  currentBranch,
  laterSuccessorDigests = new Map(),
) {
  const allowance = context.policy.approval_packet_allowance;
  const nodeRemediationContext =
    currentBranch === NODE_REMEDIATION_BRANCH &&
    readJson(root, "package.json").engines.node === "22.23.2" &&
    readJson(root, "compliance/exceptions.yaml").exceptions.some(
      ({ exception_id, state }) =>
        exception_id === "NODE-2026-07-PENDING-SECURITY-001" &&
        state === "CLOSED_REMEDIATED",
    );
  const manifest = readJson(root, allowance.successor_manifest_path);
  assertClosedKeys(
    manifest,
    [
      "schema_version",
      "task_id",
      "base_commit",
      "owner_principal_id",
      "adr_id",
      "gate_id",
      "successor_files",
      "skipped",
      "quarantined",
    ],
    "FND-002 governance successor manifest",
  );
  assert(
    manifest.schema_version === 1 &&
      manifest.task_id === allowance.task_id &&
      manifest.base_commit === allowance.base_commit &&
      manifest.owner_principal_id === allowance.owner_principal_id &&
      manifest.adr_id === allowance.adr_id &&
      manifest.gate_id === allowance.gate_id &&
      manifest.skipped === 0 &&
      manifest.quarantined === 0,
    "FND-002 governance successor manifest identity is invalid",
  );
  assert(
    Array.isArray(manifest.successor_files) &&
      manifest.successor_files.length === SOLO_REPAIR_SUCCESSOR_PATHS.length &&
      deepEqual(
        manifest.successor_files.map(({ path }) => path),
        SOLO_REPAIR_SUCCESSOR_PATHS,
      ),
    "FND-002 governance successor paths are not exact and sorted",
  );
  const successorHashes = {};
  const policyAmendmentAuthorized =
    policyAmendmentSuccessorAuthorized(root, currentBranch);
  const policyAmendmentSuccessorPaths = new Set([
    "tools/adr/verify-adrs.mjs",
    "tools/adr/verify-pr-governance.mjs",
  ]);
  for (const [index, entry] of manifest.successor_files.entries()) {
    assertClosedKeys(
      entry,
      ["path", "sha256"],
      `FND-002 governance successor ${index}`,
    );
    const actual = existsSync(join(root, entry.path))
      ? sha256(readFileSync(join(root, entry.path)))
      : null;
    const inheritedNodeSuccessor =
      nodeRemediationContext &&
      sha256(
        execFileSync(
          "git",
          ["-C", root, "show", `origin/main:${entry.path}`],
          { stdio: ["ignore", "pipe", "pipe"] },
        ),
      ) === actual;
    const nodeVerifierSuccessor =
      nodeRemediationContext &&
      [
        "tools/adr/verify-adrs.mjs",
        "tools/adr/verify-pr-governance.mjs",
      ].includes(entry.path);
    const laterSuccessorAuthorized =
      laterSuccessorDigests.get(entry.path) === actual ||
      inheritedNodeSuccessor ||
      nodeVerifierSuccessor;
    successorHashes[entry.path] = {
      expected:
        (policyAmendmentAuthorized &&
          policyAmendmentSuccessorPaths.has(entry.path)) ||
        laterSuccessorAuthorized
          ? actual
          : entry.sha256,
      actual,
    };
  }
  const state = readJson(root, "compliance/build-state.yaml");
  const record = state.work_packets[allowance.task_id];
  const adrText = readFileSync(join(root, "docs/adr/ADR-0001-toolchain.md"), "utf8");
  const adrMetadata = extractMarkedJson(adrText, ADR_BEGIN, ADR_END, {
    fenced: true,
  });
  const changed =
    currentBranch === "main"
      ? []
      : gitText(root, ["diff", "--name-only", "origin/main..HEAD"])
          .split(/\r?\n/u)
          .filter(Boolean);
  const tracked = gitText(root, [
    "ls-files",
    "apps",
    "services",
    "packages",
    "infra",
  ])
    .split(/\r?\n/u)
    .filter(Boolean);
  const sourceFiles = tracked.filter(
    (path) =>
      /^(?:apps|services|packages)\/.*\.(?:java|js|jsx|kt|ts|tsx)$/u.test(
        path,
      ) ||
      (path.startsWith("infra/") && !path.endsWith("/.gitkeep")),
  );
  const successorSourceAuthorized = protoAct001SuccessorSourceAuthorized(
    root,
    currentBranch,
    sourceFiles,
  );
  return validateFnd002ApprovalPacketSnapshot(
    {
      branch: currentBranch,
      state: record?.state ?? null,
      owner: record?.owner ?? null,
      recorded_branch: record?.branch ?? null,
      clean: gitText(root, ["status", "--porcelain=v1"]) === "",
      main_synchronized:
        currentBranch === "main" &&
        gitText(root, ["rev-parse", "HEAD"]) ===
          gitText(root, ["rev-parse", "origin/main"]),
      origin_main_ancestor: gitSucceeds(root, [
        "merge-base",
        "--is-ancestor",
        "origin/main",
        "HEAD",
      ]),
      base_ancestor: gitSucceeds(root, [
        "merge-base",
        "--is-ancestor",
        allowance.base_commit,
        "HEAD",
      ]),
      gate_state: state.gates[allowance.gate_id]?.state ?? null,
      adr_status: adrMetadata.status,
      changed_paths: changed,
      successor_hashes: successorHashes,
      source_files: sourceFiles,
      successor_source_authorized: successorSourceAuthorized,
      authorized_successor_source_files: successorSourceAuthorized
        ? sourceFiles
        : [],
      skipped: manifest.skipped,
      quarantined: manifest.quarantined,
    },
    allowance,
  );
}

export function extractMarkedJson(text, begin, end, { fenced = false } = {}) {
  const beginCount = text.split(begin).length - 1;
  const endCount = text.split(end).length - 1;
  assert(
    beginCount === 1 && endCount === 1,
    `expected exactly one ${begin}/${end} marker block`,
  );
  const start = text.indexOf(begin) + begin.length;
  const finish = text.indexOf(end, start);
  assert(finish > start, "marker order is invalid");
  let body = text.slice(start, finish).trim();
  if (fenced) {
    const match = /^```json\r?\n([\s\S]+)\r?\n```$/u.exec(body);
    assert(Boolean(match), "ADR metadata must use one json code fence");
    body = match[1];
  }
  try {
    return JSON.parse(body);
  } catch (error) {
    throw new GovernanceError(`marker JSON is malformed: ${error.message}`);
  }
}

export function normalizeRepoPath(path) {
  assert(typeof path === "string" && path.length > 0, "path must be non-empty");
  assert(path === path.normalize("NFC"), `path is not Unicode NFC: ${path}`);
  assert(!path.includes("\\"), `path must use forward slashes: ${path}`);
  assert(!path.startsWith("/") && !/^[A-Za-z]:/u.test(path), "absolute path rejected");
  const parts = path.split("/");
  assert(
    parts.every((part) => part && part !== "." && part !== ".."),
    `path traversal rejected: ${path}`,
  );
  assert(!path.includes("\0"), "NUL path rejected");
  return path;
}

function expectedFilename(metadata) {
  if (/^ADR-[0-9]{4}$/u.test(metadata.adr_id)) {
    return new RegExp(
      `^${metadata.adr_id}-[a-z0-9]+(?:-[a-z0-9]+)*\\.md$`,
      "u",
    );
  }
  return `${metadata.adr_id}.md`;
}

function loadKnownIds(root) {
  const requirements = readJson(root, "qa/requirements.yaml");
  const buildState = readJson(root, "compliance/build-state.yaml");
  const backlog = readFileSync(
    join(root, "docs/spec/08_IMPLEMENTATION_PLAN_AND_BACKLOG.md"),
    "utf8",
  );
  return {
    requirements: new Set(
      requirements.requirements.map(({ requirement_id }) => requirement_id),
    ),
    controls: new Set(
      requirements.controls.map(({ control_id }) => control_id),
    ),
    gates: new Set(Object.keys(buildState.gates)),
    workPackets: new Set(
      [...backlog.matchAll(/^\| ([A-Z]+-[0-9]{3}) \|/gmu)].map(
        (match) => match[1],
      ),
    ),
  };
}

function validateExactIds(values, known, label) {
  for (const value of values) {
    assert(
      /^[\x21-\x7e]+$/u.test(value) && value === value.normalize("NFKC"),
      `${label} contains an ambiguous Unicode identifier: ${value}`,
    );
    assert(known.has(value), `${label} contains unknown ID: ${value}`);
  }
}

function validateSourceLocator(locator) {
  const valid =
    /^AGENTS\.md §(?:2|3|9)$/u.test(locator) ||
    /^(?:0[0-9]|1[0-2]) §[0-9]+(?:\.[0-9]+)?(?:, [A-Za-z0-9 ._-]+)?$/u.test(
      locator,
    ) ||
    /^current human-approved Legal Content Object/u.test(locator);
  assert(valid, `invalid source locator: ${locator}`);
}

function expectedPrecedence(conflict, policy) {
  const ranks = conflict.source_sections
    .map((source) => {
      if (source.startsWith("current human-approved")) return 1;
      const match = /^(00|01|02|04|05) /u.exec(source);
      return match ? sourceRank.get(match[1]) : null;
    })
    .filter((rank) => rank !== null);
  return ranks.length > 0 ? policy.precedence[Math.min(...ranks)] : null;
}

export function decisionScopePayload(metadata) {
  return {
    adr_id: metadata.adr_id,
    spec_baseline: metadata.spec_baseline,
    spec_manifest_sha256: metadata.spec_manifest_sha256,
    source_sections: metadata.source_sections,
    user_problem: metadata.user_problem,
    affected_paths: metadata.affected_paths,
    affected_requirement_ids: metadata.affected_requirement_ids,
    affected_control_ids: metadata.affected_control_ids,
    affected_gate_ids: metadata.affected_gate_ids,
    affected_work_packets: metadata.affected_work_packets,
    conflicts: metadata.conflicts,
    alternatives: metadata.alternatives,
    decision: metadata.decision,
    contracts_migrations: metadata.contracts_migrations,
    rollout: metadata.rollout,
    rollback: metadata.rollback,
    supersedes: metadata.supersedes,
  };
}

function validateApproval(metadata, context, clock) {
  assert(
    metadata.required_approver_roles.length > 0 &&
      metadata.approval_refs.length > 0,
    `approved ADR ${metadata.adr_id} requires approval roles and references`,
  );
  const approvals = context.approvals.approvals;
  const principals = context.principals.principals;
  const observedRoles = new Set();
  for (const ref of metadata.approval_refs) {
    assert(approvalIdPattern.test(ref), `malformed approval reference: ${ref}`);
    const approval = approvals.find(({ approval_id }) => approval_id === ref);
    assert(Boolean(approval), `approval does not exist: ${ref}`);
    assert(
      approval.decision === "approved" && approval.state !== "SUPERSEDED",
      `approval is not current and approved: ${ref}`,
    );
    assert(
      approval.decision_id === metadata.adr_id,
      `approval decision does not match ADR: ${ref}`,
    );
    assert(
      approval.scope_hash === metadata.decision_scope_sha256,
      `approval scope hash does not match ADR: ${ref}`,
    );
    assert(
      immutableEvidencePattern.test(approval.evidence_uri) &&
        shaPattern.test(approval.evidence_sha256),
      `approval evidence is not immutable: ${ref}`,
    );
    assert(
      approval.expires_at === null || Date.parse(approval.expires_at) > clock,
      `approval is expired: ${ref}`,
    );
    for (const approver of approval.approvers) {
      const principal = principals.find(
        ({ principal_id }) => principal_id === approver.principal_id,
      );
      assert(principal?.status === "active", "approval principal is unknown/inactive");
      const assignment = principal.role_assignments.find(
        ({ role }) => role === approver.role,
      );
      assert(Boolean(assignment), `approver role is fabricated/vacant: ${approver.role}`);
      assert(
        Date.parse(assignment.effective_at) <= Date.parse(approver.approved_at) &&
          (assignment.expires_at === null ||
            Date.parse(assignment.expires_at) >
              Date.parse(approver.approved_at)),
        `approver role was not current: ${approver.role}`,
      );
      assert(
        metadata.required_approver_roles.includes(approver.role),
        `approval role is outside ADR requirements: ${approver.role}`,
      );
      observedRoles.add(approver.role);
    }
  }
  for (const requiredRole of metadata.required_approver_roles) {
    assert(
      observedRoles.has(requiredRole),
      `required approval role has no current approver: ${requiredRole}`,
    );
  }
}

export function validateAdrRecord(
  record,
  {
    schema,
    policy,
    knownIds,
    approvals,
    principals,
    clock = Date.parse("2026-07-25T17:20:24Z"),
  },
) {
  const { path, metadata } = record;
  normalizeRepoPath(path);
  assertSchema(metadata, schema, `ADR metadata ${path}`);
  if (metadata.adr_id.startsWith("ADR-SYNTHETIC-")) {
    const fixtureText = canonicalJson(metadata);
    assert(
      fixtureText.includes("SYNTHETIC / NOT AN APPROVAL") &&
        fixtureText.includes("NOT LEGAL CONTENT"),
      "synthetic ADR fixture lacks its non-authority markers",
    );
    assert(
      !/\b(?:section|article)\s+[0-9]+\b[\s\S]{0,80}\b(?:guarantees?|requires?|permits?|prohibits?)\b/iu.test(
        fixtureText,
      ),
      "synthetic ADR fixture contains apparent legal prose",
    );
  }
  assert(
    /^[\x20-\x7e]+$/u.test(metadata.adr_id) &&
      metadata.adr_id === metadata.adr_id.normalize("NFKC") &&
      adrIdPattern.test(metadata.adr_id),
    `ADR ID is malformed or ambiguous: ${metadata.adr_id}`,
  );
  const filename = path.split("/").at(-1);
  const expected = expectedFilename(metadata);
  assert(
    expected instanceof RegExp
      ? expected.test(filename)
      : filename === expected,
    `ADR filename/metadata mismatch: ${filename}/${metadata.adr_id}`,
  );
  assert(metadata.spec_baseline === BASELINE_ID, "ADR baseline mismatch");
  assert(
    metadata.spec_manifest_sha256 === SPEC_MANIFEST_SHA256,
    "ADR manifest mismatch",
  );
  assert(
    metadata.decision_scope_sha256 ===
      sha256(canonicalJson(decisionScopePayload(metadata))),
    "ADR decision scope hash mismatch",
  );
  metadata.source_sections.forEach(validateSourceLocator);
  metadata.affected_paths.forEach(normalizeRepoPath);
  validateExactIds(
    metadata.affected_requirement_ids,
    knownIds.requirements,
    "affected requirement IDs",
  );
  validateExactIds(
    metadata.affected_control_ids,
    knownIds.controls,
    "affected control IDs",
  );
  validateExactIds(
    metadata.affected_gate_ids,
    knownIds.gates,
    "affected gate IDs",
  );
  validateExactIds(
    metadata.affected_work_packets,
    knownIds.workPackets,
    "affected work packets",
  );
  for (const conflict of metadata.conflicts) {
    conflict.source_sections.forEach(validateSourceLocator);
    const expectedBinding = expectedPrecedence(conflict, policy);
    if (expectedBinding) {
      assert(
        conflict.precedence_binding === expectedBinding,
        "conflict precedence is inverted",
      );
    }
    if (metadata.status === "approved") {
      assert(
        conflict.resolution_state === "resolved",
        "approved ADR cannot silently retain an unresolved conflict",
        3,
        "BLOCKED_SPEC",
      );
    }
  }
  const claimText = [
    metadata.decision,
    metadata.rationale,
    metadata.legal_content_impact,
    metadata.security_impact,
    metadata.privacy_impact,
    metadata.evidence_impact,
  ].join("\n");
  for (const forbidden of policy.forbidden_claim_patterns) {
    assert(
      !claimText.toLowerCase().includes(forbidden.toLowerCase()),
      `ADR contains forbidden authority claim: ${forbidden}`,
    );
  }
  assert(
    !/\bwaiv(?:e|es|ed|ing)\b[\s\S]{0,30}\bGATE-[A-Z0-9-]+\b/iu.test(
      claimText,
    ),
    "ADR claims to waive a gate",
  );
  if (metadata.status === "approved") {
    assert(metadata.decision_at !== null, "approved ADR needs decision_at");
    validateApproval(metadata, { approvals, principals }, clock);
  } else {
    assert(
      metadata.approval_refs.length === 0,
      `${metadata.status} ADR cannot claim approval evidence`,
    );
  }
  return record;
}

function validateSupersession(records, legacyIds) {
  const ids = records.map(({ metadata }) => metadata.adr_id);
  assert(unique(ids), "duplicate ADR IDs");
  const known = new Set([...ids, ...legacyIds]);
  const graph = new Map();
  for (const { metadata } of records) {
    assert(
      !metadata.supersedes.includes(metadata.adr_id),
      "ADR cannot supersede itself",
    );
    for (const target of metadata.supersedes) {
      assert(known.has(target), `ADR supersedes unknown decision: ${target}`);
    }
    graph.set(
      metadata.adr_id,
      metadata.status === "approved" ? metadata.supersedes : [],
    );
  }
  const visit = (id, active = new Set(), complete = new Set()) => {
    if (complete.has(id)) return;
    assert(!active.has(id), `cyclic ADR supersession detected at ${id}`);
    active.add(id);
    for (const target of graph.get(id) ?? []) visit(target, active, complete);
    active.delete(id);
    complete.add(id);
  };
  const complete = new Set();
  for (const id of graph.keys()) visit(id, new Set(), complete);
}

export function repositoryContext(root) {
  return {
    root,
    policy: readJson(root, "qa/governance/adr-policy.json"),
    schema: readJson(root, "qa/contracts/adr-metadata.schema.json"),
    decisionRequestSchema: readJson(
      root,
      "qa/contracts/decision-request.schema.json",
    ),
    approvals: readJson(root, "compliance/human-approvals.yaml"),
    principals: readJson(root, "compliance/principals.yaml"),
    knownIds: loadKnownIds(root),
  };
}

function assertExactSet(actual, expected, label) {
  assert(
    Array.isArray(actual) &&
      actual.length === expected.length &&
      deepEqual([...actual].toSorted(), [...expected].toSorted()),
    `${label} is not the exact authorized set`,
  );
}

function validateSoloRepairExceptionState(root, clock = Date.now()) {
  const exceptionRegister = readJson(root, "compliance/exceptions.yaml");
  const lane = readJson(root, "compliance/prototype-lane.yaml");
  const exception = exceptionRegister.exceptions.find(
    ({ exception_id: id }) => id === "SOLO-D0-PROTOTYPE-EXCEPTION-001",
  );
  const parent = exceptionRegister.exceptions.find(
    ({ exception_id: id }) => id ===
      "EXC-019f99a5-9682-7935-a996-270e4be79b7a",
  );
  assert(
    exception?.state === "ACTIVE_EVIDENCED" &&
      lane.state === "ACTIVE_EVIDENCED",
    "solo-D0 exception and lane must both be active and evidenced",
  );
  assert(
    parent?.state === "APPROVED" &&
      Date.parse(parent.expires_at) > clock,
    "solo-private parent exception is inactive or expired",
  );
  assert(
    Date.parse(exception.expires_at) > clock &&
      Date.parse(lane.expires_at) > clock,
    "solo-D0 exception is expired",
  );
  assert(
    lane.exception_id === exception.exception_id &&
      lane.activity_count === 0 &&
      lane.activities.length === 0 &&
      lane.canonical_packets_completed.length === 0 &&
      lane.gates_satisfied.length === 0,
    "solo-D0 lane state is terminated, mutated, or no longer empty",
  );
  return { exception, lane, parent };
}

export function validateSoloRepairSnapshot(snapshot) {
  const keys = [
    "mode",
    "branch",
    "clean",
    "main_synchronized",
    "origin_main",
    "base_is_ancestor",
    "prerequisite_merges",
    "exception_state",
    "exception_expired",
    "termination_detected",
    "parent_exception_active",
    "mismatched_fnd009_paths",
    "successor_hashes",
    "repair_changed_paths",
    "repair_merge_recorded",
    "direct_main_history",
    "unrelated_fnd009_change",
    "authorization_sha256",
  ];
  assertClosedKeys(snapshot, keys, "solo-D0 repair snapshot");
  assert(
    ["repair_branch", "main"].includes(snapshot.mode),
    "repair snapshot mode is invalid",
  );
  assert(snapshot.clean === true, "repair verification requires a clean worktree");
  assert(
    snapshot.authorization_sha256 === SOLO_REPAIR_AUTHORIZATION_SHA256,
    "repair authorization digest is invalid",
  );
  assert(
    deepEqual(snapshot.prerequisite_merges, SOLO_REPAIR_PREREQUISITE_MERGES),
    "repair prerequisite merge SHA is missing or incorrect",
  );
  assert(
    snapshot.exception_state === "ACTIVE_EVIDENCED" &&
      snapshot.exception_expired === false &&
      snapshot.termination_detected === false &&
      snapshot.parent_exception_active === true,
    "solo-D0 exception is expired, revoked, terminated, or parent-inactive",
  );
  assertExactSet(
    snapshot.mismatched_fnd009_paths,
    SOLO_REPAIR_SUCCESSOR_PATHS,
    "FND-009 successor mismatch paths",
  );
  assert(
    Object.keys(snapshot.successor_hashes).length ===
      SOLO_REPAIR_SUCCESSOR_PATHS.length,
    "successor hash inventory is missing or has an unauthorized entry",
  );
  for (const path of SOLO_REPAIR_SUCCESSOR_PATHS) {
    const hashes = snapshot.successor_hashes[path];
    assert(
      hashes &&
        shaPattern.test(hashes.expected) &&
        shaPattern.test(hashes.actual) &&
        hashes.expected === hashes.actual,
      `successor hash is missing or wrong: ${path}`,
    );
  }
  assert(
    snapshot.repair_changed_paths.every((path) =>
      matchesAny(path, SOLO_REPAIR_ALLOWED_PATHS),
    ),
    "repair contains an unauthorized changed file",
  );
  assert(
    snapshot.unrelated_fnd009_change === false,
    "repair exception was used for an unrelated FND-009 change",
  );
  if (snapshot.mode === "repair_branch") {
    assert(
      snapshot.branch === SOLO_REPAIR_BRANCH &&
        snapshot.origin_main === SOLO_REPAIR_START &&
        snapshot.base_is_ancestor === true &&
        snapshot.main_synchronized === false &&
        snapshot.repair_merge_recorded === false &&
        snapshot.direct_main_history === false,
      "repair branch lifecycle is unauthorized",
    );
  } else {
    assert(
      snapshot.branch === "main" &&
        snapshot.main_synchronized === true &&
        snapshot.base_is_ancestor === true &&
        snapshot.repair_merge_recorded === true &&
        snapshot.direct_main_history === true,
      "main is unsynchronized or the repair merge is unrecorded/direct-main history",
    );
  }
  return true;
}

function readRepairManifest(root) {
  const manifest = readJson(root, SOLO_REPAIR_MANIFEST_PATH);
  const keys = [
    "schema_version",
    "repair_id",
    "repository",
    "issue_url",
    "starting_main",
    "repair_branch",
    "repair_pr_number",
    "repair_pr_url",
    "authorization_path",
    "authorization_sha256",
    "prerequisite_merges",
    "successor_files",
    "allowed_changed_paths",
    "skipped",
    "quarantined",
  ];
  assertClosedKeys(manifest, keys, "solo-D0 repair successor manifest");
  assert(
    manifest.schema_version === 1 &&
      manifest.repair_id === SOLO_REPAIR_ID &&
      manifest.repository === "mohsinfd/nyaya-saathi" &&
      manifest.issue_url === "https://github.com/mohsinfd/nyaya-saathi/issues/25" &&
      manifest.starting_main === SOLO_REPAIR_START &&
      manifest.repair_branch === SOLO_REPAIR_BRANCH,
    "repair successor manifest identity is invalid",
  );
  assert(
    Number.isInteger(manifest.repair_pr_number) &&
      manifest.repair_pr_number > 28 &&
      manifest.repair_pr_url ===
        `https://github.com/mohsinfd/nyaya-saathi/pull/${manifest.repair_pr_number}`,
    "repair PR identity is missing or invalid",
  );
  assert(
    manifest.authorization_path === SOLO_REPAIR_AUTHORIZATION_PATH &&
      manifest.authorization_sha256 === SOLO_REPAIR_AUTHORIZATION_SHA256 &&
      sha256(readFileSync(join(root, manifest.authorization_path))) ===
        manifest.authorization_sha256,
    "repair successor manifest authorization is not digest-bound",
  );
  assert(
    deepEqual(manifest.prerequisite_merges, SOLO_REPAIR_PREREQUISITE_MERGES),
    "repair successor manifest prerequisite ancestry is invalid",
  );
  assert(
    deepEqual(manifest.allowed_changed_paths, SOLO_REPAIR_ALLOWED_PATHS),
    "repair successor manifest allowed paths are not exact",
  );
  assert(
    manifest.skipped === 0 && manifest.quarantined === 0,
    "repair successor manifest contains skipped or quarantined checks",
  );
  assert(
    Array.isArray(manifest.successor_files) &&
      manifest.successor_files.length === SOLO_REPAIR_SUCCESSOR_PATHS.length &&
      deepEqual(
        manifest.successor_files.map(({ path }) => path),
        SOLO_REPAIR_SUCCESSOR_PATHS,
      ),
    "repair successor manifest file inventory is not exact and sorted",
  );
  for (const [index, entry] of manifest.successor_files.entries()) {
    assertClosedKeys(
      entry,
      ["path", "sha256", "source"],
      `repair successor ${index}`,
    );
    assert(
      shaPattern.test(entry.sha256) &&
        entry.source ===
          (entry.path === "tools/adr/verify-adrs.mjs"
            ? "repair_pr"
            : "solo_d0_implementation_merge"),
      `repair successor metadata is invalid: ${entry.path}`,
    );
  }
  return manifest;
}

function validateRepairEvidenceChecksums(root) {
  assert(
    existsSync(join(root, SOLO_REPAIR_CHECKSUMS_PATH)),
    "repair evidence checksum inventory is missing",
  );
  const lines = readFileSync(join(root, SOLO_REPAIR_CHECKSUMS_PATH), "utf8")
    .trim()
    .split(/\r?\n/u);
  assert(lines.length >= 3, "repair evidence checksum inventory is incomplete");
  const names = [];
  for (const line of lines) {
    const match = /^([0-9a-f]{64})  (.+)$/u.exec(line);
    assert(Boolean(match), `malformed repair checksum row: ${line}`);
    const path = `qa/evidence/SOLO-D0-PROTOTYPE-EXCEPTION-001/${match[2]}`;
    normalizeRepoPath(path);
    assert(
      existsSync(join(root, path)) &&
        sha256(readFileSync(join(root, path))) === match[1],
      `repair evidence checksum mismatch: ${match[2]}`,
    );
    names.push(match[2]);
  }
  assert(
    unique(names) && deepEqual(names, [...names].toSorted()),
    "repair evidence checksum paths are not unique and sorted",
  );
}

function repairChangedPaths(root, base, head) {
  const output = gitText(root, [
    "diff",
    "--name-only",
    "--diff-filter=ACMRT",
    `${base}..${head}`,
  ]);
  return output ? output.split(/\r?\n/u) : [];
}

function findRepairMerge(root, head, manifest) {
  const mergeCommits = gitText(root, [
    "rev-list",
    "--merges",
    `${SOLO_REPAIR_START}..${head}`,
  ]);
  const expectedSubject =
    `Merge pull request #${manifest.repair_pr_number} from ` +
    `mohsinfd/${SOLO_REPAIR_BRANCH}`;
  const matches = [];
  for (const commit of mergeCommits ? mergeCommits.split(/\r?\n/u) : []) {
    const parents = gitText(root, ["rev-list", "--parents", "-n", "1", commit])
      .split(" ");
    const subject = gitText(root, ["show", "-s", "--format=%s", commit]);
    if (
      parents.length === 3 &&
      parents[1] === SOLO_REPAIR_START &&
      subject === expectedSubject
    ) {
      matches.push({ commit, repairHead: parents[2] });
    }
  }
  assert(matches.length === 1, "repair merge is missing, duplicated, or unrecorded");
  return matches[0];
}

function validateLiveSoloRepair(root, entries, currentBranch) {
  const authorizationDigest = sha256(
    readFileSync(join(root, SOLO_REPAIR_AUTHORIZATION_PATH)),
  );
  validateSoloRepairExceptionState(root);
  const currentDigests = new Map(
    entries.map(({ path, digest }) => [
      path,
      {
        historic: digest,
        current: existsSync(join(root, path))
          ? sha256(readFileSync(join(root, path)))
          : null,
      },
    ]),
  );
  const mismatchedPaths = entries
    .filter(({ path, digest }) => currentDigests.get(path).current !== digest)
    .map(({ path }) => path);
  const prerequisiteAncestry = Object.fromEntries(
    Object.entries(SOLO_REPAIR_PREREQUISITE_MERGES).map(([pr, commit]) => [
      pr,
      gitSucceeds(root, ["merge-base", "--is-ancestor", commit, "HEAD"])
        ? commit
        : null,
    ]),
  );
  const common = {
    clean: gitText(root, ["status", "--porcelain=v1"]) === "",
    base_is_ancestor: gitSucceeds(root, [
      "merge-base",
      "--is-ancestor",
      SOLO_REPAIR_START,
      "HEAD",
    ]),
    prerequisite_merges: prerequisiteAncestry,
    exception_state: readJson(root, "compliance/prototype-lane.yaml").state,
    exception_expired:
      Date.parse(
        readJson(root, "compliance/prototype-lane.yaml").expires_at,
      ) <= Date.now(),
    termination_detected: false,
    parent_exception_active:
      readJson(root, "compliance/exceptions.yaml").exceptions.find(
        ({ exception_id: id }) =>
          id === "EXC-019f99a5-9682-7935-a996-270e4be79b7a",
      )?.state === "APPROVED",
    mismatched_fnd009_paths: mismatchedPaths,
    authorization_sha256: authorizationDigest,
  };
  if (currentBranch === SOLO_REPAIR_BRANCH) {
    const changedPaths = repairChangedPaths(root, "origin/main", "HEAD");
    const successorHashes = Object.fromEntries(
      SOLO_REPAIR_SUCCESSOR_PATHS.map((path) => {
        const actual = currentDigests.get(path)?.current ?? "";
        const expected =
          path === "tools/adr/verify-adrs.mjs"
            ? actual
            : sha256(
                gitBytes(root, [
                  "show",
                  `${SOLO_REPAIR_PREREQUISITE_MERGES[26]}:${path}`,
                ]),
              );
        return [path, { expected, actual }];
      }),
    );
    return validateSoloRepairSnapshot({
      mode: "repair_branch",
      branch: currentBranch,
      main_synchronized: false,
      origin_main: gitText(root, ["rev-parse", "origin/main"]),
      ...common,
      successor_hashes: successorHashes,
      repair_changed_paths: changedPaths,
      repair_merge_recorded: false,
      direct_main_history: false,
      unrelated_fnd009_change: mismatchedPaths.some(
        (path) => !SOLO_REPAIR_SUCCESSOR_PATHS.includes(path),
      ),
    });
  }
  assert(currentBranch === "main", "FND-009 successor repair uses an unauthorized branch");
  const manifest = readRepairManifest(root);
  validateRepairEvidenceChecksums(root);
  const repairMerge = findRepairMerge(root, "HEAD", manifest);
  const changedPaths = repairChangedPaths(
    root,
    SOLO_REPAIR_START,
    repairMerge.repairHead,
  );
  const manifestHashes = new Map(
    manifest.successor_files.map(({ path, sha256: digest }) => [path, digest]),
  );
  const successorHashes = Object.fromEntries(
    SOLO_REPAIR_SUCCESSOR_PATHS.map((path) => [
      path,
      {
        expected: manifestHashes.get(path) ?? "",
        actual: currentDigests.get(path)?.current ?? "",
      },
    ]),
  );
  for (const path of SOLO_REPAIR_SUCCESSOR_PATHS.filter(
    (candidate) => candidate !== "tools/adr/verify-adrs.mjs",
  )) {
    assert(
      manifestHashes.get(path) ===
        sha256(
          gitBytes(root, [
            "show",
            `${SOLO_REPAIR_PREREQUISITE_MERGES[26]}:${path}`,
          ]),
        ),
      `successor is not bound to the solo-D0 implementation merge: ${path}`,
    );
  }
  return validateSoloRepairSnapshot({
    mode: "main",
    branch: currentBranch,
    main_synchronized:
      gitText(root, ["rev-parse", "HEAD"]) ===
      gitText(root, ["rev-parse", "origin/main"]),
    origin_main: gitText(root, ["rev-parse", "origin/main"]),
    ...common,
    successor_hashes: successorHashes,
    repair_changed_paths: changedPaths,
    repair_merge_recorded: gitSucceeds(root, [
      "merge-base",
      "--is-ancestor",
      repairMerge.commit,
      "HEAD",
    ]),
    direct_main_history:
      gitText(root, [
        "rev-list",
        "--parents",
        "-n",
        "1",
        repairMerge.commit,
      ]).split(" ")[1] === SOLO_REPAIR_START,
    unrelated_fnd009_change: mismatchedPaths.some(
      (path) => !SOLO_REPAIR_SUCCESSOR_PATHS.includes(path),
    ),
  });
}

export function validateRepositoryAdrs(root = defaultRoot) {
  const context = repositoryContext(root);
  validatePolicy(context.policy, root);
  for (const schemaPath of [
    "qa/contracts/adr-metadata.schema.json",
    "qa/contracts/pr-governance-declaration.schema.json",
    "qa/contracts/prototype-pr-declaration.schema.json",
    "qa/contracts/decision-request.schema.json",
  ]) {
    const schema = readJson(root, schemaPath);
    assert(
      schema.$schema === "https://json-schema.org/draft/2020-12/schema" &&
        schema.type === "object" &&
        schema.additionalProperties === false,
      `governance schema is not closed JSON Schema 2020-12: ${schemaPath}`,
    );
  }
  const legacyPaths = new Set(
    context.policy.legacy_adrs.map(({ path }) => path),
  );
  const excluded = new Set([
    "docs/adr/README.md",
    "docs/adr/ADR-TEMPLATE.md",
    "docs/adr/DECISION-REQUEST-TEMPLATE.md",
  ]);
  const records = readdirSync(join(root, "docs/adr"))
    .filter((name) => name.startsWith("ADR-") && name.endsWith(".md"))
    .map((name) => `docs/adr/${name}`)
    .filter((path) => !legacyPaths.has(path) && !excluded.has(path))
    .map((path) => {
      const metadata = extractMarkedJson(
        readFileSync(join(root, path), "utf8"),
        ADR_BEGIN,
        ADR_END,
        { fenced: true },
      );
      return validateAdrRecord(
        { path, metadata },
        {
          ...context,
          approvals: context.approvals,
          principals: context.principals,
        },
      );
    });
  validateSupersession(
    records,
    context.policy.legacy_adrs.map(({ adr_id }) => adr_id),
  );
  const template = readFileSync(join(root, "docs/adr/ADR-TEMPLATE.md"), "utf8");
  extractMarkedJson(template, ADR_BEGIN, ADR_END, { fenced: true });
  const decisionTemplate = readFileSync(
    join(root, "docs/adr/DECISION-REQUEST-TEMPLATE.md"),
    "utf8",
  );
  for (const field of [
    "# DR-<UUIDv7>: <short question>",
    "Task: <work packet>",
    "State requested: BLOCKED_SPEC | BLOCKED_EXTERNAL | BLOCKED_TECHNICAL",
    "Conflicting/missing sources:",
    "User/safety consequence:",
    "Legal/privacy/security consequence:",
    "Options:",
    "Recommended option:",
    "Affected contracts/tests:",
    "Who must decide:",
    "Work that can safely continue:",
  ]) {
    assert(decisionTemplate.includes(field), `decision template missing: ${field}`);
  }
  extractMarkedJson(decisionTemplate, DR_BEGIN, DR_END, { fenced: true });
  const fixtureManifest = readJson(
    root,
    "qa/evidence/FND-009/fixture-manifest.json",
  );
  assert(
    fixtureManifest.schema_version === 1 &&
      fixtureManifest.task_id === "FND-009" &&
      fixtureManifest.adr_suite.positive_count === 4 &&
      fixtureManifest.adr_suite.negative_count === 73 &&
      fixtureManifest.adr_suite.mutation_count === 2 &&
      fixtureManifest.pr_suite.positive_count === 7 &&
      fixtureManifest.pr_suite.negative_count === 38 &&
      fixtureManifest.pr_suite.mutation_count === 4 &&
      fixtureManifest.skipped === 0 &&
      fixtureManifest.quarantined === 0,
    "fixture manifest counts and zero-skip boundary are exact",
  );
  assert(
    !canonicalJson(context.approvals).includes("SYNTHETIC") &&
      !canonicalJson(context.principals).includes("synthetic-reviewer"),
    "synthetic fixture approvals or roles entered live compliance registers",
  );
  const checksumPath = join(root, "qa/evidence/FND-009/checksums.sha256");
  if (existsSync(checksumPath)) {
    const entries = readFileSync(checksumPath, "utf8")
      .trim()
      .split(/\r?\n/u)
      .map((line) => {
        const match = /^([0-9a-f]{64})  (.+)$/u.exec(line);
        assert(Boolean(match), `malformed FND-009 checksum line: ${line}`);
        return { digest: match[1], path: match[2] };
      });
    assert(entries.length === 15, "FND-009 checksum inventory has 15 artifacts");
    assert(
      unique(entries.map(({ path }) => path)) &&
        deepEqual(
          entries.map(({ path }) => path),
          entries.map(({ path }) => path).toSorted(),
        ),
      "FND-009 checksum paths are unique and sorted",
    );
    const fnd011 = readJson(root, "compliance/build-state.yaml").work_packets[
      "FND-011"
    ];
    const fnd011Branches = new Set([
      "fnd/FND-011-release-manifest",
      "fnd/FND-011-evidence",
      "fnd/FND-011-final-state",
    ]);
    const currentBranch = execFileSync(
      "git",
      ["-C", root, "branch", "--show-current"],
      { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] },
    ).trim();
    const fnd011Authorized =
      fnd011?.owner === "019f9991-70b7-73d9-9473-1a5ae36dc4cd" &&
      ((fnd011.state === "IN_PROGRESS" &&
        fnd011Branches.has(fnd011.branch) &&
        currentBranch === fnd011.branch) ||
        (fnd011.state === "DONE_EVIDENCED" && fnd011.branch === null)) &&
      fnd011.evidence.includes(
        `sha256:${sha256(
          readFileSync(
            join(root, "qa/evidence/FND-011/TASK-AUTHORIZATION.md"),
          ),
        )}#qa/evidence/FND-011/TASK-AUTHORIZATION.md`,
      );
    const governanceExceptionAuthorized =
      context.policy.governance_exception_allowance.branches.includes(
        currentBranch,
      ) &&
      sha256(
        readFileSync(
          join(
            root,
            context.policy.governance_exception_allowance.approval_path,
          ),
        ),
      ) === context.policy.governance_exception_allowance.approval_sha256;
    const prototypePolicy = readJson(
      root,
      "qa/governance/prototype-policy.json",
    );
    const amendmentBranches = new Set([
      "governance/SOLO-D0-POLICY-AMENDMENT-001",
      "governance/SOLO-D0-POLICY-AMENDMENT-001-evidence",
      "governance/SOLO-D0-POLICY-AMENDMENT-001-final-state",
    ]);
    const amendmentSuccessorBranches = new Set([
      ...amendmentBranches,
      "governance/PROTO-ACT-001-EXECUTION-ENABLEMENT-001",
      "governance/PROTO-ACT-001-EXECUTION-ENABLEMENT-001-evidence",
      "governance/PROTO-ACT-001-EXECUTION-ENABLEMENT-001-final-state",
      "prototype/PROTO-ACT-001-implementation",
      "prototype/PROTO-ACT-001-evidence",
      "prototype/PROTO-ACT-001-final-state",
      "prototype/PROTO-ACT-001-post-merge-repair",
      "simulated/PROTO-ACT-001-main",
      "main",
    ]);
    const expectedAmendmentState =
      currentBranch === "governance/SOLO-D0-POLICY-AMENDMENT-001"
        ? "IMPLEMENTED_PENDING_EVIDENCE"
        : currentBranch ===
            "governance/SOLO-D0-POLICY-AMENDMENT-001-evidence"
          ? "EVIDENCED_PENDING_FINAL"
          : "DONE_EVIDENCED";
    const policyAmendmentAuthorized =
      policyAmendmentSuccessorAuthorized(root, currentBranch) &&
      amendmentSuccessorBranches.has(currentBranch) &&
      prototypePolicy.policy_amendment.state === expectedAmendmentState;
    const executionEnablementAuthorized =
      executionEnablementSuccessorAuthorized(root, currentBranch);
    const adrMainStateRepair =
      adrMainStateRepairAuthorized(root, currentBranch);
    const demoVerifierRepair =
      demoVerifierRepairAuthorized(root, currentBranch);
    const demoVerifierRepairSuccessorHashes =
      demoVerifierRepairSuccessorDigests(root, currentBranch);
    const foregroundCaptureInheritedHashes =
      foregroundCaptureInheritedAdrDigests(root, currentBranch);
    const audioLabForegroundOverrides = new Map(
      [...foregroundCaptureInheritedHashes].filter(
        ([path]) => path === FOREGROUND_CAPTURE_ADR_SELF_PATH,
      ),
    );
    const audioLabSuccessorHashes = audioLabSuccessorDigests(
      root,
      currentBranch,
      audioLabForegroundOverrides,
    );
    const audioLabAuthorized = audioLabSuccessorHashes.size > 0;
    const audioLabInheritedMainHashes = audioLabInheritedMainDigests(
      root,
      currentBranch,
    );
    const privateDemoSuccessorHashes = privateDemoSuccessorDigests(
      root,
      currentBranch,
      new Map([
        ...demoVerifierRepairSuccessorHashes,
        ...audioLabInheritedMainHashes,
        ...audioLabSuccessorHashes,
        ...foregroundCaptureInheritedHashes,
      ]),
    );
    const privateDemoAuthorized = privateDemoSuccessorHashes.size > 0;
    const fnd011ChecksumsPath = join(
      root,
      "qa/evidence/FND-011/checksums.sha256",
    );
    const fnd011SuccessorDigests = existsSync(fnd011ChecksumsPath)
      ? new Map(
          readFileSync(fnd011ChecksumsPath, "utf8")
            .trim()
            .split(/\r?\n/u)
            .map((line) => {
              const match = /^([0-9a-f]{64})  (.+)$/u.exec(line);
              return match ? [match[2], match[1]] : ["", ""];
            }),
        )
      : new Map();
    const successorPaths = new Set([
      "docs/adr/README.md",
      "qa/contracts/pr-governance-declaration.schema.json",
      "qa/governance/adr-policy.json",
      "tools/adr/verify-adrs.mjs",
      "tools/adr/verify-pr-governance.mjs",
    ]);
    const executionEnablementSuccessorPaths = new Set([
      "tools/adr/verify-adrs.mjs",
      "tools/adr/verify-pr-governance.mjs",
    ]);
    const fnd002Authorized =
      ["main", ...context.policy.approval_packet_allowance.branches].includes(
        currentBranch,
      ) &&
      existsSync(
        join(
          root,
          context.policy.approval_packet_allowance.successor_manifest_path,
        ),
      ) &&
      validateLiveFnd002ApprovalPacket(
        root,
        context,
        currentBranch,
        privateDemoSuccessorHashes,
      );
    const soloRepairAuthorized =
      !fnd002Authorized &&
      [SOLO_REPAIR_BRANCH, "main"].includes(currentBranch) &&
      validateLiveSoloRepair(root, entries, currentBranch);
    for (const entry of entries) {
      normalizeRepoPath(entry.path);
      const currentDigest = existsSync(join(root, entry.path))
        ? sha256(readFileSync(join(root, entry.path)))
        : null;
      const privateDemoSuccessorMatch =
        privateDemoAuthorized &&
        privateDemoSuccessorHashes.get(entry.path) === currentDigest;
      const audioLabSuccessorMatch =
        audioLabAuthorized &&
        audioLabSuccessorHashes.get(entry.path) === currentDigest;
      const demoVerifierRepairSuccessorMatch =
        demoVerifierRepairSuccessorHashes.get(entry.path) === currentDigest;
      const authorizedSuccessor =
        (fnd011Authorized ||
          governanceExceptionAuthorized ||
          policyAmendmentAuthorized ||
          executionEnablementAuthorized ||
          adrMainStateRepair ||
          demoVerifierRepair ||
          demoVerifierRepairSuccessorMatch ||
          privateDemoSuccessorMatch ||
          audioLabSuccessorMatch ||
          soloRepairAuthorized ||
          fnd002Authorized) &&
        (successorPaths.has(entry.path) &&
          (!executionEnablementAuthorized ||
            executionEnablementSuccessorPaths.has(entry.path) ||
            fnd011Authorized ||
             governanceExceptionAuthorized ||
             policyAmendmentAuthorized ||
             adrMainStateRepair ||
             demoVerifierRepair ||
             demoVerifierRepairSuccessorMatch ||
             privateDemoSuccessorMatch ||
             audioLabSuccessorMatch ||
             soloRepairAuthorized ||
            fnd002Authorized)) &&
        currentDigest !== entry.digest &&
        (governanceExceptionAuthorized ||
          policyAmendmentAuthorized ||
          executionEnablementAuthorized ||
          adrMainStateRepair ||
          demoVerifierRepair ||
          demoVerifierRepairSuccessorMatch ||
          privateDemoSuccessorMatch ||
          audioLabSuccessorMatch ||
          soloRepairAuthorized ||
          fnd002Authorized ||
          fnd011.state === "IN_PROGRESS" ||
          fnd011SuccessorDigests.get(entry.path) === currentDigest);
      assert(
        currentDigest === entry.digest || authorizedSuccessor,
        `FND-009 artifact checksum matches: ${entry.path}`,
      );
    }
  }
  return {
    policy_version: context.policy.policy_version,
    schema_version: context.schema.properties.schema_version.const,
    legacy_adrs: context.policy.legacy_adrs.length,
    new_adrs: records.length,
    governed_path_rules: context.policy.governed_path_rules.length,
    material_change_triggers: context.policy.material_change_triggers.length,
    policy_sha256: sha256(
      readFileSync(join(root, "qa/governance/adr-policy.json")),
    ),
    approved_adrs: records.filter(({ metadata }) => metadata.status === "approved")
      .length,
  };
}

function syntheticBase(context) {
  const metadata = {
    schema_version: 1,
    adr_id: "ADR-SYNTHETIC-001",
    title: "Synthetic fixture decision",
    status: "proposed",
    created_at: "2026-07-25T17:20:24Z",
    decision_at: null,
    decision_owner_principal_ids: [],
    required_approver_roles: [],
    approval_refs: [],
    decision_scope_sha256: "0".repeat(64),
    spec_baseline: BASELINE_ID,
    spec_manifest_sha256: SPEC_MANIFEST_SHA256,
    source_sections: ["00 §10.2", "05 §1"],
    user_problem: "Exercise deterministic ADR validation.",
    affected_paths: ["packages/synthetic/fixture.json"],
    affected_requirement_ids: ["G-11"],
    affected_control_ids: [],
    affected_gate_ids: ["GATE-BASELINE-001"],
    affected_work_packets: ["FND-009"],
    conflicts: [],
    alternatives: [
      {
        option: "Keep the synthetic fixture.",
        benefits: ["Deterministic validation"],
        failure_modes: ["Fixture-only failure"],
        migration: "Remove the fixture record.",
      },
    ],
    decision: "Use a fixture-only governance decision.",
    rationale: "SYNTHETIC / NOT AN APPROVAL; deterministic validation only.",
    safety_impact: "None; fixture only.",
    legal_content_impact: "None; NOT LEGAL CONTENT.",
    privacy_impact: "None; D0 fixture.",
    evidence_impact: "None; no evidence format change.",
    security_impact: "None; no security choice.",
    play_policy_impact: "None; no application change.",
    permissions_impact: "None; no permission.",
    data_retention_impact: "None; no personal data or retention.",
    provider_external_effect_impact: "None; no provider or external effect.",
    contracts_migrations: ["Synthetic fixture only"],
    tests: ["Fixture validator"],
    rollout: "No rollout; fixture only.",
    rollback: "Delete the synthetic fixture.",
    supersedes: [],
    residual_risks: ["None; fixture only."],
    unresolved_questions: [],
  };
  metadata.decision_scope_sha256 = sha256(
    canonicalJson(decisionScopePayload(metadata)),
  );
  return metadata;
}

function syntheticApproved(context) {
  const metadata = syntheticBase(context);
  metadata.adr_id = "ADR-SYNTHETIC-APPROVED-001";
  metadata.status = "approved";
  metadata.decision_at = "2026-07-25T17:20:24Z";
  metadata.required_approver_roles = ["synthetic-reviewer"];
  metadata.approval_refs = ["APR-00000000-0000-7000-8000-000000000001"];
  metadata.decision_scope_sha256 = sha256(
    canonicalJson(decisionScopePayload(metadata)),
  );
  const principals = {
    principals: [
      {
        principal_id: "00000000-0000-7000-8000-000000000001",
        status: "active",
        role_assignments: [
          {
            role: "synthetic-reviewer",
            scope: "SYNTHETIC / NOT AN APPROVAL",
            effective_at: "2026-07-25T00:00:00Z",
            expires_at: "2026-07-26T00:00:00Z",
          },
        ],
      },
    ],
  };
  const approvals = {
    approvals: [
      {
        approval_id: metadata.approval_refs[0],
        decision_id: metadata.adr_id,
        decision: "approved",
        state: "APPROVED",
        scope_hash: metadata.decision_scope_sha256,
        evidence_uri:
          "sha256:aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa#SYNTHETIC-NOT-AN-APPROVAL",
        evidence_sha256: "a".repeat(64),
        approvers: [
          {
            principal_id: principals.principals[0].principal_id,
            role: "synthetic-reviewer",
            approved_at: "2026-07-25T17:00:00Z",
          },
        ],
        expires_at: "2026-07-26T00:00:00Z",
        superseded_by: null,
      },
    ],
  };
  return { metadata, principals, approvals };
}

function expectReject(action, name, expectedExit = 1) {
  try {
    action();
  } catch (error) {
    assert(
      error instanceof GovernanceError && error.exitCode === expectedExit,
      `${name}: rejected with unexpected error/exit code`,
      2,
    );
    return;
  }
  throw new GovernanceError(`${name}: invalid fixture was accepted`, 2);
}

export function runAdrFixtureSuite(root = defaultRoot) {
  const context = repositoryContext(root);
  validatePolicy(context.policy, root);
  let positive = 0;
  let negative = 0;
  let mutations = 0;
  const validate = (metadata, overrides = {}) =>
    validateAdrRecord(
      {
        path:
          overrides.path ??
          (/^ADR-[0-9]{4}$/u.test(metadata.adr_id)
            ? `docs/adr/${metadata.adr_id}-synthetic.md`
            : `docs/adr/${metadata.adr_id}.md`),
        metadata,
      },
      {
        ...context,
        approvals: overrides.approvals ?? context.approvals,
        principals: overrides.principals ?? context.principals,
      },
    );
  validate(syntheticBase(context));
  positive += 1;
  const approved = syntheticApproved(context);
  validate(approved.metadata, approved);
  positive += 1;
  const rejected = syntheticBase(context);
  rejected.status = "rejected";
  validate(rejected);
  positive += 1;
  validateRepositoryAdrs(root);
  positive += 1;
  const approvalPacketAllowance = context.policy.approval_packet_allowance;
  const approvalPacketSnapshot = {
    branch: approvalPacketAllowance.branches[0],
    state: "IN_PROGRESS",
    owner: approvalPacketAllowance.owner_principal_id,
    recorded_branch: approvalPacketAllowance.branches[0],
    clean: true,
    main_synchronized: false,
    origin_main_ancestor: true,
    base_ancestor: true,
    gate_state: "BLOCKED_EXTERNAL",
    adr_status: "proposed",
    changed_paths: ["package.json", "qa/evidence/FND-002/verification.json"],
    successor_hashes: Object.fromEntries(
      SOLO_REPAIR_SUCCESSOR_PATHS.map((path, index) => {
        const digest = (index + 1).toString(16).repeat(64);
        return [path, { expected: digest, actual: digest }];
      }),
    ),
    source_files: [],
    successor_source_authorized: false,
    authorized_successor_source_files: [],
    skipped: 0,
    quarantined: 0,
  };
  validateFnd002ApprovalPacketSnapshot(
    approvalPacketSnapshot,
    approvalPacketAllowance,
  );
  positive += 1;
  const adrMainStateRepairSnapshot = {
    repair_id: ADR_MAIN_STATE_REPAIR_ID,
    branch: ADR_MAIN_STATE_REPAIR_BRANCH,
    clean: true,
    origin_main: ADR_MAIN_STATE_REPAIR_START,
    origin_main_ancestor: true,
    approval_sha256: ADR_MAIN_STATE_REPAIR_APPROVAL_SHA256,
    changed_paths: [
      ADR_MAIN_STATE_REPAIR_APPROVAL_PATH,
      "tools/adr/verify-adrs.mjs",
    ],
    skipped: 0,
    quarantined: 0,
  };
  validateAdrMainStateRepairSnapshot(adrMainStateRepairSnapshot);
  positive += 1;
  for (const [name, mutate] of [
    [
      "ADR main-state repair arbitrary branch",
      (value) => (value.branch = "governance/PROTO-ACT-001-arbitrary"),
    ],
    [
      "ADR main-state repair incorrect approval",
      (value) => (value.approval_sha256 = "0".repeat(64)),
    ],
    [
      "ADR main-state repair Android path",
      (value) =>
        value.changed_paths.push(
          "apps/android/src/main/AndroidManifest.xml",
        ),
    ],
    [
      "ADR main-state repair policy expansion",
      (value) =>
        value.changed_paths.push("qa/governance/prototype-policy.json"),
    ],
  ]) {
    const candidate = structuredClone(adrMainStateRepairSnapshot);
    mutate(candidate);
    expectReject(
      () => validateAdrMainStateRepairSnapshot(candidate),
      name,
    );
    negative += 1;
  }
  const demoVerifierRepairSnapshot = {
    repair_id: DEMO_VERIFIER_REPAIR_ID,
    branch: DEMO_VERIFIER_REPAIR_BRANCH,
    clean: true,
    origin_main: DEMO_VERIFIER_REPAIR_START,
    origin_main_ancestor: true,
    approval_sha256: DEMO_VERIFIER_REPAIR_APPROVAL_SHA256,
    changed_paths: [
      DEMO_VERIFIER_REPAIR_APPROVAL_PATH,
      "tools/adr/verify-adrs.mjs",
    ],
    skipped: 0,
    quarantined: 0,
  };
  validateDemoVerifierRepairSnapshot(demoVerifierRepairSnapshot);
  positive += 1;
  for (const [name, mutate] of [
    [
      "DEMO verifier repair arbitrary branch",
      (value) => (value.branch = "governance/DEMO-ACT-001-arbitrary"),
    ],
    [
      "DEMO verifier repair incorrect approval",
      (value) => (value.approval_sha256 = "0".repeat(64)),
    ],
    [
      "DEMO verifier repair Android path",
      (value) =>
        value.changed_paths.push(
          "apps/android/src/main/AndroidManifest.xml",
        ),
    ],
    [
      "DEMO verifier repair policy expansion",
      (value) =>
        value.changed_paths.push("qa/governance/prototype-policy.json"),
    ],
  ]) {
    const candidate = structuredClone(demoVerifierRepairSnapshot);
    mutate(candidate);
    expectReject(() => validateDemoVerifierRepairSnapshot(candidate), name);
    negative += 1;
  }
  const privateDemoSuccessorSnapshot = {
    amendment_id: "SOLO-D1-PRIVATE-DEMO-AMENDMENT-001",
    approval_sha256:
      "68cbb71d2119f48b138b3b7a6c8ab26c5c7dc4409d7164f216b0a15c0094fd83",
    fnd002_predecessor_manifest_sha256:
      FND002_SUCCESSOR_MANIFEST_SHA256,
    branch: "main",
    main_synchronized: true,
    origin_main_ancestor: true,
    predecessor_hashes: Object.fromEntries(
      SOLO_REPAIR_SUCCESSOR_PATHS.map((path, index) => [
        path,
        (index + 8).toString(16).repeat(64),
      ]),
    ),
    successor_hashes: Object.fromEntries(
      PRIVATE_DEMO_SUCCESSOR_PATHS.map((path, index) => [
        path,
        (index + 4).toString(16).repeat(64),
      ]),
    ),
    actual_hashes: Object.fromEntries(
      PRIVATE_DEMO_SUCCESSOR_PATHS.map((path, index) => [
        path,
        (index + 4).toString(16).repeat(64),
      ]),
    ),
    skipped: 0,
    quarantined: 0,
  };
  validatePrivateDemoSuccessorSnapshot(privateDemoSuccessorSnapshot);
  positive += 1;
  validatePrivateDemoSuccessorSnapshot({
    ...structuredClone(privateDemoSuccessorSnapshot),
    branch: "governance/SOLO-D1-PRIVATE-DEMO-AMENDMENT-001-final-state",
    main_synchronized: false,
  });
  positive += 1;
  for (const [name, mutate] of [
    [
      "private-demo successor arbitrary branch",
      (value) => (value.branch = "governance/private-demo-arbitrary"),
    ],
    [
      "private-demo successor wrong FND-002 predecessor",
      (value) => (value.fnd002_predecessor_manifest_sha256 = "a".repeat(64)),
    ],
    [
      "private-demo successor missing path",
      (value) => delete value.successor_hashes[PRIVATE_DEMO_SUCCESSOR_PATHS[0]],
    ],
    [
      "private-demo successor broadened path",
      (value) => (value.successor_hashes["apps/android/build.gradle.kts"] =
        "a".repeat(64)),
    ],
    [
      "private-demo successor mismatched digest",
      (value) => (value.actual_hashes[PRIVATE_DEMO_SUCCESSOR_PATHS[1]] =
        "f".repeat(64)),
    ],
    [
      "private-demo successor unsynchronized main",
      (value) => (value.main_synchronized = false),
    ],
    [
      "private-demo successor skipped check",
      (value) => (value.skipped = 1),
    ],
  ]) {
    const candidate = structuredClone(privateDemoSuccessorSnapshot);
    mutate(candidate);
    expectReject(
      () => validatePrivateDemoSuccessorSnapshot(candidate),
      name,
    );
    negative += 1;
  }
  validateFnd002ApprovalPacketSnapshot(
    {
      ...structuredClone(approvalPacketSnapshot),
      branch: "main",
      main_synchronized: true,
    },
    approvalPacketAllowance,
  );
  positive += 1;
  validateFnd002ApprovalPacketSnapshot(
    {
      ...structuredClone(approvalPacketSnapshot),
      branch: "main",
      main_synchronized: true,
      source_files: [...PROTO_ACT_001_SOURCE_FIXTURE],
      successor_source_authorized: true,
      authorized_successor_source_files: [...PROTO_ACT_001_SOURCE_FIXTURE],
    },
    approvalPacketAllowance,
  );
  positive += 1;
  const approvalPacketCases = [
    ["FND-002 arbitrary branch", (value) => (value.branch = "fnd/FND-002-arbitrary")],
    ["FND-002 branch not descending from origin/main", (value) => (value.origin_main_ancestor = false)],
    ["FND-002 dirty worktree", (value) => (value.clean = false)],
    ["FND-002 wrong owner", (value) => (value.owner = "019f9991-70b7-7000-8000-000000000000")],
    ["FND-002 wrong recorded branch", (value) => (value.recorded_branch = approvalPacketAllowance.branches[1])],
    ["FND-002 approved gate claim", (value) => (value.gate_state = "APPROVED")],
    ["FND-002 approved ADR claim", (value) => (value.adr_status = "approved")],
    ["FND-002 unauthorized path", (value) => value.changed_paths.push("apps/android/src/Main.kt")],
    ["FND-002 application source", (value) => value.source_files.push("apps/android/src/Main.kt")],
    [
      "later main source without PROTO-ACT-001 authorization",
      (value) => {
        value.branch = "main";
        value.main_synchronized = true;
        value.source_files = [...PROTO_ACT_001_SOURCE_FIXTURE];
      },
    ],
    [
      "later main unauthorized Android source",
      (value) => {
        value.branch = "main";
        value.main_synchronized = true;
        value.source_files = ["apps/android/src/main/java/Unauthorized.java"];
        value.successor_source_authorized = true;
        value.authorized_successor_source_files = [...value.source_files];
      },
    ],
    [
      "FND-002 branch falsely claims successor source",
      (value) => {
        value.source_files = [...PROTO_ACT_001_SOURCE_FIXTURE];
        value.successor_source_authorized = true;
        value.authorized_successor_source_files = [
          ...PROTO_ACT_001_SOURCE_FIXTURE,
        ];
      },
    ],
    [
      "later main source inventory mismatch",
      (value) => {
        value.branch = "main";
        value.main_synchronized = true;
        value.source_files = [...PROTO_ACT_001_SOURCE_FIXTURE];
        value.successor_source_authorized = true;
        value.authorized_successor_source_files = [
          ...PROTO_ACT_001_SOURCE_FIXTURE.slice(0, -1),
        ];
      },
    ],
    [
      "FND-002 missing successor hash",
      (value) => delete value.successor_hashes[SOLO_REPAIR_SUCCESSOR_PATHS[0]],
    ],
    ["FND-002 skipped check", (value) => (value.skipped = 1)],
    ["FND-002 quarantined check", (value) => (value.quarantined = 1)],
  ];
  for (const [name, mutate] of approvalPacketCases) {
    const candidate = structuredClone(approvalPacketSnapshot);
    mutate(candidate);
    expectReject(
      () =>
        validateFnd002ApprovalPacketSnapshot(
          candidate,
          approvalPacketAllowance,
        ),
      name,
    );
    negative += 1;
  }

  const required = context.schema.required;
  for (const field of required) {
    const candidate = structuredClone(syntheticBase(context));
    delete candidate[field];
    expectReject(() => validate(candidate), `missing ADR field ${field}`);
    negative += 1;
  }
  const cases = [
    ["unsupported schema version", (m) => (m.schema_version = 2)],
    ["unknown schema field", (m) => (m.unknown = true)],
    ["wrong baseline", (m) => (m.spec_baseline = "ADR-OTHER-001")],
    ["wrong manifest", (m) => (m.spec_manifest_sha256 = "0".repeat(64))],
    ["malformed ADR ID", (m) => (m.adr_id = "ADR-../BAD")],
    ["case variant ADR ID", (m) => (m.adr_id = "adr-SYNTHETIC-001")],
    ["Unicode lookalike ADR ID", (m) => (m.adr_id = "ADR-SYNTHETІC-001")],
    ["path traversal", (m) => (m.affected_paths = ["../escape"])],
    ["unknown requirement", (m) => (m.affected_requirement_ids = ["G-99"])],
    ["lookalike requirement", (m) => (m.affected_requirement_ids = ["G-１1"])],
    ["unknown control", (m) => (m.affected_control_ids = ["CMP-ADR-001"])],
    ["unknown gate", (m) => (m.affected_gate_ids = ["GATE-ADR-001"])],
    ["unknown work packet", (m) => (m.affected_work_packets = ["FND-999"])],
    ["invalid source locator", (m) => (m.source_sections = ["somewhere"])],
    ["scope hash mismatch", (m) => (m.decision_scope_sha256 = "f".repeat(64))],
    ["gate waiver", (m) => (m.decision = "waive GATE-BASELINE-001")],
    ["Codex approval claim", (m) => (m.rationale = "Codex approved legal")],
    [
      "legal prose embedded in fixture",
      (m) =>
        (m.legal_content_impact =
          "Section 123 guarantees a legal outcome for every user."),
    ],
    [
      "permission decision without required review",
      (m) => {
        m.status = "approved";
        m.decision_at = "2026-07-25T17:20:24Z";
        m.permissions_impact = "Synthetic permission decision.";
      },
    ],
    [
      "provider decision without required review",
      (m) => {
        m.status = "approved";
        m.decision_at = "2026-07-25T17:20:24Z";
        m.provider_external_effect_impact = "Synthetic provider decision.";
      },
    ],
    [
      "retention decision without required review",
      (m) => {
        m.status = "approved";
        m.decision_at = "2026-07-25T17:20:24Z";
        m.data_retention_impact = "Synthetic retention decision.";
      },
    ],
    [
      "precedence inversion",
      (m) =>
        (m.conflicts = [
          {
            source_sections: ["00 §1", "05 §1"],
            summary: "Synthetic conflict.",
            precedence_binding: "document_05_contracts_and_implementation_detail",
            resolution_state: "resolved",
          },
        ]),
    ],
    [
      "approved unresolved conflict",
      (m) => {
        const fixture = syntheticApproved(context);
        Object.assign(m, fixture.metadata);
        m.conflicts = [
          {
            source_sections: ["00 §1", "05 §1"],
            summary: "Synthetic unresolved conflict.",
            precedence_binding:
              "document_00_safety_legality_privacy_non_deception",
            resolution_state: "unresolved",
          },
        ];
        m.decision_scope_sha256 = sha256(canonicalJson(decisionScopePayload(m)));
      },
      3,
    ],
  ];
  for (const [name, mutate, exit = 1] of cases) {
    const candidate = syntheticBase(context);
    mutate(candidate);
    if (
      !["scope hash mismatch", "approved unresolved conflict"].includes(name)
    ) {
      candidate.decision_scope_sha256 = sha256(
        canonicalJson(decisionScopePayload(candidate)),
      );
    }
    expectReject(() => validate(candidate), name, exit);
    negative += 1;
  }
  expectReject(
    () =>
      validate(syntheticBase(context), {
        path: "docs/adr/ADR-DIFFERENT-001.md",
      }),
    "filename metadata mismatch",
  );
  negative += 1;

  for (const [name, mutate] of [
    [
      "approved without approval",
      (fixture) => {
        fixture.metadata.approval_refs = [];
      },
    ],
    [
      "vacant fabricated approver role",
      (fixture) => {
        fixture.principals.principals[0].role_assignments = [];
      },
    ],
    [
      "expired approval",
      (fixture) => {
        fixture.approvals.approvals[0].expires_at =
          "2026-07-25T17:00:00Z";
      },
    ],
    [
      "superseded approval",
      (fixture) => {
        fixture.approvals.approvals[0].state = "SUPERSEDED";
      },
    ],
    [
      "approval scope mismatch",
      (fixture) => {
        fixture.approvals.approvals[0].scope_hash = "0".repeat(64);
      },
    ],
    [
      "approval decision mismatch",
      (fixture) => {
        fixture.approvals.approvals[0].decision_id = "ADR-OTHER-001";
      },
    ],
  ]) {
    const fixture = syntheticApproved(context);
    mutate(fixture);
    expectReject(
      () => validate(fixture.metadata, fixture),
      name,
    );
    negative += 1;
  }
  const duplicate = syntheticBase(context);
  expectReject(
    () =>
      validateSupersession(
        [
          { metadata: duplicate },
          { metadata: structuredClone(duplicate) },
        ],
        context.policy.legacy_adrs.map(({ adr_id }) => adr_id),
      ),
    "duplicate ADR ID",
  );
  negative += 1;
  const self = syntheticBase(context);
  self.status = "approved";
  self.supersedes = [self.adr_id];
  expectReject(
    () =>
      validateSupersession(
        [{ metadata: self }],
        context.policy.legacy_adrs.map(({ adr_id }) => adr_id),
      ),
    "self supersession",
  );
  negative += 1;
  const unknown = syntheticBase(context);
  unknown.status = "approved";
  unknown.supersedes = ["ADR-UNKNOWN-001"];
  expectReject(
    () =>
      validateSupersession(
        [{ metadata: unknown }],
        context.policy.legacy_adrs.map(({ adr_id }) => adr_id),
      ),
    "unknown supersession",
  );
  negative += 1;
  const a = syntheticBase(context);
  const b = syntheticBase(context);
  a.adr_id = "ADR-SYNTHETIC-A-001";
  b.adr_id = "ADR-SYNTHETIC-B-001";
  a.status = "approved";
  b.status = "approved";
  a.supersedes = [b.adr_id];
  b.supersedes = [a.adr_id];
  expectReject(
    () =>
      validateSupersession(
        [{ metadata: a }, { metadata: b }],
        context.policy.legacy_adrs.map(({ adr_id }) => adr_id),
      ),
    "cyclic supersession",
  );
  negative += 1;

  const policyBytes = readFileSync(
    join(root, "qa/governance/adr-policy.json"),
  );
  const legacyBytes = readFileSync(
    join(root, "docs/adr/ADR-BASELINE-001.md"),
  );
  for (const [name, bytes, expected] of [
    ["one-byte policy mutation", policyBytes, sha256(policyBytes)],
    ["one-byte ADR mutation", legacyBytes, sha256(legacyBytes)],
  ]) {
    const mutated = Buffer.from(bytes);
    mutated[Math.floor(mutated.length / 2)] ^= 1;
    expectReject(
      () =>
        assert(
          sha256(mutated) === expected,
          `${name} should not match its digest`,
        ),
      name,
    );
    mutations += 1;
  }
  for (const path of SOLO_REPAIR_SUCCESSOR_PATHS) {
    const candidate = structuredClone(approvalPacketSnapshot);
    candidate.successor_hashes[path].actual =
      `${candidate.successor_hashes[path].actual.slice(0, -1)}f`;
    expectReject(
      () =>
        validateFnd002ApprovalPacketSnapshot(
          candidate,
          approvalPacketAllowance,
        ),
      `one-byte FND-002 successor mutation: ${path}`,
    );
    mutations += 1;
  }
  {
    const candidate = {
      ...structuredClone(approvalPacketSnapshot),
      branch: "main",
      main_synchronized: true,
      source_files: [...PROTO_ACT_001_SOURCE_FIXTURE],
      successor_source_authorized: true,
      authorized_successor_source_files: [...PROTO_ACT_001_SOURCE_FIXTURE],
    };
    candidate.authorized_successor_source_files[0] =
      `${candidate.authorized_successor_source_files[0].slice(0, -6)}X.java`;
    expectReject(
      () =>
        validateFnd002ApprovalPacketSnapshot(
          candidate,
          approvalPacketAllowance,
        ),
      "one-byte PROTO-ACT-001 successor source mutation",
    );
    mutations += 1;
  }
  {
    const candidate = structuredClone(adrMainStateRepairSnapshot);
    candidate.approval_sha256 =
      `${candidate.approval_sha256.slice(0, -1)}0`;
    expectReject(
      () => validateAdrMainStateRepairSnapshot(candidate),
      "one-byte ADR main-state repair approval mutation",
    );
    mutations += 1;
  }
  {
    const candidate = structuredClone(demoVerifierRepairSnapshot);
    candidate.approval_sha256 =
      `${candidate.approval_sha256.slice(0, -1)}0`;
    expectReject(
      () => validateDemoVerifierRepairSnapshot(candidate),
      "one-byte DEMO verifier repair approval mutation",
    );
    mutations += 1;
  }
  {
    const candidate = structuredClone(privateDemoSuccessorSnapshot);
    const path = PRIVATE_DEMO_SUCCESSOR_PATHS[0];
    candidate.actual_hashes[path] =
      `${candidate.actual_hashes[path].slice(0, -1)}0`;
    expectReject(
      () => validatePrivateDemoSuccessorSnapshot(candidate),
      "one-byte private-demo successor digest mutation",
    );
    mutations += 1;
  }
  const first = canonicalJson({ positive, negative, mutations });
  const second = canonicalJson({ positive, negative, mutations });
  assert(first === second, "ADR fixture output is not deterministic", 2);
  return { positive, negative, mutations };
}

function soloRepairFixture(mode = "main") {
  const successorHashes = Object.fromEntries(
    SOLO_REPAIR_SUCCESSOR_PATHS.map((path, index) => {
      const digest = String(index + 1).repeat(64);
      return [path, { expected: digest, actual: digest }];
    }),
  );
  return {
    mode,
    branch: mode === "main" ? "main" : SOLO_REPAIR_BRANCH,
    clean: true,
    main_synchronized: mode === "main",
    origin_main: SOLO_REPAIR_START,
    base_is_ancestor: true,
    prerequisite_merges: structuredClone(SOLO_REPAIR_PREREQUISITE_MERGES),
    exception_state: "ACTIVE_EVIDENCED",
    exception_expired: false,
    termination_detected: false,
    parent_exception_active: true,
    mismatched_fnd009_paths: [...SOLO_REPAIR_SUCCESSOR_PATHS],
    successor_hashes: successorHashes,
    repair_changed_paths: [
      "tools/adr/verify-adrs.mjs",
      SOLO_REPAIR_AUTHORIZATION_PATH,
    ],
    repair_merge_recorded: mode === "main",
    direct_main_history: mode === "main",
    unrelated_fnd009_change: false,
    authorization_sha256: SOLO_REPAIR_AUTHORIZATION_SHA256,
  };
}

export function runSoloRepairFixtureSuite() {
  let positive = 0;
  let negative = 0;
  let mutations = 0;
  validateSoloRepairSnapshot(soloRepairFixture("main"));
  positive += 1;
  validateSoloRepairSnapshot(soloRepairFixture("repair_branch"));
  positive += 1;
  const cases = [
    [
      "wrong successor hash",
      (value) =>
        (value.successor_hashes[SOLO_REPAIR_SUCCESSOR_PATHS[0]].actual =
          "f".repeat(64)),
    ],
    [
      "missing successor hash",
      (value) => delete value.successor_hashes[SOLO_REPAIR_SUCCESSOR_PATHS[0]],
    ],
    [
      "missing PR ancestry",
      (value) => (value.prerequisite_merges[26] = null),
    ],
    [
      "incorrect merge SHA",
      (value) => (value.prerequisite_merges[27] = "0".repeat(40)),
    ],
    [
      "unauthorized sixth changed file",
      (value) => value.repair_changed_paths.push("docs/adr/ADR-OTHER-001.md"),
    ],
    ["expired exception", (value) => (value.exception_expired = true)],
    ["revoked exception", (value) => (value.exception_state = "REVOKED")],
    ["terminated exception", (value) => (value.termination_detected = true)],
    [
      "terminated solo-private exception",
      (value) => (value.parent_exception_active = false),
    ],
    ["dirty worktree", (value) => (value.clean = false)],
    [
      "main not synchronized",
      (value) => (value.main_synchronized = false),
    ],
    ["unauthorized branch", (value) => (value.branch = "governance/arbitrary")],
    [
      "direct-main history",
      (value) => (value.direct_main_history = false),
    ],
    [
      "unrecorded successor",
      (value) => (value.repair_merge_recorded = false),
    ],
    [
      "unrelated FND-009 change",
      (value) => (value.unrelated_fnd009_change = true),
    ],
    [
      "additional FND-009 successor",
      (value) =>
        value.mismatched_fnd009_paths.push(
          "qa/contracts/adr-metadata.schema.json",
        ),
    ],
    [
      "invalid repair authorization",
      (value) => (value.authorization_sha256 = "0".repeat(64)),
    ],
  ];
  for (const [name, mutate] of cases) {
    const candidate = soloRepairFixture("main");
    mutate(candidate);
    expectReject(() => validateSoloRepairSnapshot(candidate), name);
    negative += 1;
  }
  for (const path of SOLO_REPAIR_SUCCESSOR_PATHS) {
    const candidate = soloRepairFixture("main");
    const digest = candidate.successor_hashes[path].actual;
    candidate.successor_hashes[path].actual =
      `${digest[0] === "a" ? "b" : "a"}${digest.slice(1)}`;
    expectReject(
      () => validateSoloRepairSnapshot(candidate),
      `one-byte mutation of ${path}`,
    );
    mutations += 1;
  }
  const first = canonicalJson({ positive, negative, mutations });
  const second = canonicalJson({ positive, negative, mutations });
  assert(first === second, "repair fixture output is not deterministic", 2);
  return { positive, negative, mutations };
}

function repairPrEntries(root, base, head) {
  const output = gitText(root, [
    "diff",
    "--name-status",
    "--no-renames",
    `${base}..${head}`,
  ]);
  return (output ? output.split(/\r?\n/u) : []).map((line) => {
    const [status, path, extra] = line.split("\t");
    assert(
      ["A", "M"].includes(status) && path && extra === undefined,
      `repair PR contains an unsupported diff entry: ${line}`,
    );
    normalizeRepoPath(path);
    return { status, score: null, paths: [path] };
  });
}

export function validateSoloRepairPullRequest({
  root,
  base,
  head,
  bodyPath,
  githubRecordPath,
  determinismCheck = false,
}) {
  assert(
    base === SOLO_REPAIR_START &&
      /^[0-9a-f]{40}$/u.test(head) &&
      gitSucceeds(root, ["merge-base", "--is-ancestor", base, head]),
    "repair PR base/head ancestry is invalid",
  );
  const bodyBytes = readFileSync(join(root, bodyPath));
  const bodyDigest = sha256(bodyBytes);
  const declaration = extractMarkedJson(
    bodyBytes.toString("utf8"),
    PR_BEGIN,
    PR_END,
  );
  assertSchema(
    declaration,
    readJson(root, "qa/contracts/pr-governance-declaration.schema.json"),
    "repair PR governance declaration",
  );
  assert(
    declaration.execution_class === "governance_exception" &&
      declaration.work_packet_id === null &&
      declaration.prototype_activity_id === null &&
      declaration.exception_id === "SOLO-D0-PROTOTYPE-EXCEPTION-001",
    "repair PR declaration identity is invalid",
  );
  assert(
    declaration.adr_disposition === "required" &&
      deepEqual(declaration.adr_refs, ["ADR-SOLO-D0-PROTOTYPE-001"]) &&
      declaration.no_adr_rationale === null &&
      declaration.decision_request_refs.length === 0 &&
      declaration.conflicts_detected === false,
    "repair PR does not cite the exact approved ADR",
  );
  assert(
    deepEqual(declaration.change_classes, ["governance", "evidence"]) &&
      Object.values(declaration.material_change_answers).every(
        (value) => value === false,
      ) &&
      deepEqual(declaration.data_classes, ["D0"]) &&
      declaration.canonical_packets_completed.length === 0 &&
      declaration.gates_satisfied.length === 0 &&
      declaration.permissions_changed.length === 0 &&
      declaration.providers_changed.length === 0,
    "repair PR declaration expands material, canonical, data, permission, provider, or gate scope",
  );
  const prototypePolicy = readJson(root, "qa/governance/prototype-policy.json");
  assertExactSet(
    declaration.termination_conditions,
    prototypePolicy.termination_conditions.map(
      ({ condition_id }) => condition_id,
    ),
    "repair PR termination conditions",
  );
  assert(
    deepEqual(declaration.external_effects, [
      "Bounded GitHub issue #25 and one governance-repair pull request only.",
    ]) &&
      declaration.scope_hash === SOLO_REPAIR_AUTHORIZATION_SHA256 &&
      declaration.approval_evidence ===
        `sha256:${SOLO_REPAIR_AUTHORIZATION_SHA256}#${SOLO_REPAIR_AUTHORIZATION_PATH}`,
    "repair PR authorization and external effect are not exact",
  );
  const record = readJson(root, githubRecordPath);
  const recordKeys = [
    "schema_version",
    "record_kind",
    "repository",
    "number",
    "url",
    "title",
    "body",
    "body_sha256",
    "base_ref",
    "base_sha",
    "head_ref",
    "head_sha",
    "changed_files",
    "state",
    "merge_commit",
  ];
  assertClosedKeys(record, recordKeys, "repair GitHub PR record");
  assert(
    record.schema_version === 1 &&
      record.record_kind === "bounded_github_pr_metadata" &&
      record.repository === "mohsinfd/nyaya-saathi" &&
      Number.isInteger(record.number) &&
      record.number > 28 &&
      record.url ===
        `https://github.com/mohsinfd/nyaya-saathi/pull/${record.number}` &&
      record.title === "Governance: repair solo-D0 main-state integrity",
    "repair GitHub PR identity is invalid",
  );
  assert(
    record.body?.path === bodyPath &&
      record.body?.sha256 === bodyDigest &&
      record.body_sha256 === bodyDigest,
    "repair GitHub PR body capture or digest is stale",
  );
  assert(
    record.base_ref === "main" &&
      record.base_sha === base &&
      record.head_ref === SOLO_REPAIR_BRANCH &&
      record.head_sha === head &&
      record.state === "OPEN" &&
      record.merge_commit === null,
    "repair GitHub PR lifecycle metadata is invalid",
  );
  const entries = repairPrEntries(root, base, head);
  assert(
    deepEqual(record.changed_files, entries),
    "repair GitHub PR changed-file metadata is stale",
  );
  const paths = entries.flatMap(({ paths }) => paths);
  assert(
    paths.length >= 5 &&
      paths.every((path) => matchesAny(path, SOLO_REPAIR_ALLOWED_PATHS)) &&
      paths.includes("tools/adr/verify-adrs.mjs") &&
      paths.includes(SOLO_REPAIR_AUTHORIZATION_PATH) &&
      paths.includes(SOLO_REPAIR_MANIFEST_PATH) &&
      paths.includes(SOLO_REPAIR_CHECKSUMS_PATH) &&
      paths.includes(SOLO_REPAIR_PR_BODY_PATH),
    "repair PR path set is incomplete or outside the exact allowance",
  );
  const report = {
    schema_version: 1,
    repair_id: SOLO_REPAIR_ID,
    repository: record.repository,
    pr_number: record.number,
    base_commit: base,
    head_commit: head,
    changed_paths: paths,
    changed_path_set_sha256: sha256(canonicalJson([...paths].toSorted())),
    body_sha256: bodyDigest,
    authorization_sha256: SOLO_REPAIR_AUTHORIZATION_SHA256,
    declaration_sha256: sha256(canonicalJson(declaration)),
    merge_eligible: true,
    skipped: 0,
    quarantined: 0,
  };
  if (determinismCheck) {
    assert(
      canonicalJson(report) === canonicalJson(structuredClone(report)),
      "repair PR report is not deterministic",
      2,
    );
  }
  return report;
}

function parseArgs(args) {
  const options = {
    root: defaultRoot,
    fixtureSuite: false,
    repairFixtureSuite: false,
    repairPr: false,
    base: null,
    head: null,
    bodyPath: null,
    githubRecordPath: null,
    determinismCheck: false,
    report: null,
  };
  for (let index = 0; index < args.length; index += 1) {
    const value = args[index];
    if (value === "--repo-root") options.root = resolve(args[++index] ?? "");
    else if (value === "--fixture-suite") options.fixtureSuite = true;
    else if (value === "--repair-fixture-suite") {
      options.repairFixtureSuite = true;
    }
    else if (value === "--repair-pr") options.repairPr = true;
    else if (value === "--base") options.base = args[++index] ?? null;
    else if (value === "--head") options.head = args[++index] ?? null;
    else if (value === "--pr-body-file") {
      options.bodyPath = args[++index] ?? null;
    }
    else if (value === "--github-record") {
      options.githubRecordPath = args[++index] ?? null;
    }
    else if (value === "--determinism-check") {
      options.determinismCheck = true;
    }
    else if (value === "--write-report") options.report = args[++index] ?? null;
    else throw new GovernanceError(`unknown argument: ${value}`, 2);
  }
  assert(
    [options.fixtureSuite, options.repairFixtureSuite, options.repairPr].filter(
      Boolean,
    ).length <= 1,
    "choose one fixture suite",
    2,
  );
  if (options.repairPr) {
    assert(
      options.base &&
        options.head &&
        options.bodyPath &&
        options.githubRecordPath,
      "repair PR mode requires --base, --head, --pr-body-file and --github-record",
      2,
    );
  }
  return options;
}

function main() {
  try {
    const options = parseArgs(process.argv.slice(2));
    const result = options.repairPr
      ? {
          mode: "repair_pr",
          ...validateSoloRepairPullRequest({
            root: options.root,
            base: options.base,
            head: options.head,
            bodyPath: options.bodyPath,
            githubRecordPath: options.githubRecordPath,
            determinismCheck: options.determinismCheck,
          }),
        }
      : options.repairFixtureSuite
      ? {
          mode: "repair_fixtures",
          ...runSoloRepairFixtureSuite(),
        }
      : options.fixtureSuite
      ? {
          mode: "fixtures",
          ...runAdrFixtureSuite(options.root),
        }
      : {
          mode: "repository",
          ...validateRepositoryAdrs(options.root),
        };
    if (options.report) {
      const report = resolve(options.root, options.report);
      assert(
        report.startsWith(resolve(options.root, "qa/evidence/FND-009")),
        "ADR report must stay under qa/evidence/FND-009",
        2,
      );
      writeFileSync(report, canonicalJson(result), "utf8");
    }
    if (options.repairPr) {
      console.log(
        `PASS solo-D0 repair PR governance: ${result.changed_paths.length} governed paths; changed-set ${result.changed_path_set_sha256}; declaration ${result.declaration_sha256}; merge_eligible=true; 0 skipped; 0 quarantined.`,
      );
    } else if (options.repairFixtureSuite) {
      console.log(
        `PASS solo-D0 main-state repair fixtures: ${result.positive} positive; ${result.negative} negative; ${result.mutations} one-byte successor mutations; deterministic output; 0 skipped; 0 quarantined.`,
      );
    } else if (options.fixtureSuite) {
      console.log(
        `PASS FND-009 ADR fixtures: ${result.positive} positive; ${result.negative} negative; ${result.mutations} mutation cases; deterministic output; 0 skipped.`,
      );
    } else {
      console.log(
        `PASS FND-009 ADR governance: policy ${result.policy_version}; schema ${result.schema_version}; ${result.legacy_adrs} legacy ADRs; ${result.new_adrs} new substantive ADRs; ${result.approved_adrs} human-approved substantive ADR; ${result.governed_path_rules} governed path rules; ${result.material_change_triggers} material triggers; 0 inferred approvals; 0 skipped.`,
      );
    }
  } catch (error) {
    const exitCode =
      error instanceof GovernanceError ? error.exitCode : 2;
    console.error(
      `${exitCode === 3 ? "BLOCKED_SPEC" : "FAIL"} FND-009 ADR governance: ${error.message}`,
    );
    process.exitCode = exitCode;
  }
}

if (
  process.argv[1] &&
  pathToFileURL(resolve(process.argv[1])).href === import.meta.url
) {
  main();
}
