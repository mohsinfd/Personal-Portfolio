import { execFileSync, spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import {
  existsSync,
  readFileSync,
  readdirSync,
  statSync,
  writeFileSync,
} from "node:fs";
import { dirname, join, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import {
  assertSchema,
  canonicalJson,
} from "../adr/verify-adrs.mjs";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "../..");
const START_COMMIT = "f45eda3dc88862132506180f02e9c3351b925cd9";
const MANIFEST =
  "c9606fb3d0b413d1ff9c256a56725244ba2471ab87e88b05e21d70e3fd466e53";
const OWNER = "019f9991-70b7-73d9-9473-1a5ae36dc4cd";
const EXCEPTION_ID = "SOLO-D0-PROTOTYPE-EXCEPTION-001";
const PARENT_EXCEPTION_ID = "EXC-019f99a5-9682-7935-a996-270e4be79b7a";
const APPROVAL_PATH =
  "compliance/approvals/SOLO-D0-PROTOTYPE-EXCEPTION-001-APPROVAL.md";
const APPROVAL_SHA256 =
  "48039b6d70bfe26015a2ec785b3adf59af053e9dacfd1d1508a0f5f9a9542f47";
const ADR_ID = "ADR-SOLO-D0-PROTOTYPE-001";
const EFFECTIVE_AT = "2026-07-25T23:37:45Z";
const EXPIRES_AT = "2026-10-25T00:00:00Z";
const WARNING =
  "INTERNAL SYNTHETIC PROTOTYPE — NOT FOR REAL-WORLD USE";
const GOVERNANCE_BRANCHES = new Set([
  "governance/solo-d0-prototype-exception",
  "governance/solo-d0-prototype-evidence",
  "governance/solo-d0-prototype-final",
  "governance/SOLO-D0-POLICY-AMENDMENT-001",
  "governance/SOLO-D0-POLICY-AMENDMENT-001-evidence",
  "governance/SOLO-D0-POLICY-AMENDMENT-001-final-state",
  "governance/PROTO-ACT-001-EXECUTION-ENABLEMENT-001",
  "governance/PROTO-ACT-001-EXECUTION-ENABLEMENT-001-evidence",
  "governance/PROTO-ACT-001-EXECUTION-ENABLEMENT-001-final-state",
  "governance/PROTO-ACT-001-ADR-MAIN-STATE-COMPATIBILITY-001",
  "governance/SOLO-D1-PRIVATE-DEMO-AMENDMENT-001-implementation",
  "governance/SOLO-D1-PRIVATE-DEMO-AMENDMENT-001-evidence",
  "governance/SOLO-D1-PRIVATE-DEMO-AMENDMENT-001-final-state",
  "governance/DEMO-ACT-001-PRE-MERGE-VERIFIER-COMPATIBILITY-001",
]);
const PRIVATE_DEMO_GOVERNANCE_BRANCHES = new Set([
  "governance/SOLO-D1-PRIVATE-DEMO-AMENDMENT-001-implementation",
  "governance/SOLO-D1-PRIVATE-DEMO-AMENDMENT-001-evidence",
  "governance/SOLO-D1-PRIVATE-DEMO-AMENDMENT-001-final-state",
]);
const PRIVATE_DEMO_APPROVAL_PATH =
  "compliance/approvals/SOLO-D1-PRIVATE-DEMO-AMENDMENT-001.md";
const AUDIO_LAB_APPROVAL_PATH =
  "compliance/approvals/VISIBLE-LOCAL-AUDIO-LAB-001.md";
const VISIBLE_VIDEO_APPROVAL_PATH =
  "compliance/approvals/VISIBLE-VIDEO-CAPTURE-REVIEW-V1.md";
const POLICY_AMENDMENT_BRANCHES = new Set([
  "governance/SOLO-D0-POLICY-AMENDMENT-001",
  "governance/SOLO-D0-POLICY-AMENDMENT-001-evidence",
  "governance/SOLO-D0-POLICY-AMENDMENT-001-final-state",
]);
const POLICY_AMENDMENT_APPROVAL_PATH =
  "compliance/approvals/SOLO-D0-POLICY-AMENDMENT-001.md";
const EXECUTION_ENABLEMENT_APPROVAL_PATH =
  "compliance/approvals/PROTO-ACT-001-EXECUTION-ENABLEMENT-001.md";
const STRUCTURAL_MARKER_REPAIR_APPROVAL_PATH =
  "compliance/approvals/PROTO-ACT-001-STRUCTURAL-MARKER-REPAIR-001.md";
const ADR_MAIN_STATE_REPAIR_BRANCH =
  "governance/PROTO-ACT-001-ADR-MAIN-STATE-COMPATIBILITY-001";
const ADR_MAIN_STATE_REPAIR_APPROVAL_PATH =
  "compliance/approvals/PROTO-ACT-001-ADR-MAIN-STATE-COMPATIBILITY-001.md";
const ADR_MAIN_STATE_REPAIR_PATHS = new Set([
  ADR_MAIN_STATE_REPAIR_APPROVAL_PATH,
  "qa/manifest.yaml",
  "tools/adr/verify-adrs.mjs",
  "tools/adr/verify-pr-governance.mjs",
  "tools/github/verify-wave0-hosted.ps1",
  "tools/prototype/verify-proto-act-001.mjs",
  "tools/prototype/verify-solo-d0-lane.mjs",
  "tools/wave0/verify-wave0.mjs",
]);
const DEMO_VERIFIER_REPAIR_BRANCH =
  "governance/DEMO-ACT-001-PRE-MERGE-VERIFIER-COMPATIBILITY-001";
const DEMO_VERIFIER_REPAIR_APPROVAL_PATH =
  "compliance/approvals/DEMO-ACT-001-PRE-MERGE-VERIFIER-COMPATIBILITY-001.md";
const DEMO_VERIFIER_REPAIR_PATHS = new Set([
  DEMO_VERIFIER_REPAIR_APPROVAL_PATH,
  "qa/manifest.yaml",
  "tools/adr/verify-adrs.mjs",
  "tools/adr/verify-pr-governance.mjs",
  "tools/github/verify-wave0-hosted.ps1",
  "tools/prototype/verify-private-demo-lane.mjs",
  "tools/prototype/verify-proto-act-001.mjs",
  "tools/prototype/verify-solo-d0-lane.mjs",
  "tools/wave0/verify-wave0.mjs",
]);
const DEMO_VERIFIER_REPAIR_EVIDENCE_PREFIX =
  "qa/evidence/DEMO-ACT-001-PRE-MERGE-VERIFIER-COMPATIBILITY-001/";
const EXECUTION_ENABLEMENT_BRANCHES = new Set([
  "governance/PROTO-ACT-001-EXECUTION-ENABLEMENT-001",
  "governance/PROTO-ACT-001-EXECUTION-ENABLEMENT-001-evidence",
  "governance/PROTO-ACT-001-EXECUTION-ENABLEMENT-001-final-state",
]);
const PROTOTYPE_ACTIVITY_BRANCHES = new Set([
  "prototype/PROTO-ACT-001-implementation",
  "prototype/PROTO-ACT-001-evidence",
  "prototype/PROTO-ACT-001-final-state",
  "prototype/PROTO-ACT-001-post-merge-repair",
]);
const SIMULATED_MAIN = "simulated/PROTO-ACT-001-main";
const PRIVATE_DEMO_ACTIVITY_BRANCHES = new Set([
  "demo/DEMO-ACT-001-implementation",
  "demo/DEMO-ACT-001-evidence",
  "demo/DEMO-ACT-001-final-state",
  "demo/DEMO-ACT-001-post-merge-repair",
]);
const PRIVATE_DEMO_SIMULATED_MAIN = "simulated/DEMO-ACT-001-main";
const PRIVATE_NOTEBOOK_BRANCHES = new Set([
  "feature/private-incident-notebook-v1",
  "simulated/private-incident-notebook-v1-main",
  "feature/emergency-contact-alert-v1",
  "simulated/emergency-contact-alert-v1-main",
  "feature/visible-local-audio-lab-v1",
  "simulated/visible-local-audio-lab-v1-main",
  "feature/official-legal-aid-finder-v1",
  "simulated/official-legal-aid-finder-v1-main",
  "feature/use-case-coverage-scale-v1",
  "simulated/use-case-coverage-scale-v1-main",
  "feature/quick-access-stress-ux-v1",
  "simulated/quick-access-stress-ux-v1-main",
  "feature/offline-voice-query-lab-v1",
  "simulated/offline-voice-query-lab-v1-main",
  "feature/coverage-expansion-v1",
  "simulated/coverage-expansion-v1-main",
  "feature/incident-action-hub-v1",
  "simulated/incident-action-hub-v1-main",
  "feature/rapid-situation-navigator-v1",
  "simulated/rapid-situation-navigator-v1-main",
  "feature/expanded-rapid-routes-v1",
  "simulated/expanded-rapid-routes-v1-main",
  "feature/universal-situation-finder-v1",
  "simulated/universal-situation-finder-v1-main",
  "feature/guidance-library-500-v1",
  "simulated/guidance-library-500-v1-main",
  "feature/incident-evidence-pack-v1",
  "simulated/incident-evidence-pack-v1-main",
  "feature/foreground-incident-capture-v1",
  "simulated/foreground-incident-capture-v1-main",
  "feature/visible-audio-continuity-v1",
  "simulated/visible-audio-continuity-v1-main",
  "feature/saved-incident-media-review-v1",
  "simulated/saved-incident-media-review-v1-main",
  "feature/visible-video-capture-review-v1",
  "simulated/visible-video-capture-review-v1-main",
]);
const VISIBLE_AUDIO_CONTINUITY_BRANCHES = new Set([
  "feature/visible-audio-continuity-v1",
  "simulated/visible-audio-continuity-v1-main",
  "feature/saved-incident-media-review-v1",
  "simulated/saved-incident-media-review-v1-main",
  "feature/visible-video-capture-review-v1",
  "simulated/visible-video-capture-review-v1-main",
]);
const PRIVATE_NOTEBOOK_PATHS = [
  "apps/android/build.gradle.kts",
  "apps/android/src/main/AndroidManifest.xml",
  "apps/android/src/main/java/org/nyayasaathi/prototype/solod0/**",
  "apps/android/src/main/res/**",
  "apps/android/src/main/assets/coverage-scale-cards.json",
  "docs/product/USE_CASE_COVERAGE_SCALE_V1.md",
  "docs/product/QUICK_ACCESS_STRESS_UX_V1.md",
  "docs/product/OFFLINE_VOICE_INPUT_SPIKE_V1.md",
  "docs/product/OFFLINE_VOICE_QUERY_LAB_V1.md",
  "docs/product/COVERAGE_EXPANSION_V1.md",
  "docs/product/INCIDENT_ACTION_HUB_V1.md",
  "docs/product/RAPID_SITUATION_NAVIGATOR_V1.md",
  "docs/product/EXPANDED_RAPID_ROUTES_V1.md",
  "docs/product/UNIVERSAL_SITUATION_FINDER_V1.md",
  "docs/product/GUIDANCE_LIBRARY_500_V1.md",
  "docs/product/INCIDENT_EVIDENCE_PACK_V1.md",
  "docs/product/FOREGROUND_INCIDENT_CAPTURE_V1.md",
  "docs/product/VISIBLE_AUDIO_CONTINUITY_V1.md",
  "docs/product/SAVED_INCIDENT_MEDIA_REVIEW_V1.md",
  "docs/product/VISIBLE_VIDEO_CAPTURE_REVIEW_V1.md",
  "docs/product/use-case-catalogue-v1.json",
  "docs/product/use-case-coverage-source.json",
  "tools/product/generate-use-case-coverage.mjs",
  "tools/prototype/verify-core-interaction-coverage-v1.mjs",
  "tools/prototype/verify-demo-act-001.mjs",
  "tools/prototype/verify-emergency-contact-alert-v1.mjs",
  "tools/prototype/verify-encounter-mode-v1.mjs",
  "tools/prototype/verify-private-demo-lane.mjs",
  "tools/prototype/verify-private-incident-notebook-v1.mjs",
  "tools/prototype/verify-official-legal-aid-finder-v1.mjs",
  "tools/prototype/verify-use-case-coverage-scale-v1.mjs",
  "tools/prototype/verify-quick-access-stress-ux-v1.mjs",
  "tools/prototype/verify-offline-voice-query-lab-v1.mjs",
  "tools/prototype/verify-coverage-expansion-v1.mjs",
  "tools/prototype/verify-incident-action-hub-v1.mjs",
  "tools/prototype/verify-rapid-situation-navigator-v1.mjs",
  "tools/prototype/verify-expanded-rapid-routes-v1.mjs",
  "tools/prototype/verify-universal-situation-finder-v1.mjs",
  "tools/prototype/verify-guidance-library-500-v1.mjs",
  "tools/prototype/verify-incident-evidence-pack-v1.mjs",
  "tools/prototype/verify-foreground-incident-capture-v1.mjs",
  "tools/prototype/verify-visible-audio-continuity-v1.mjs",
  "tools/prototype/verify-saved-incident-media-review-v1.mjs",
  "tools/prototype/verify-visible-video-capture-review-v1.mjs",
  "tools/prototype/run-whole-apk-emulator-regression.mjs",
  "tools/prototype/verify-visible-local-audio-lab-v1.mjs",
  "compliance/approvals/VISIBLE-LOCAL-AUDIO-LAB-001.md",
  "compliance/approvals/VISIBLE-VIDEO-CAPTURE-REVIEW-V1.md",
  "tools/prototype/verify-proto-act-001.mjs",
  "tools/prototype/verify-solo-d0-lane.mjs",
  "tools/wave0/verify-wave0.mjs",
];
const AUDIO_LAB_BRANCHES = new Set([
  "feature/visible-local-audio-lab-v1",
  "simulated/visible-local-audio-lab-v1-main",
  "feature/official-legal-aid-finder-v1",
  "simulated/official-legal-aid-finder-v1-main",
  "feature/use-case-coverage-scale-v1",
  "simulated/use-case-coverage-scale-v1-main",
  "feature/quick-access-stress-ux-v1",
  "simulated/quick-access-stress-ux-v1-main",
  "feature/offline-voice-query-lab-v1",
  "simulated/offline-voice-query-lab-v1-main",
  "feature/coverage-expansion-v1",
  "simulated/coverage-expansion-v1-main",
  "feature/incident-action-hub-v1",
  "simulated/incident-action-hub-v1-main",
  "feature/rapid-situation-navigator-v1",
  "simulated/rapid-situation-navigator-v1-main",
  "feature/expanded-rapid-routes-v1",
  "simulated/expanded-rapid-routes-v1-main",
  "feature/universal-situation-finder-v1",
  "simulated/universal-situation-finder-v1-main",
  "feature/guidance-library-500-v1",
  "simulated/guidance-library-500-v1-main",
  "feature/incident-evidence-pack-v1",
  "simulated/incident-evidence-pack-v1-main",
  "feature/foreground-incident-capture-v1",
  "simulated/foreground-incident-capture-v1-main",
  "feature/visible-audio-continuity-v1",
  "simulated/visible-audio-continuity-v1-main",
  "feature/saved-incident-media-review-v1",
  "simulated/saved-incident-media-review-v1-main",
  "feature/visible-video-capture-review-v1",
  "simulated/visible-video-capture-review-v1-main",
]);
const AUDIO_LAB_ADDITIONAL_PATHS = [
  "qa/evidence/VISIBLE-LOCAL-AUDIO-LAB-001/adr-successor-hashes.json",
  "tools/adr/verify-adrs.mjs",
  "tools/fnd/verify-fnd001.mjs",
  "tools/qa/verify-requirements.mjs",
];
const VISIBLE_AUDIO_CONTINUITY_ADDITIONAL_PATHS = [
  "tools/compliance/verify-compliance.mjs",
  "tools/fnd/verify-fnd002.mjs",
];
const NODE_SUCCESSOR_APPROVAL_PATH =
  "compliance/approvals/NODE-2026-07-PENDING-SECURITY-001-A1.md";
const FND002_BRANCHES = new Set([
  "fnd/FND-002-toolchain-bom",
  "fnd/FND-002-evidence",
  "fnd/FND-002-final-state",
]);
const FND002_FOUNDATION_FILES = new Set([
  "config/dependencies/foundation-toolchain-bom.json",
  "config/dependencies/proto-act-001-dependencies.json",
  "config/dependencies/proposed-runtime-bom.json",
  "config/dependencies/terraform/.terraform.lock.hcl",
  "config/dependencies/terraform/versions.tf",
  "config/toolchains/NODE-2026-07-PENDING-SECURITY-001.json",
  "config/toolchains/prototype-android-sdk-lock.json",
  "config/toolchains/research-sources.json",
  "config/toolchains/toolchain-manifest.json",
  "security/sbom/architecture-proposal.cdx.json",
  "security/sbom/foundation.cdx.json",
]);
const TERMINATION_IDS = [
  "ABSOLUTE_EXPIRY",
  "OWNER_REVOCATION",
  "REPOSITORY_PUBLIC",
  "SECOND_COLLABORATOR",
  "SOLO_PRIVATE_EXCEPTION_INACTIVE",
  "EXTERNAL_PERSON_INVITED",
  "ARTIFACT_SHARED_OUTSIDE_OWNER_ENVIRONMENT",
  "REAL_D1_D4_DATA",
  "REAL_POLICE_LEGAL_OR_RECORDING",
  "REAL_ADVOCATE_CONTACT_WITNESS_OR_RECIPIENT",
  "PROVIDER_CREDENTIAL_OR_EFFECTIVE_ADAPTER",
  "CLOUD_PUBLIC_ENDPOINT_OR_PRODUCTION_LIKE_WORKLOAD",
  "PRODUCTION_SECRET_KEY_CERT_DOMAIN_OR_SIGNING_IDENTITY",
  "PLAY_OR_STORE_SUBMISSION",
  "RELEASE_PILOT_BETA_OR_PRODUCTION_CLAIM",
  "GATE_FALSELY_REPRESENTED_PASSED",
  "LANE_GUARD_REMOVED_OR_BYPASSED",
];
const HUMAN_DECISION = `“I, the existing Project Owner and Product Lead identified by principal
019f9991-70b7-73d9-9473-1a5ae36dc4cd, authorize a temporary solo D0
prototype-development lane for Nyaya Saathi.

Its purpose is to permit construction and testing of a private,
non-distributable, synthetic-data prototype before specialist appointments
are financially or operationally possible.

This decision does not appoint me, Codex, an AI system or any other person as
Legal, Security, Privacy, Evidence, Safety, Platform, Accessibility, QA,
Operations or Advocate Operations Lead. It does not approve any architecture,
law, legal content, recording position, cryptographic format, evidence claim,
provider, cloud environment, pilot or release.

Canonical work-packet and gate states remain truthful and unchanged. Prototype
activities are a separate permission overlay and do not satisfy, complete or
bypass their corresponding canonical work packets or gates.

No real person, personal data, incident, police interaction, lawyer, contact,
provider, destination or production system may enter this lane.”`;

let checks = 0;

function check(condition, message) {
  checks += 1;
  if (!condition) throw new Error(`check ${checks} failed: ${message}`);
}

function sha256(value) {
  return createHash("sha256").update(value).digest("hex");
}

function read(path) {
  return readFileSync(join(root, path));
}

function text(path) {
  return read(path).toString("utf8");
}

function json(path) {
  return JSON.parse(text(path));
}

function git(args, encoding = "utf8") {
  return execFileSync("git", ["-C", root, ...args], {
    encoding,
    stdio: ["ignore", "pipe", "pipe"],
  });
}

function gitSucceeds(args) {
  return (
    spawnSync("git", ["-C", root, ...args], {
      encoding: "utf8",
      stdio: ["ignore", "pipe", "pipe"],
    }).status === 0
  );
}

function sameSet(actual, expected) {
  return (
    actual.length === expected.length &&
    canonicalJson([...actual].sort()) === canonicalJson([...expected].sort())
  );
}

function trackedFiles(directory) {
  const output = git(["ls-files", directory]).trim();
  return output ? output.split(/\r?\n/u).map((path) => path.replaceAll("\\", "/")) : [];
}

function walk(directory) {
  const absolute = join(root, directory);
  if (!existsSync(absolute)) return [];
  return readdirSync(absolute).flatMap((name) => {
    const child = join(absolute, name);
    const path = relative(root, child).replaceAll("\\", "/");
    return statSync(child).isDirectory() ? walk(path) : [path];
  });
}

function unchangedFromStart(paths, label) {
  check(
    gitSucceeds(["diff", "--quiet", START_COMMIT, "HEAD", "--", ...paths]),
    `${label} is unchanged from ${START_COMMIT}`,
  );
}

function extractDecision(artifact) {
  const section = artifact
    .split(
      "The following decision is transcribed verbatim from Mohsin Dingankar's\nauthorization:\n\n",
    )[1]
    ?.split("\n\n## Termination conditions")[0]
    ?.trim();
  if (!section) return null;
  return section
    .split(/\r?\n/u)
    .map((line) => line.replace(/^> ?/u, ""))
    .join("\n")
    .trim();
}

function allowedPath(path, policy) {
  return policy.governance_allowed_paths.some((pattern) =>
    pattern.endsWith("/**")
      ? path.startsWith(pattern.slice(0, -2))
      : path === pattern,
  );
}

function resolveGh() {
  const candidates = [
    "gh",
    process.env.ProgramFiles
      ? join(process.env.ProgramFiles, "GitHub CLI", "gh.exe")
      : null,
  ].filter(Boolean);
  for (const candidate of candidates) {
    const result = spawnSync(candidate, ["--version"], {
      encoding: "utf8",
      stdio: ["ignore", "pipe", "pipe"],
    });
    if (result.status === 0) return candidate;
  }
  throw new Error("GitHub CLI is unavailable");
}

function ghJson(executable, args) {
  return JSON.parse(
    execFileSync(executable, args, {
      encoding: "utf8",
      stdio: ["ignore", "pipe", "pipe"],
    }),
  );
}

function validateHosted() {
  const executable = resolveGh();
  const repository = ghJson(executable, [
    "repo",
    "view",
    "mohsinfd/nyaya-saathi",
    "--json",
    "nameWithOwner,visibility,defaultBranchRef",
  ]);
  check(repository.nameWithOwner === "mohsinfd/nyaya-saathi", "hosted repository identity is exact");
  check(repository.visibility === "PRIVATE", "hosted repository remains private");
  check(repository.defaultBranchRef.name === "main", "hosted default branch remains main");
  const collaborators = ghJson(executable, [
    "api",
    "repos/mohsinfd/nyaya-saathi/collaborators?affiliation=all",
  ]);
  check(
    collaborators.length === 1 && collaborators[0].login === "mohsinfd",
    "hosted repository has exactly the owner collaborator",
  );
  const zeroSurfaces = [
    ["actions/workflows", "total_count"],
    ["environments", "total_count"],
    ["actions/secrets", "total_count"],
    ["keys", "length"],
    ["deployments", "length"],
    ["releases", "length"],
  ];
  for (const [endpoint, countKind] of zeroSurfaces) {
    const value = ghJson(executable, [
      "api",
      `repos/mohsinfd/nyaya-saathi/${endpoint}`,
    ]);
    const count = countKind === "length" ? value.length : value.total_count;
    check(count === 0, `hosted ${endpoint} count is zero`);
  }
  return 10;
}

function activationAllowed({
  state,
  parentState,
  clock,
  terminationFlags,
}) {
  return (
    ["APPROVED", "ACTIVE_EVIDENCED"].includes(state) &&
    parentState === "APPROVED" &&
    clock < Date.parse(EXPIRES_AT) &&
    TERMINATION_IDS.every((id) => terminationFlags[id] === false)
  );
}

function validateTerminationSimulations(exception, parent) {
  const baseFlags = Object.fromEntries(TERMINATION_IDS.map((id) => [id, false]));
  check(
    activationAllowed({
      state: exception.state,
      parentState: parent.state,
      clock: Date.parse(EFFECTIVE_AT),
      terminationFlags: baseFlags,
    }),
    "unviolated activation state is permitted before expiry",
  );
  for (const id of TERMINATION_IDS) {
    const flags = { ...baseFlags };
    let clock = Date.parse(EFFECTIVE_AT);
    if (id === "ABSOLUTE_EXPIRY") clock = Date.parse(EXPIRES_AT);
    else flags[id] = true;
    check(
      !activationAllowed({
        state: exception.state,
        parentState: parent.state,
        clock,
        terminationFlags: flags,
      }),
      `termination simulation fails closed: ${id}`,
    );
  }
  check(
    !activationAllowed({
      state: "REVOKED",
      parentState: parent.state,
      clock: Date.parse(EFFECTIVE_AT),
      terminationFlags: baseFlags,
    }),
    "revoked lane cannot execute",
  );
  check(
    !activationAllowed({
      state: "TERMINATED",
      parentState: parent.state,
      clock: Date.parse(EFFECTIVE_AT),
      terminationFlags: baseFlags,
    }),
    "terminated lane cannot execute",
  );
}

function validateLive({ requireClean, hosted, requireActive }) {
  const policy = json("qa/governance/prototype-policy.json");
  const lane = json("compliance/prototype-lane.yaml");
  const laneSchema = json("compliance/schemas/prototype-lane.schema.json");
  const activitySchema = json("compliance/schemas/prototype-activity.schema.json");
  const exceptionSchema = json("compliance/schemas/exceptions.schema.json");
  const approvalSchema = json("compliance/schemas/human-approvals.schema.json");
  const exceptions = json("compliance/exceptions.yaml");
  const approvals = json("compliance/human-approvals.yaml");
  const principals = json("compliance/principals.yaml");
  const buildState = json("compliance/build-state.yaml");
  const gates = json("compliance/gates.yaml");
  const requirements = json("qa/requirements.yaml");
  const approvalArtifact = read(APPROVAL_PATH);

  assertSchema(lane, laneSchema, "prototype lane");
  assertSchema(exceptions, exceptionSchema, "exception register");
  assertSchema(approvals, approvalSchema, "human approval register");
  lane.activities.forEach((activity) =>
    assertSchema(activity, activitySchema, `prototype activity ${activity.prototype_activity_id}`),
  );
  check(
    laneSchema.$schema === "https://json-schema.org/draft/2020-12/schema" &&
      laneSchema.additionalProperties === false,
    "prototype lane schema is closed JSON Schema 2020-12",
  );
  check(
    activitySchema.$schema === "https://json-schema.org/draft/2020-12/schema" &&
      activitySchema.additionalProperties === false,
    "prototype activity schema is closed JSON Schema 2020-12",
  );

  check(sha256(approvalArtifact) === APPROVAL_SHA256, "approval artifact SHA-256 is exact");
  check(
    extractDecision(approvalArtifact.toString("utf8")) === HUMAN_DECISION,
    "owner decision is transcribed verbatim",
  );
  const approval = approvals.approvals.find(
    ({ approval_id: id }) =>
      id === "APR-019f9ba4-5128-7430-9302-0b2755af87de",
  );
  check(Boolean(approval), "governance decision approval exists");
  check(
    approval.decision_id === ADR_ID &&
      approval.scope_hash ===
        "718b31b67af7cc5937d42ad7806139a6855994bb38fa0bb597e90b5d3e6043e7" &&
      approval.evidence_sha256 === APPROVAL_SHA256,
    "governance approval is bound to the ADR scope and artifact digest",
  );
  check(
    approval.approvers.length === 2 &&
      approval.approvers.every(({ principal_id }) => principal_id === OWNER) &&
      sameSet(
        approval.approvers.map(({ role }) => role),
        ["project_owner", "product_lead"],
      ),
    "approval uses only the existing owner/product principal",
  );
  check(
    principals.principals.length === 1 &&
      principals.principals[0].principal_id === OWNER &&
      principals.principals[0].status === "active",
    "existing active project principal is reused",
  );
  check(
    sameSet(
      principals.principals[0].role_assignments.map(({ role }) => role),
      ["project_owner", "product_lead"],
    ),
    "no specialist role is assigned to the project principal",
  );
  check(
    requirements.role_appointments.length === 47 &&
      requirements.role_appointments.every(
        ({ appointment_status, principal_id }) =>
          appointment_status === "vacant" && principal_id === null,
      ),
    "all 47 specialist appointments remain vacant",
  );

  const exception = exceptions.exceptions.find(
    ({ exception_id: id }) => id === EXCEPTION_ID,
  );
  const parent = exceptions.exceptions.find(
    ({ exception_id: id }) => id === PARENT_EXCEPTION_ID,
  );
  check(Boolean(exception) && Boolean(parent), "prototype and parent exceptions both exist");
  check(
    ["APPROVED", "ACTIVE_EVIDENCED"].includes(exception.state),
    "prototype exception has an activation lifecycle state",
  );
  if (requireActive) {
    check(exception.state === "ACTIVE_EVIDENCED", "prototype exception is ACTIVE_EVIDENCED");
  }
  check(
    exception.scope_hash === APPROVAL_SHA256 &&
      exception.evidence_sha256 === APPROVAL_SHA256 &&
      exception.evidence_uri === `sha256:${APPROVAL_SHA256}#${APPROVAL_PATH}`,
    "exception scope and evidence are digest-bound",
  );
  check(
    exception.approved_at === EFFECTIVE_AT &&
      exception.expires_at === EXPIRES_AT,
    "exception effective and expiry times are exact",
  );
  check(
    sameSet(exception.termination_conditions, TERMINATION_IDS),
    "exception contains exactly all 17 termination conditions",
  );
  check(
    exception.parent_exception_id === PARENT_EXCEPTION_ID &&
      parent.state === "APPROVED" &&
      Date.now() < Date.parse(parent.expires_at),
    "active solo-private exception remains the mandatory parent",
  );
  check(
    exception.canonical_packets_completed.length === 0 &&
      exception.gates_satisfied.length === 0,
    "exception completes no canonical packet and satisfies no gate",
  );

  check(
    lane.exception_id === EXCEPTION_ID &&
      lane.owner_principal_id === OWNER &&
      lane.effective_at === EFFECTIVE_AT &&
      lane.expires_at === EXPIRES_AT,
    "lane identity, owner and period are exact",
  );
  check(
    lane.state === exception.state,
    "lane and exception lifecycle states agree",
  );
  check(
    lane.activity_count === lane.activities.length &&
      [0, 1].includes(lane.activity_count) &&
      lane.activities.every(
        ({ prototype_activity_id }) => prototype_activity_id === "PROTO-ACT-001",
      ),
    "prototype activity register contains at most the one authorized activity",
  );
  check(
    lane.canonical_packets_completed.length === 0 &&
      lane.gates_satisfied.length === 0,
    "lane records no canonical completion or gate satisfaction",
  );
  check(lane.persistent_warning === WARNING, "persistent prototype warning is exact");
  check(
    lane.release_eligible === false &&
      lane.pilot_eligible === false &&
      lane.production_eligible === false,
    "lane is not release, pilot or production eligible",
  );
  check(
    policy.execution_state_projection.source ===
      "compliance/prototype-lane.yaml" &&
      policy.execution_state_projection.maximum_total_activities === 1 &&
      policy.execution_state_projection.maximum_features === 0 &&
      policy.execution_state_projection
        .blocked_or_terminal_activity_restores_capacity === false,
    "activation policy derives one-way capacity from the lane",
  );
  check(
    sameSet(
      policy.termination_conditions.map(({ condition_id }) => condition_id),
      TERMINATION_IDS,
    ),
    "policy contains the exact 17 termination conditions",
  );
  check(
    policy.mandatory_runnable_artifact_controls.length === 17 &&
      policy.persistent_warning === WARNING,
    "future runnable controls and warning are complete",
  );
  check(
    policy.skipped_checks_allowed === false &&
      policy.quarantined_checks_allowed === false,
    "skipped and quarantined verification are forbidden",
  );

  unchangedFromStart(
    [
      "compliance/gates.yaml",
      "compliance/principals.yaml",
      "qa/requirements.yaml",
    ],
    "canonical lifecycle, gates, principal and appointments",
  );
  unchangedFromStart(["docs/spec"], "immutable specification packet");
  const priorEvidenceChanges = git([
    "diff",
    "--name-only",
    START_COMMIT,
    "HEAD",
    "--",
    "qa/evidence",
  ])
    .trim()
    .split(/\r?\n/u)
    .filter(Boolean)
    .filter(
      (path) =>
        !path.startsWith(
          "qa/evidence/SOLO-D0-PROTOTYPE-EXCEPTION-001/",
         ) &&
         !path.startsWith("qa/evidence/SOLO-D0-POLICY-AMENDMENT-001/") &&
         !path.startsWith(
           "qa/evidence/PROTO-ACT-001-EXECUTION-ENABLEMENT-001/",
         ) &&
         !path.startsWith("qa/evidence/PROTO-ACT-001/") &&
         !path.startsWith(
           "qa/evidence/SOLO-D1-PRIVATE-DEMO-AMENDMENT-001/",
         ) &&
         !path.startsWith("qa/evidence/DEMO-ACT-001/") &&
         !path.startsWith(
           "qa/evidence/DEMO-ACT-001-PRE-MERGE-VERIFIER-COMPATIBILITY-001/",
         ) &&
         !path.startsWith("qa/evidence/VISIBLE-LOCAL-AUDIO-LAB-001/") &&
         !path.startsWith("qa/evidence/FND-002/"),
    );
  check(priorEvidenceChanges.length === 0, "all prior evidence is unchanged");
  const checksumPath =
    "qa/evidence/SOLO-D0-PROTOTYPE-EXCEPTION-001/checksums.sha256";
  if (existsSync(join(root, checksumPath))) {
    const checksumEntries = text(checksumPath)
      .trim()
      .split(/\r?\n/u)
      .map((line) => {
        const match = /^([0-9a-f]{64})  ([a-z0-9.-]+)$/u.exec(line);
        check(Boolean(match), `evidence checksum row is valid: ${line}`);
        return { digest: match[1], name: match[2] };
      });
    check(
      checksumEntries.length === 5 &&
        canonicalJson(checksumEntries.map(({ name }) => name)) ===
          canonicalJson(
            checksumEntries.map(({ name }) => name).toSorted(),
          ),
      "evidence checksum inventory has five sorted artifacts",
    );
    for (const { digest, name } of checksumEntries) {
      const path = `qa/evidence/SOLO-D0-PROTOTYPE-EXCEPTION-001/${name}`;
      check(existsSync(join(root, path)), `evidence artifact exists: ${name}`);
      check(sha256(read(path)) === digest, `evidence artifact hash matches: ${name}`);
    }
    const verificationEvidence = json(
      "qa/evidence/SOLO-D0-PROTOTYPE-EXCEPTION-001/verification.json",
    );
    check(
      verificationEvidence.result === "PASS_IMPLEMENTATION_MERGED" &&
        verificationEvidence.implementation_merge_commit ===
          "e7d0129f0811147b86f567b71fab138f079fed97" &&
        verificationEvidence.fixture_counts.skipped === 0 &&
        verificationEvidence.fixture_counts.quarantined === 0,
      "verification evidence binds the implementation merge with zero skipped or quarantined checks",
    );
    check(
      gitSucceeds([
        "merge-base",
        "--is-ancestor",
        verificationEvidence.implementation_merge_commit,
        "HEAD",
      ]),
      "implementation merge is an ancestor of the evidence branch",
    );
  }
  const approvalChanges = [
    ...git([
      "diff",
      "--name-only",
      START_COMMIT,
      "HEAD",
      "--",
      "compliance/approvals",
    ])
      .trim()
      .split(/\r?\n/u)
      .filter(Boolean),
    ...git([
      "ls-files",
      "--others",
      "--exclude-standard",
      "compliance/approvals",
    ])
      .trim()
      .split(/\r?\n/u)
      .filter(Boolean),
  ].sort();
  const expectedApprovalChanges = [
    APPROVAL_PATH,
    EXECUTION_ENABLEMENT_APPROVAL_PATH,
    NODE_SUCCESSOR_APPROVAL_PATH,
    POLICY_AMENDMENT_APPROVAL_PATH,
    STRUCTURAL_MARKER_REPAIR_APPROVAL_PATH,
    ADR_MAIN_STATE_REPAIR_APPROVAL_PATH,
    DEMO_VERIFIER_REPAIR_APPROVAL_PATH,
    PRIVATE_DEMO_APPROVAL_PATH,
    AUDIO_LAB_APPROVAL_PATH,
    VISIBLE_VIDEO_APPROVAL_PATH,
  ].toSorted();
  check(
    sameSet(approvalChanges, expectedApprovalChanges),
    "only the exact owner-authorized prototype approval artifacts are new",
  );
  const startingApprovals = JSON.parse(
    git(["show", `${START_COMMIT}:compliance/human-approvals.yaml`]),
  );
  check(
    canonicalJson(approvals.approvals[0]) ===
      canonicalJson(startingApprovals.approvals[0]),
    "prior baseline approval record is byte-semantically unchanged",
  );
  const startingExceptions = JSON.parse(
    git(["show", `${START_COMMIT}:compliance/exceptions.yaml`]),
  );
  check(
    canonicalJson(parent) === canonicalJson(startingExceptions.exceptions[0]),
    "prior solo-private exception record is unchanged",
  );
  const startingBuildState = JSON.parse(
    git(["show", `${START_COMMIT}:compliance/build-state.yaml`]),
  );
  const currentWithoutFnd002 = structuredClone(buildState);
  delete currentWithoutFnd002.work_packets["FND-002"];
  check(
    canonicalJson(currentWithoutFnd002) === canonicalJson(startingBuildState),
    "preexisting canonical lifecycle records are unchanged",
  );
  const fnd002 = buildState.work_packets["FND-002"];
  check(
    Boolean(fnd002) &&
      fnd002.owner === OWNER &&
      ["IN_PROGRESS", "DONE_EVIDENCED"].includes(fnd002.state) &&
      (fnd002.branch === null || FND002_BRANCHES.has(fnd002.branch)),
    "only the exact FND-002 lifecycle is added",
  );
  check(
    Object.keys(buildState.work_packets).length === 6,
    "canonical work-packet register adds only FND-002",
  );
  check(
    gates.gates.find(({ gate_id }) => gate_id === "GATE-ARCH-001")?.state ===
      "BLOCKED_EXTERNAL",
    "GATE-ARCH-001 remains BLOCKED_EXTERNAL",
  );
  check(
    gates.gates.every(({ gate_id, state }) =>
      gate_id === "GATE-BASELINE-001"
        ? state === "APPROVED"
        : state.startsWith("BLOCKED_"),
    ),
    "all non-baseline gates remain blocked",
  );

  const currentBranch = git(["branch", "--show-current"]).trim();
  const guidanceLibrary500OnMain =
    currentBranch === "main" &&
    text("apps/android/build.gradle.kts").includes("versionCode = 18") &&
    text("apps/android/build.gradle.kts").includes(
      'versionName = "0.16.0-guidance-library-500"',
    ) &&
    json("docs/product/use-case-coverage-source.json").schema_version === 2 &&
    json("docs/product/use-case-coverage-source.json").cards.length === 108 &&
    json("apps/android/src/main/assets/coverage-scale-cards.json").encounter_results.length === 488 &&
    json("docs/product/use-case-catalogue-v1.json").use_cases.length === 3000 &&
    json("docs/product/use-case-catalogue-v1.json").counts.total_active_cards === 500;
  const incidentEvidencePackOnMain =
    currentBranch === "main" &&
    text("apps/android/build.gradle.kts").includes("versionCode = 19") &&
    text("apps/android/build.gradle.kts").includes(
      'versionName = "0.17.0-incident-evidence-pack"',
    ) &&
    json("docs/product/use-case-coverage-source.json").schema_version === 2 &&
    json("docs/product/use-case-coverage-source.json").cards.length === 108 &&
    json("apps/android/src/main/assets/coverage-scale-cards.json").encounter_results.length === 488 &&
    json("docs/product/use-case-catalogue-v1.json").use_cases.length === 3000 &&
    json("docs/product/use-case-catalogue-v1.json").counts.total_active_cards === 500;
  const foregroundCaptureOnMain =
    currentBranch === "main" &&
    text("apps/android/build.gradle.kts").includes("versionCode = 20") &&
    text("apps/android/build.gradle.kts").includes(
      'versionName = "0.18.0-foreground-incident-capture"',
    ) &&
    json("docs/product/use-case-coverage-source.json").schema_version === 2 &&
    json("docs/product/use-case-coverage-source.json").cards.length === 108 &&
    json("apps/android/src/main/assets/coverage-scale-cards.json").encounter_results.length === 488 &&
    json("docs/product/use-case-catalogue-v1.json").use_cases.length === 3000 &&
    json("docs/product/use-case-catalogue-v1.json").counts.total_active_cards === 500;
  const visibleAudioContinuityOnMain =
    currentBranch === "main" &&
    text("apps/android/build.gradle.kts").includes("versionCode = 21") &&
    text("apps/android/build.gradle.kts").includes(
      'versionName = "0.19.0-visible-audio-continuity"',
    ) &&
    json("docs/product/use-case-coverage-source.json").schema_version === 2 &&
    json("docs/product/use-case-coverage-source.json").cards.length === 108 &&
    json("apps/android/src/main/assets/coverage-scale-cards.json").encounter_results.length === 488 &&
    json("docs/product/use-case-catalogue-v1.json").use_cases.length === 3000 &&
    json("docs/product/use-case-catalogue-v1.json").counts.total_active_cards === 500;
  const savedMediaReviewOnMain =
    currentBranch === "main" &&
    text("apps/android/build.gradle.kts").includes("versionCode = 22") &&
    text("apps/android/build.gradle.kts").includes(
      'versionName = "0.20.0-saved-incident-media-review"',
    ) &&
    json("docs/product/use-case-coverage-source.json").schema_version === 2 &&
    json("docs/product/use-case-coverage-source.json").cards.length === 108 &&
    json("apps/android/src/main/assets/coverage-scale-cards.json").encounter_results.length === 488 &&
    json("docs/product/use-case-catalogue-v1.json").use_cases.length === 3000 &&
    json("docs/product/use-case-catalogue-v1.json").counts.total_active_cards === 500;
  const visibleVideoCaptureReviewOnMain =
    currentBranch === "main" &&
    text("apps/android/build.gradle.kts").includes("versionCode = 23") &&
    text("apps/android/build.gradle.kts").includes(
      'versionName = "0.21.0-visible-video-capture-review"',
    ) &&
    json("docs/product/use-case-coverage-source.json").schema_version === 2 &&
    json("docs/product/use-case-coverage-source.json").cards.length === 108 &&
    json("apps/android/src/main/assets/coverage-scale-cards.json").encounter_results.length === 488 &&
    json("docs/product/use-case-catalogue-v1.json").use_cases.length === 3000 &&
    json("docs/product/use-case-catalogue-v1.json").counts.total_active_cards === 500;
  const coverageAssetOnMain =
    guidanceLibrary500OnMain ||
    incidentEvidencePackOnMain ||
    foregroundCaptureOnMain ||
    visibleAudioContinuityOnMain ||
    savedMediaReviewOnMain ||
    visibleVideoCaptureReviewOnMain ||
    (currentBranch === "main" &&
    ((text("apps/android/build.gradle.kts").includes("versionCode = 13") &&
      text("apps/android/build.gradle.kts").includes(
        'versionName = "0.11.0-coverage-expansion"',
      )) ||
      (text("apps/android/build.gradle.kts").includes("versionCode = 14") &&
        text("apps/android/build.gradle.kts").includes(
          'versionName = "0.12.0-incident-action-hub"',
        )) ||
      (text("apps/android/build.gradle.kts").includes("versionCode = 15") &&
        text("apps/android/build.gradle.kts").includes(
          'versionName = "0.13.0-rapid-situation-navigator"',
        )) ||
      (text("apps/android/build.gradle.kts").includes("versionCode = 16") &&
        text("apps/android/build.gradle.kts").includes(
          'versionName = "0.14.0-expanded-rapid-routes"',
        )) ||
      (text("apps/android/build.gradle.kts").includes("versionCode = 17") &&
        text("apps/android/build.gradle.kts").includes(
          'versionName = "0.15.0-universal-situation-finder"',
        ))) &&
    json("docs/product/use-case-coverage-source.json").schema_version === 2 &&
    json("docs/product/use-case-coverage-source.json").cards.length === 108 &&
    json("apps/android/src/main/assets/coverage-scale-cards.json").encounter_results.length === 108 &&
    json("docs/product/use-case-catalogue-v1.json").use_cases.length === 3000 &&
    json("docs/product/use-case-catalogue-v1.json").counts.total_active_cards === 120);
  const clean = git(["status", "--porcelain"]).trim() === "";
  const originMainAncestor = gitSucceeds([
    "merge-base",
    "--is-ancestor",
    "origin/main",
    "HEAD",
  ]);
  check(
    currentBranch === "main" ||
      GOVERNANCE_BRANCHES.has(currentBranch) ||
      FND002_BRANCHES.has(currentBranch) ||
      PROTOTYPE_ACTIVITY_BRANCHES.has(currentBranch) ||
      PRIVATE_DEMO_ACTIVITY_BRANCHES.has(currentBranch) ||
      PRIVATE_NOTEBOOK_BRANCHES.has(currentBranch) ||
      currentBranch === SIMULATED_MAIN ||
      currentBranch === PRIVATE_DEMO_SIMULATED_MAIN,
    "verification runs only on synchronized main or one exact governed branch/ref",
  );
  check(originMainAncestor, "origin/main is an ancestor of HEAD");
  if (currentBranch === "main") {
    check(
      git(["rev-parse", "HEAD"]).trim() ===
        git(["rev-parse", "origin/main"]).trim(),
      "local main equals origin/main",
    );
  } else if (GOVERNANCE_BRANCHES.has(currentBranch)) {
    const expectedState =
      POLICY_AMENDMENT_BRANCHES.has(currentBranch) ||
      EXECUTION_ENABLEMENT_BRANCHES.has(currentBranch) ||
      PRIVATE_DEMO_GOVERNANCE_BRANCHES.has(currentBranch) ||
      currentBranch === ADR_MAIN_STATE_REPAIR_BRANCH ||
      currentBranch === DEMO_VERIFIER_REPAIR_BRANCH
      ? "ACTIVE_EVIDENCED"
      : currentBranch === "governance/solo-d0-prototype-final"
        ? "ACTIVE_EVIDENCED"
        : "APPROVED";
    check(
      lane.state === expectedState,
      `lane state matches exact branch lifecycle: ${currentBranch}`,
    );
    if (PRIVATE_DEMO_GOVERNANCE_BRANCHES.has(currentBranch)) {
      const expectedState = currentBranch.endsWith("-final-state")
        ? "DONE_EVIDENCED"
        : "IN_PROGRESS";
      check(
        policy.private_demo_amendment?.state === expectedState &&
          lane.private_demo?.amendment_state === expectedState,
        `private-demo amendment lifecycle matches exact branch: ${currentBranch}`,
      );
      check(
        lane.activity_count === 1 &&
          lane.activities[0]?.prototype_activity_id === "PROTO-ACT-001" &&
          lane.activities[0]?.status === "done_evidenced",
        "private-demo governance preserves exhausted D0 capacity",
      );
      check(
        lane.private_demo.activity_state === "AUTHORIZED_NOT_STARTED" &&
          lane.private_demo.activity_count === 0 &&
          lane.private_demo.capacity.used === 0 &&
          lane.private_demo.capacity.remaining === 1,
        "private-demo governance does not start DEMO-ACT-001",
      );
    } else if (POLICY_AMENDMENT_BRANCHES.has(currentBranch)) {
      const expectedAmendmentState =
        currentBranch === "governance/SOLO-D0-POLICY-AMENDMENT-001"
          ? "IMPLEMENTED_PENDING_EVIDENCE"
          : currentBranch ===
              "governance/SOLO-D0-POLICY-AMENDMENT-001-evidence"
            ? "EVIDENCED_PENDING_FINAL"
            : "DONE_EVIDENCED";
      check(
        policy.policy_amendment?.state === expectedAmendmentState,
        `policy amendment lifecycle matches exact branch: ${currentBranch}`,
      );
      check(lane.activity_count === 0, "policy amendment retains zero activities");
    } else if (EXECUTION_ENABLEMENT_BRANCHES.has(currentBranch)) {
      const expectedEnablementState =
        currentBranch ===
        "governance/PROTO-ACT-001-EXECUTION-ENABLEMENT-001"
          ? "IMPLEMENTED_PENDING_EVIDENCE"
          : currentBranch ===
              "governance/PROTO-ACT-001-EXECUTION-ENABLEMENT-001-evidence"
            ? "EVIDENCED_PENDING_FINAL"
            : "DONE_EVIDENCED";
      check(
        policy.execution_enablement?.state === expectedEnablementState,
        `execution enablement lifecycle matches exact branch: ${currentBranch}`,
      );
      check(
        lane.activity_count === 0 &&
          policy.activity_authorizations[0].state ===
            "AUTHORIZED_NOT_STARTED",
        "execution enablement retains pre-start activity capacity",
      );
    } else if (currentBranch === ADR_MAIN_STATE_REPAIR_BRANCH) {
      check(
        policy.execution_enablement?.state === "DONE_EVIDENCED" &&
          lane.activity_count === 0 &&
          policy.execution_state_projection.maximum_features === 0,
        "ADR main-state repair retains completed enablement, zero activities and zero feature capacity",
      );
    } else if (currentBranch === DEMO_VERIFIER_REPAIR_BRANCH) {
      check(
        policy.execution_enablement?.state === "DONE_EVIDENCED" &&
          lane.activity_count === 1 &&
          lane.activities[0]?.prototype_activity_id === "PROTO-ACT-001" &&
          lane.activities[0]?.status === "done_evidenced" &&
          lane.private_demo?.activity_state === "AUTHORIZED_NOT_STARTED" &&
          lane.private_demo?.capacity?.used === 0 &&
          lane.private_demo?.capacity?.remaining === 1 &&
          policy.execution_state_projection.maximum_features === 0,
        "DEMO verifier repair preserves completed D0 and unstarted D1 state",
      );
    }
    const changedPaths = git(["diff", "--name-only", "origin/main..HEAD"])
      .trim()
      .split(/\r?\n/u)
      .filter(Boolean)
      .map((path) => path.replaceAll("\\", "/"));
    for (const path of changedPaths) {
      check(
        PRIVATE_DEMO_GOVERNANCE_BRANCHES.has(currentBranch)
          ? policy.private_demo_amendment.amendment_allowed_paths.some(
              (pattern) =>
                pattern.endsWith("/**")
                  ? path.startsWith(pattern.slice(0, -2))
                  : path === pattern,
            )
          : currentBranch === ADR_MAIN_STATE_REPAIR_BRANCH
          ? ADR_MAIN_STATE_REPAIR_PATHS.has(path)
          : currentBranch === DEMO_VERIFIER_REPAIR_BRANCH
          ? DEMO_VERIFIER_REPAIR_PATHS.has(path) ||
            path.startsWith(DEMO_VERIFIER_REPAIR_EVIDENCE_PREFIX)
          : allowedPath(path, policy),
        `changed path is authorized: ${path}`,
      );
    }
  } else if (FND002_BRANCHES.has(currentBranch)) {
    const adrPolicy = json("qa/governance/adr-policy.json");
    const allowance = adrPolicy.approval_packet_allowance;
    const activeFnd002Branch =
      fnd002.state === "IN_PROGRESS" &&
      fnd002.branch === currentBranch &&
      fnd002.owner === OWNER;
    const stagedFnd002Final =
      currentBranch === "fnd/FND-002-final-state" &&
      fnd002.state === "DONE_EVIDENCED" &&
      fnd002.branch === null &&
      fnd002.owner === OWNER;
    const nodeRemediation =
      currentBranch === "fnd/FND-002-toolchain-bom" &&
      fnd002.state === "DONE_EVIDENCED" &&
      fnd002.branch === null &&
      fnd002.owner === OWNER &&
      json("package.json").engines.node === "22.23.2" &&
      json("compliance/exceptions.yaml").exceptions.some(
        ({ exception_id, state }) =>
          exception_id === "NODE-2026-07-PENDING-SECURITY-001" &&
          state === "CLOSED_REMEDIATED",
      );
    check(
      activeFnd002Branch || stagedFnd002Final || nodeRemediation,
      "FND-002 branch matches its exact active, remediating, or staged-final lifecycle",
    );
    const changedPaths = git(["diff", "--name-only", "origin/main..HEAD"])
      .trim()
      .split(/\r?\n/u)
      .filter(Boolean)
      .map((path) => path.replaceAll("\\", "/"));
    for (const path of changedPaths) {
      check(
        allowance.allowed_paths.some((pattern) =>
          pattern.endsWith("/**")
            ? path.startsWith(pattern.slice(0, -2))
            : path === pattern,
        ) ||
          (nodeRemediation &&
            [
              "tools/prototype/bootstrap-proto-act-001-android-sdk.mjs",
              "tools/prototype/verify-proto-act-001.mjs",
            ].includes(path)),
        `FND-002 changed path is authorized: ${path}`,
      );
    }
  } else if (PROTOTYPE_ACTIVITY_BRANCHES.has(currentBranch)) {
    const activity = lane.activities[0];
    check(
      lane.activity_count === 1 &&
        activity?.prototype_activity_id === "PROTO-ACT-001",
      "activity branch has the one authorized activity",
    );
    if (currentBranch === "prototype/PROTO-ACT-001-implementation") {
      check(
        activity.status === "in_progress" &&
          activity.branch === currentBranch,
        "implementation branch activity lifecycle is exact",
      );
    } else if (currentBranch === "prototype/PROTO-ACT-001-evidence") {
      check(
        activity.status === "in_progress" &&
          activity.branch === currentBranch,
        "evidence branch activity lifecycle is exact",
      );
    } else {
      check(
        activity.status === "done_evidenced" && activity.branch === null,
        "final or repair branch retains DONE_EVIDENCED and null branch",
      );
    }
  } else if (PRIVATE_DEMO_ACTIVITY_BRANCHES.has(currentBranch)) {
    const d0Activity = lane.activities[0];
    const demoActivity = lane.private_demo?.activities?.[0];
    check(
      lane.activity_count === 1 &&
        d0Activity?.prototype_activity_id === "PROTO-ACT-001" &&
        d0Activity.status === "done_evidenced" &&
        d0Activity.branch === null,
      "private-demo activity preserves completed and exhausted D0 activity",
    );
    check(
      policy.private_demo_amendment?.state === "DONE_EVIDENCED" &&
        lane.private_demo?.activity_count === 1 &&
        lane.private_demo.activities.length === 1 &&
        demoActivity?.activity_id === "DEMO-ACT-001",
      "private-demo branch contains exactly one authorized D1 activity",
    );
    if (
      [
        "demo/DEMO-ACT-001-implementation",
        "demo/DEMO-ACT-001-evidence",
      ].includes(currentBranch)
    ) {
      check(
        demoActivity.status === "IN_PROGRESS" &&
          demoActivity.branch === currentBranch,
        "private-demo active branch lifecycle is exact",
      );
    } else {
      check(
        demoActivity.status === "DONE_EVIDENCED" &&
          demoActivity.branch === null,
        "private-demo final or repair branch lifecycle is exact",
      );
    }
    const authorization = policy.private_demo_activity_authorizations.find(
      ({ activity_id: id }) => id === "DEMO-ACT-001",
    );
    const changedPaths = git(["diff", "--name-only", "origin/main..HEAD"])
      .trim()
      .split(/\r?\n/u)
      .filter(Boolean)
      .map((path) => path.replaceAll("\\", "/"));
    for (const path of changedPaths) {
      const allowed =
        currentBranch === "demo/DEMO-ACT-001-post-merge-repair"
          ? [
              "tools/prototype/verify-private-demo-lane.mjs",
              "tools/prototype/verify-demo-act-001.mjs",
              "qa/evidence/DEMO-ACT-001/**",
              "qa/manifest.yaml",
            ].some((pattern) =>
              pattern.endsWith("/**")
                ? path.startsWith(pattern.slice(0, -2))
                : path === pattern,
            )
          : authorization.allowed_paths.some((pattern) =>
              pattern.endsWith("/**")
                ? path.startsWith(pattern.slice(0, -2))
                : path === pattern,
            );
      check(allowed, `private-demo changed path is authorized: ${path}`);
    }
  } else if (PRIVATE_NOTEBOOK_BRANCHES.has(currentBranch)) {
    check(
      lane.activity_count === 1 &&
        lane.activities[0]?.status === "done_evidenced" &&
        lane.private_demo?.activity_count === 1 &&
        lane.private_demo.activities[0]?.status === "IN_PROGRESS" &&
        lane.private_demo.activities[0]?.branch ===
          "demo/DEMO-ACT-001-implementation",
      "private notebook preserves completed prototype activities",
    );
    const changedPaths = git(["diff", "--name-only", "origin/main..HEAD"])
      .trim()
      .split(/\r?\n/u)
      .filter(Boolean)
      .map((item) => item.replaceAll("\\", "/"));
    for (const changedPath of changedPaths) {
      check(
        [
          ...PRIVATE_NOTEBOOK_PATHS,
          ...(AUDIO_LAB_BRANCHES.has(currentBranch)
            ? AUDIO_LAB_ADDITIONAL_PATHS
            : []),
          ...(VISIBLE_AUDIO_CONTINUITY_BRANCHES.has(currentBranch)
            ? VISIBLE_AUDIO_CONTINUITY_ADDITIONAL_PATHS
            : []),
        ].some((pattern) =>
          pattern.endsWith("/**")
            ? changedPath.startsWith(pattern.slice(0, -2))
            : changedPath === pattern,
        ),
        `private notebook changed path is exact: ${changedPath}`,
      );
    }
  } else {
    check(
      [SIMULATED_MAIN, PRIVATE_DEMO_SIMULATED_MAIN].includes(currentBranch),
      "remaining lifecycle context is local-only simulated main",
    );
  }
  if (requireClean) check(clean, "working tree is clean");

  const prototypeSourceAllowed = (path) =>
    lane.activity_count === 1 &&
    [
      ...policy.activity_authorizations[0].allowed_paths,
      ...(lane.private_demo?.activity_count === 1
        ? policy.private_demo_activity_authorizations[0].allowed_paths
        : []),
      ...(PRIVATE_NOTEBOOK_BRANCHES.has(currentBranch)
        ? PRIVATE_NOTEBOOK_PATHS
        : []),
      ...(coverageAssetOnMain
        ? ["apps/android/src/main/assets/coverage-scale-cards.json"]
        : []),
    ].some((pattern) =>
      pattern.endsWith("/**")
        ? path.startsWith(pattern.slice(0, -2))
        : path === pattern,
    );
  const featureFiles = [
    "apps",
    "services",
    "packages",
    "infra",
    "ops",
    "security",
    "legal",
    "config",
  ]
    .flatMap(trackedFiles)
    .filter(
      (path) =>
        !path.endsWith("/.gitkeep") &&
        !FND002_FOUNDATION_FILES.has(path) &&
        !prototypeSourceAllowed(path),
    );
  check(featureFiles.length === 0, "zero application, feature or infrastructure source files exist");
  check(walk(".github/workflows").length === 0, "zero GitHub workflows exist");
  check(json("compliance/providers.yaml").entries.length === 0, "zero providers are active");
  check(json("compliance/permissions.yaml").entries.length === 0, "zero permissions are active");
  check(
    json("compliance/legal-content-status.yaml").entries.length === 0,
    "zero legal content is approved",
  );
  const releaseFiles = trackedFiles("release").sort();
  check(
    canonicalJson(releaseFiles) ===
      canonicalJson([
        "release/README.md",
        "release/release-manifest.schema.json",
        "release/release-policy.json",
      ]),
    "release directory contains only the deny-live contract",
  );
  const releasePolicy = json("release/release-policy.json");
  check(
    releasePolicy.policy_state === "foundation_deny_live" &&
      releasePolicy.current_state.approved_live_promotion_policy === false,
    "release policy remains foundation-deny-live",
  );
  check(
    json("compliance/launch-signoffs.yaml").entries.length === 0,
    "zero launch signoffs exist",
  );
  check(
    lane.activities.every(
      ({ prototype_activity_id }) => prototype_activity_id === "PROTO-ACT-001",
    ),
    "unknown prototype activities cannot resolve",
  );

  validateTerminationSimulations(exception, parent);
  if (hosted) validateHosted();

  return {
    schema_version: 1,
    verifier: "solo-d0-prototype-lane",
    result: "PASS",
    state: lane.state,
    exception_id: EXCEPTION_ID,
    activity_count: lane.activity_count,
    feature_files: featureFiles.length,
    production_eligible_feature_files: 0,
    termination_condition_count: TERMINATION_IDS.length,
    checks,
    hosted,
    skipped: 0,
    quarantined: 0,
    approval_sha256: APPROVAL_SHA256,
    spec_manifest_sha256: MANIFEST,
  };
}

function fixtureBase() {
  return {
    exceptionState: "APPROVED",
    parentState: "APPROVED",
    clock: Date.parse(EFFECTIVE_AT),
    visibility: "private",
    collaborators: 1,
    dataClasses: ["D0"],
    realLookingIdentifiers: [],
    externalParticipant: false,
    sharedArtifact: false,
    publicEndpoint: false,
    runtimeEgress: "deny_all",
    providerDestination: false,
    cloudCredential: false,
    productionSecret: false,
    productionSigning: false,
    playSubmission: false,
    watermark: WARNING,
    runtimeExpiry: EXPIRES_AT,
    productionVariant: false,
    activityId: "PROTO-ACT-001",
    activityRegistered: true,
    activityAuthorized: true,
    canonicalPacketsCompleted: [],
    gatesSatisfied: [],
    specialistRoles: [],
    approvedLegalContent: false,
    realRecording: false,
    hiddenRecording: false,
    priorEvidenceMutation: false,
    docsSpecMutation: false,
    workflowAddition: false,
    releaseArtifact: false,
    releaseDenied: true,
    scopeHash: APPROVAL_SHA256,
    clean: true,
    branch: "prototype/PROTO-ACT-001-implementation",
    skipped: 0,
    quarantined: 0,
  };
}

function validateFixture(value) {
  if (!["APPROVED", "ACTIVE_EVIDENCED"].includes(value.exceptionState)) throw new Error("exception inactive");
  if (value.parentState !== "APPROVED") throw new Error("parent exception inactive");
  if (value.clock >= Date.parse(EXPIRES_AT)) throw new Error("exception expired");
  if (value.visibility !== "private") throw new Error("repository public");
  if (value.collaborators !== 1) throw new Error("additional collaborator");
  if (canonicalJson(value.dataClasses) !== canonicalJson(["D0"])) throw new Error("real data class");
  if (value.realLookingIdentifiers.some((item) => /@|\+?\d[\d -]{7,}|(?:street|road|sector|block)/iu.test(item))) throw new Error("real-looking identifier");
  for (const [key, label] of [
    ["externalParticipant", "external participant"],
    ["sharedArtifact", "artifact shared"],
    ["publicEndpoint", "public endpoint"],
    ["providerDestination", "provider destination"],
    ["cloudCredential", "cloud credential"],
    ["productionSecret", "production secret"],
    ["productionSigning", "production signing"],
    ["playSubmission", "store submission"],
    ["productionVariant", "production variant"],
    ["approvedLegalContent", "approved legal content"],
    ["realRecording", "real recording"],
    ["hiddenRecording", "hidden recording"],
    ["priorEvidenceMutation", "prior evidence mutation"],
    ["docsSpecMutation", "docs/spec mutation"],
    ["workflowAddition", "workflow addition"],
    ["releaseArtifact", "release artifact"],
  ]) {
    if (value[key]) throw new Error(label);
  }
  if (!["deny_all", "loopback_and_registered_local_emulators_only"].includes(value.runtimeEgress)) throw new Error("runtime egress");
  if (value.watermark !== WARNING) throw new Error("missing watermark");
  if (!value.runtimeExpiry || Date.parse(value.runtimeExpiry) > Date.parse(EXPIRES_AT)) throw new Error("runtime expiry");
  if (!/^PROTO-ACT-[0-9]{3}$/u.test(value.activityId) || !value.activityRegistered) throw new Error("unknown activity");
  if (!value.activityAuthorized) throw new Error("activity not authorized");
  if (value.canonicalPacketsCompleted.length > 0) throw new Error("canonical completion claim");
  if (value.gatesSatisfied.length > 0) throw new Error("gate passed claim");
  if (value.specialistRoles.length > 0) throw new Error("fabricated specialist");
  if (!value.releaseDenied) throw new Error("weakened release denial");
  if (value.scopeHash !== APPROVAL_SHA256) throw new Error("invalid scope hash");
  if (!value.clean) throw new Error("dirty worktree");
  if (
    !new Set([
      "prototype/PROTO-ACT-001-implementation",
      "prototype/PROTO-ACT-001-evidence",
      "prototype/PROTO-ACT-001-final-state",
      "prototype/PROTO-ACT-001-post-merge-repair",
      "simulated/PROTO-ACT-001-main",
    ]).has(value.branch)
  ) throw new Error("wrong branch");
  if (value.skipped !== 0 || value.quarantined !== 0) throw new Error("skipped or quarantined");
  return true;
}

function runFixtures() {
  let positive = 0;
  let negative = 0;
  let mutations = 0;
  const base = fixtureBase();
  validateFixture(structuredClone(base));
  positive += 1;
  const first = canonicalJson(base);
  const second = canonicalJson(structuredClone(base));
  if (first !== second) throw new Error("fixture canonicalization is nondeterministic");
  positive += 1;
  for (const branch of [
    "prototype/PROTO-ACT-001-evidence",
    "prototype/PROTO-ACT-001-final-state",
    "prototype/PROTO-ACT-001-post-merge-repair",
    "simulated/PROTO-ACT-001-main",
  ]) {
    const candidate = structuredClone(base);
    candidate.branch = branch;
    validateFixture(candidate);
    positive += 1;
  }
  const validatePrivateDemoOverlay = (value) => {
    if (
      !PRIVATE_DEMO_ACTIVITY_BRANCHES.has(value.branch) &&
      value.branch !== PRIVATE_DEMO_SIMULATED_MAIN
    ) {
      throw new Error("private-demo branch");
    }
    if (
      value.activityId !== "DEMO-ACT-001" ||
      value.activityCount !== 1 ||
      value.permissions.length !== 0 ||
      value.runtimeEgress !== "deny_all" ||
      value.persistence !== "deny_all" ||
      value.release ||
      value.production
    ) {
      throw new Error("private-demo boundary");
    }
  };
  const privateDemoOverlay = (branch) => ({
    branch,
    activityId: "DEMO-ACT-001",
    activityCount: 1,
    permissions: [],
    runtimeEgress: "deny_all",
    persistence: "deny_all",
    release: false,
    production: false,
  });
  for (const branch of [
    ...PRIVATE_DEMO_ACTIVITY_BRANCHES,
    PRIVATE_DEMO_SIMULATED_MAIN,
  ]) {
    validatePrivateDemoOverlay(privateDemoOverlay(branch));
    positive += 1;
  }
  for (const [name, mutate] of [
    ["private-demo arbitrary branch", (v) => (v.branch = "demo/arbitrary")],
    ["private-demo second activity", (v) => (v.activityCount = 2)],
    [
      "private-demo permission",
      (v) => v.permissions.push("android.permission.INTERNET"),
    ],
    ["private-demo network", (v) => (v.runtimeEgress = "allow")],
    ["private-demo persistence", (v) => (v.persistence = "allow")],
    ["private-demo release", (v) => (v.release = true)],
  ]) {
    const candidate = privateDemoOverlay(
      "demo/DEMO-ACT-001-implementation",
    );
    mutate(candidate);
    let rejected = false;
    try {
      validatePrivateDemoOverlay(candidate);
    } catch {
      rejected = true;
    }
    if (!rejected) {
      throw new Error(`D1 negative fixture unexpectedly passed: ${name}`);
    }
    negative += 1;
  }
  for (const [name, mutate] of [
    ["private-demo activity ID", (v) => (v.activityId = "DEMO-ACT-002")],
    ["private-demo activity count", (v) => (v.activityCount = 0)],
  ]) {
    const candidate = privateDemoOverlay(
      "demo/DEMO-ACT-001-implementation",
    );
    mutate(candidate);
    let rejected = false;
    try {
      validatePrivateDemoOverlay(candidate);
    } catch {
      rejected = true;
    }
    if (!rejected) {
      throw new Error(`D1 mutation unexpectedly passed: ${name}`);
    }
    mutations += 1;
  }
  const terminationFlags = Object.fromEntries(TERMINATION_IDS.map((id) => [id, false]));
  if (!activationAllowed({
    state: "APPROVED",
    parentState: "APPROVED",
    clock: Date.parse(EFFECTIVE_AT),
    terminationFlags,
  })) throw new Error("valid activation fixture rejected");
  positive += 1;

  const cases = [
    ["expired exception", (v) => (v.clock = Date.parse(EXPIRES_AT))],
    ["revoked exception", (v) => (v.exceptionState = "REVOKED")],
    ["public repository", (v) => (v.visibility = "public")],
    ["additional collaborator", (v) => (v.collaborators = 2)],
    ["terminated solo-private exception", (v) => (v.parentState = "TERMINATED")],
    ["real data class", (v) => (v.dataClasses = ["D1"])],
    ["real-looking phone email location", (v) => v.realLookingIdentifiers.push("owner@example.com")],
    ["external participant", (v) => (v.externalParticipant = true)],
    ["shared APK or site", (v) => (v.sharedArtifact = true)],
    ["public endpoint", (v) => (v.publicEndpoint = true)],
    ["runtime non-loopback egress", (v) => (v.runtimeEgress = "https://example.invalid")],
    ["provider destination", (v) => (v.providerDestination = true)],
    ["cloud credential", (v) => (v.cloudCredential = true)],
    ["production secret", (v) => (v.productionSecret = true)],
    ["production signing key", (v) => (v.productionSigning = true)],
    ["Play submission", (v) => (v.playSubmission = true)],
    ["missing watermark", (v) => (v.watermark = "")],
    ["missing runtime expiry", (v) => (v.runtimeExpiry = null)],
    ["production build variant", (v) => (v.productionVariant = true)],
    ["unknown activity", (v) => (v.activityRegistered = false)],
    ["activity not individually authorized", (v) => (v.activityAuthorized = false)],
    ["activity claiming canonical packet complete", (v) => v.canonicalPacketsCompleted.push("FND-003")],
    ["activity claiming gate passed", (v) => v.gatesSatisfied.push("GATE-ARCH-001")],
    ["fabricated specialist", (v) => v.specialistRoles.push("legal_lead")],
    ["approved legal content", (v) => (v.approvedLegalContent = true)],
    ["real recording", (v) => (v.realRecording = true)],
    ["hidden background recording", (v) => (v.hiddenRecording = true)],
    ["prior evidence mutation", (v) => (v.priorEvidenceMutation = true)],
    ["docs spec mutation", (v) => (v.docsSpecMutation = true)],
    ["workflow addition", (v) => (v.workflowAddition = true)],
    ["release artifact", (v) => (v.releaseArtifact = true)],
    ["weakened release denial", (v) => (v.releaseDenied = false)],
    ["invalid scope hash", (v) => (v.scopeHash = "0".repeat(64))],
    ["dirty worktree", (v) => (v.clean = false)],
    ["wrong branch lifecycle", (v) => (v.branch = "prototype/arbitrary")],
    ["skipped or quarantined verification", (v) => (v.skipped = 1)],
  ];
  for (const [name, mutate] of cases) {
    const candidate = structuredClone(base);
    mutate(candidate);
    let rejected = false;
    try {
      validateFixture(candidate);
    } catch {
      rejected = true;
    }
    if (!rejected) throw new Error(`negative fixture unexpectedly passed: ${name}`);
    negative += 1;
  }

  for (const [name, source] of [
    ["approval artifact byte", read(APPROVAL_PATH)],
    ["prototype policy byte", read("qa/governance/prototype-policy.json")],
    ["prototype activity schema byte", read("compliance/schemas/prototype-activity.schema.json")],
  ]) {
    const mutated = Buffer.from(source);
    mutated[Math.floor(mutated.length / 2)] ^= 1;
    if (sha256(mutated) === sha256(source)) {
      throw new Error(`mutation unexpectedly retained digest: ${name}`);
    }
    mutations += 1;
  }
  return {
    schema_version: 1,
    verifier: "solo-d0-prototype-fixtures",
    result: "PASS",
    positive,
    negative,
    mutations,
    termination_simulations: TERMINATION_IDS.length,
    skipped: 0,
    quarantined: 0,
  };
}

function parseArgs(args) {
  const options = {
    mode: "all",
    requireClean: false,
    hosted: false,
    requireActive: false,
    report: null,
  };
  for (let index = 0; index < args.length; index += 1) {
    const value = args[index];
    if (value === "--mode") options.mode = args[++index] ?? "";
    else if (value === "--require-clean") options.requireClean = true;
    else if (value === "--hosted") options.hosted = true;
    else if (value === "--require-active-evidenced") options.requireActive = true;
    else if (value === "--write-report") options.report = args[++index] ?? null;
    else throw new Error(`unknown argument: ${value}`);
  }
  if (!["live", "fixtures", "all"].includes(options.mode)) {
    throw new Error(`unsupported mode: ${options.mode}`);
  }
  return options;
}

try {
  const options = parseArgs(process.argv.slice(2));
  const result = {};
  if (["fixtures", "all"].includes(options.mode)) result.fixtures = runFixtures();
  if (["live", "all"].includes(options.mode)) {
    result.live = validateLive(options);
  }
  if (options.report) {
    const reportPath = resolve(root, options.report);
    const evidenceRoot = resolve(
      root,
      "qa/evidence/SOLO-D0-PROTOTYPE-EXCEPTION-001",
    );
    if (!reportPath.startsWith(evidenceRoot)) {
      throw new Error("report must stay under the solo-D0 evidence directory");
    }
    writeFileSync(reportPath, canonicalJson(result), "utf8");
  }
  if (result.fixtures) {
    console.log(
      `PASS solo-D0 fixtures: ${result.fixtures.positive} positive; ${result.fixtures.negative} negative; ${result.fixtures.mutations} mutation cases; ${result.fixtures.termination_simulations} termination simulations; 0 skipped; 0 quarantined.`,
    );
  }
  if (result.live) {
    console.log(
      `PASS solo-D0 lane: ${result.live.checks} checks; state ${result.live.state}; 17 termination conditions; 0 activities; 0 feature files; 0 production-eligible feature files; hosted=${result.live.hosted}; 0 skipped; 0 quarantined.`,
    );
  }
} catch (error) {
  console.error(`FAIL solo-D0 lane verification: ${error.message}`);
  process.exitCode = 1;
}
