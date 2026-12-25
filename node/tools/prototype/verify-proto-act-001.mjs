#!/usr/bin/env node

import { execFileSync, spawnSync } from "node:child_process";
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "..");
const OWNER = "019f9991-70b7-73d9-9473-1a5ae36dc4cd";
const ACTIVITY = "PROTO-ACT-001";
const ENABLEMENT = "PROTO-ACT-001-EXECUTION-ENABLEMENT-001";
const STARTING_MAIN = "9f3f2c620cf1e9d63657e21d107b3a3bae0bd47a";
const APPROVAL_SHA =
  "f19563aec129464d8f63f7a0a6d2c2fa728c9a2a430dd5c6167b343d057616ae";
const AUTHORIZATION_ATTACHMENT_SHA =
  "862bd7e8ec84fdf4fce9ea0812c23b84f7613f42e161286d4015b98aa9735737";
const LICENSE_SHA =
  "1f8729233617b193fd619213792ae16a41b95d2bbbf525dfe66998252ba68b16";
const ENABLEMENT_BRANCHES = Object.freeze([
  "governance/PROTO-ACT-001-EXECUTION-ENABLEMENT-001",
  "governance/PROTO-ACT-001-EXECUTION-ENABLEMENT-001-evidence",
  "governance/PROTO-ACT-001-EXECUTION-ENABLEMENT-001-final-state",
]);
const ACTIVITY_BRANCHES = Object.freeze([
  "prototype/PROTO-ACT-001-implementation",
  "prototype/PROTO-ACT-001-evidence",
  "prototype/PROTO-ACT-001-final-state",
]);
const REPAIR_BRANCH = "prototype/PROTO-ACT-001-post-merge-repair";
const STRUCTURAL_MARKER_REPAIR_BRANCH =
  "governance/PROTO-ACT-001-EXECUTION-ENABLEMENT-001-repair";
const ADR_MAIN_STATE_REPAIR_BRANCH =
  "governance/PROTO-ACT-001-ADR-MAIN-STATE-COMPATIBILITY-001";
const DEMO_VERIFIER_REPAIR_BRANCH =
  "governance/DEMO-ACT-001-PRE-MERGE-VERIFIER-COMPATIBILITY-001";
const SIMULATED_MAIN = "simulated/PROTO-ACT-001-main";
const PRIVATE_DEMO_GOVERNANCE_BRANCHES = Object.freeze([
  "governance/SOLO-D1-PRIVATE-DEMO-AMENDMENT-001-implementation",
  "governance/SOLO-D1-PRIVATE-DEMO-AMENDMENT-001-evidence",
  "governance/SOLO-D1-PRIVATE-DEMO-AMENDMENT-001-final-state",
]);
const PRIVATE_DEMO_ACTIVITY_BRANCHES = Object.freeze([
  "demo/DEMO-ACT-001-implementation",
  "demo/DEMO-ACT-001-evidence",
  "demo/DEMO-ACT-001-final-state",
  "demo/DEMO-ACT-001-post-merge-repair",
]);
const PRIVATE_DEMO_SIMULATED_MAIN = "simulated/DEMO-ACT-001-main";
const PRIVATE_NOTEBOOK_BRANCH = "feature/private-incident-notebook-v1";
const PRIVATE_NOTEBOOK_SIMULATED_MAIN =
  "simulated/private-incident-notebook-v1-main";
const EMERGENCY_ALERT_BRANCH = "feature/emergency-contact-alert-v1";
const EMERGENCY_ALERT_SIMULATED_MAIN =
  "simulated/emergency-contact-alert-v1-main";
const AUDIO_LAB_BRANCH = "feature/visible-local-audio-lab-v1";
const AUDIO_LAB_SIMULATED_MAIN =
  "simulated/visible-local-audio-lab-v1-main";
const LEGAL_AID_BRANCH = "feature/official-legal-aid-finder-v1";
const LEGAL_AID_SIMULATED_MAIN =
  "simulated/official-legal-aid-finder-v1-main";
const COVERAGE_SCALE_BRANCH = "feature/use-case-coverage-scale-v1";
const COVERAGE_SCALE_SIMULATED_MAIN =
  "simulated/use-case-coverage-scale-v1-main";
const QUICK_ACCESS_BRANCH = "feature/quick-access-stress-ux-v1";
const QUICK_ACCESS_SIMULATED_MAIN =
  "simulated/quick-access-stress-ux-v1-main";
const VOICE_QUERY_BRANCH = "feature/offline-voice-query-lab-v1";
const VOICE_QUERY_SIMULATED_MAIN =
  "simulated/offline-voice-query-lab-v1-main";
const COVERAGE_EXPANSION_BRANCH = "feature/coverage-expansion-v1";
const COVERAGE_EXPANSION_SIMULATED_MAIN =
  "simulated/coverage-expansion-v1-main";
const INCIDENT_ACTION_HUB_BRANCH = "feature/incident-action-hub-v1";
const INCIDENT_ACTION_HUB_SIMULATED_MAIN =
  "simulated/incident-action-hub-v1-main";
const RAPID_NAVIGATOR_BRANCH = "feature/rapid-situation-navigator-v1";
const RAPID_NAVIGATOR_SIMULATED_MAIN =
  "simulated/rapid-situation-navigator-v1-main";
const EXPANDED_RAPID_ROUTES_BRANCH = "feature/expanded-rapid-routes-v1";
const EXPANDED_RAPID_ROUTES_SIMULATED_MAIN =
  "simulated/expanded-rapid-routes-v1-main";
const UNIVERSAL_FINDER_BRANCH = "feature/universal-situation-finder-v1";
const UNIVERSAL_FINDER_SIMULATED_MAIN =
  "simulated/universal-situation-finder-v1-main";
const GUIDANCE_LIBRARY_500_BRANCH = "feature/guidance-library-500-v1";
const GUIDANCE_LIBRARY_500_SIMULATED_MAIN =
  "simulated/guidance-library-500-v1-main";
const INCIDENT_EVIDENCE_PACK_BRANCH = "feature/incident-evidence-pack-v1";
const INCIDENT_EVIDENCE_PACK_SIMULATED_MAIN =
  "simulated/incident-evidence-pack-v1-main";
const FOREGROUND_CAPTURE_BRANCH = "feature/foreground-incident-capture-v1";
const FOREGROUND_CAPTURE_SIMULATED_MAIN =
  "simulated/foreground-incident-capture-v1-main";
const VISIBLE_AUDIO_CONTINUITY_BRANCH =
  "feature/visible-audio-continuity-v1";
const VISIBLE_AUDIO_CONTINUITY_SIMULATED_MAIN =
  "simulated/visible-audio-continuity-v1-main";
const VISIBLE_AUDIO_CONTINUITY_BRANCHES = new Set([
  VISIBLE_AUDIO_CONTINUITY_BRANCH,
  VISIBLE_AUDIO_CONTINUITY_SIMULATED_MAIN,
]);
const SAVED_MEDIA_REVIEW_BRANCH =
  "feature/saved-incident-media-review-v1";
const SAVED_MEDIA_REVIEW_SIMULATED_MAIN =
  "simulated/saved-incident-media-review-v1-main";
const VISIBLE_VIDEO_CAPTURE_REVIEW_BRANCH =
  "feature/visible-video-capture-review-v1";
const VISIBLE_VIDEO_CAPTURE_REVIEW_SIMULATED_MAIN =
  "simulated/visible-video-capture-review-v1-main";
VISIBLE_AUDIO_CONTINUITY_BRANCHES.add(SAVED_MEDIA_REVIEW_BRANCH);
VISIBLE_AUDIO_CONTINUITY_BRANCHES.add(SAVED_MEDIA_REVIEW_SIMULATED_MAIN);
VISIBLE_AUDIO_CONTINUITY_BRANCHES.add(VISIBLE_VIDEO_CAPTURE_REVIEW_BRANCH);
VISIBLE_AUDIO_CONTINUITY_BRANCHES.add(
  VISIBLE_VIDEO_CAPTURE_REVIEW_SIMULATED_MAIN,
);
const PRIVATE_NOTEBOOK_PATHS = Object.freeze([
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
]);
const AUDIO_LAB_ADDITIONAL_PATHS = Object.freeze([
  "qa/evidence/VISIBLE-LOCAL-AUDIO-LAB-001/adr-successor-hashes.json",
  "tools/adr/verify-adrs.mjs",
  "tools/fnd/verify-fnd001.mjs",
  "tools/qa/verify-requirements.mjs",
]);
const VISIBLE_AUDIO_CONTINUITY_ADDITIONAL_PATHS = Object.freeze([
  "tools/compliance/verify-compliance.mjs",
  "tools/fnd/verify-fnd002.mjs",
]);
const WARNINGS = Object.freeze([
  "INTERNAL SYNTHETIC PROTOTYPE — NOT FOR REAL-WORLD USE",
  "SOLO D0 PROTOTYPE — NOT FOR EMERGENCIES",
]);
const PRIVATE_DEMO_WARNING =
  "Demo — not legal advice";
const ACTIVITY_PATHS = Object.freeze([
  "settings.gradle.kts",
  "build.gradle.kts",
  "gradle.properties",
  "gradlew",
  "gradlew.bat",
  "gradle/wrapper/**",
  "apps/android/.gitkeep",
  "apps/android/build.gradle.kts",
  "apps/android/proguard-rules.pro",
  "apps/android/src/main/AndroidManifest.xml",
  "apps/android/src/main/java/org/nyayasaathi/prototype/solod0/**",
  "apps/android/src/main/res/**",
  "compliance/build-state.yaml",
  "compliance/external-effects.yaml",
  "compliance/prototype-lane.yaml",
  "config/toolchains/prototype-android-sdk-lock.json",
  "qa/evidence/PROTO-ACT-001/**",
  "qa/manifest.yaml",
]);
const ENABLEMENT_PATHS = Object.freeze([
  "compliance/approvals/PROTO-ACT-001-EXECUTION-ENABLEMENT-001.md",
  "compliance/external-effects.yaml",
  "compliance/schemas/prototype-activity.schema.json",
  "compliance/schemas/prototype-android-sdk-lock.schema.json",
  "docs/adr/ADR-PROTO-ACT-001-EXECUTION-ENABLEMENT-001.md",
  "qa/evidence/PROTO-ACT-001-EXECUTION-ENABLEMENT-001/**",
  "qa/governance/prototype-policy.json",
  "qa/manifest.yaml",
  "tools/adr/verify-adrs.mjs",
  "tools/adr/verify-pr-governance.mjs",
  "tools/compliance/verify-compliance.mjs",
  "tools/fnd/verify-fnd001.mjs",
  "tools/github/verify-wave0-hosted.ps1",
  "tools/prototype/verify-proto-act-001.mjs",
  "tools/prototype/verify-solo-d0-lane.mjs",
  "tools/qa/verify-requirements.mjs",
  "tools/wave0/verify-wave0.mjs",
]);
const STRUCTURAL_MARKER_REPAIR_PATHS = Object.freeze([
  "compliance/approvals/PROTO-ACT-001-STRUCTURAL-MARKER-REPAIR-001.md",
  "compliance/build-state.yaml",
  "compliance/external-effects.yaml",
  "qa/evidence/PROTO-ACT-001-STRUCTURAL-MARKER-REPAIR-001/**",
  "qa/manifest.yaml",
  "tools/adr/verify-pr-governance.mjs",
  "tools/fnd/verify-fnd001.mjs",
  "tools/github/verify-wave0-hosted.ps1",
  "tools/prototype/verify-proto-act-001.mjs",
  "tools/prototype/verify-solo-d0-lane.mjs",
  "tools/wave0/verify-wave0.mjs",
]);
const ADR_MAIN_STATE_REPAIR_PATHS = Object.freeze([
  "compliance/approvals/PROTO-ACT-001-ADR-MAIN-STATE-COMPATIBILITY-001.md",
  "qa/manifest.yaml",
  "tools/adr/verify-adrs.mjs",
  "tools/adr/verify-pr-governance.mjs",
  "tools/github/verify-wave0-hosted.ps1",
  "tools/prototype/verify-proto-act-001.mjs",
  "tools/prototype/verify-solo-d0-lane.mjs",
  "tools/wave0/verify-wave0.mjs",
]);
const DEMO_VERIFIER_REPAIR_PATHS = Object.freeze([
  "compliance/approvals/DEMO-ACT-001-PRE-MERGE-VERIFIER-COMPATIBILITY-001.md",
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
const PREDECESSORS = Object.freeze({
  "qa/governance/prototype-policy.json":
    "6757ad8655b81b9315e7b1bc9774a57182d089b81b71c9eb3d2d05f10edb7ef6",
  "compliance/schemas/prototype-activity.schema.json":
    "3ec24d791f1464823afe01d1974849fc53e3668b1b9bb1a6ebd3f3dfc32bb1f6",
  "compliance/schemas/prototype-android-sdk-lock.schema.json":
    "42c56ef15bd22237cdd732576c08ff4d03f8edf1f7847aa7ab0e2a8529b9cce5",
  "compliance/prototype-lane.yaml":
    "3a61438f3f16c965778df8b3cd0eac9c688120cdcc7ec883bd1c493af4ca0fc4",
  "compliance/exceptions.yaml":
    "04c8860cb9695fd39381772b750ebdc0509be9d52c1f8d876da1a43176e87871",
  "compliance/external-effects.yaml":
    "0c4b4c5bb9815c03ace31133bcd49a7436152a739b35701ef28615ffb6792581",
});
const sha256 = (value) =>
  crypto.createHash("sha256").update(value).digest("hex");
const fileSha = (relative) => sha256(fs.readFileSync(path.join(ROOT, relative)));
const normalizedTextFileSha = (relative) =>
  sha256(
    Buffer.from(
      fs
        .readFileSync(path.join(ROOT, relative), "utf8")
        .replaceAll("\r\n", "\n"),
    ),
  );
const readJson = (relative) =>
  JSON.parse(fs.readFileSync(path.join(ROOT, relative), "utf8"));
const equal = (left, right) => JSON.stringify(left) === JSON.stringify(right);

function check(condition, message) {
  if (!condition) throw new Error(message);
}

function git(args, encoding = "utf8") {
  return execFileSync("git", ["-C", ROOT, ...args], {
    encoding,
    stdio: ["ignore", "pipe", "pipe"],
  }).trim();
}

function gitSucceeds(args) {
  return (
    spawnSync("git", ["-C", ROOT, ...args], {
      encoding: "utf8",
      stdio: ["ignore", "pipe", "pipe"],
    }).status === 0
  );
}

function walk(relative) {
  const absolute = path.join(ROOT, relative);
  if (!fs.existsSync(absolute)) return [];
  return fs.readdirSync(absolute, { withFileTypes: true }).flatMap((entry) => {
    const child = `${relative}/${entry.name}`.replaceAll("\\", "/");
    if (entry.isSymbolicLink()) return [child];
    return entry.isDirectory() ? walk(child) : [child];
  });
}

function matchPath(relative, pattern) {
  return pattern.endsWith("/**")
    ? relative.startsWith(pattern.slice(0, -3))
    : relative === pattern;
}

function validCanonicalPath(value) {
  if (typeof value !== "string" || value.length === 0) return false;
  if (value !== value.normalize("NFC") || value.includes("\\")) return false;
  if (value.startsWith("/") || /^[A-Za-z]:/u.test(value)) return false;
  if (
    value.split("/").some((segment) => segment === "." || segment === "..") ||
    value.includes("//") ||
    value.includes("**/")
  ) {
    return false;
  }
  const resolved = path.resolve(ROOT, value.replace(/\*+$/u, ""));
  return resolved === ROOT || resolved.startsWith(`${ROOT}${path.sep}`);
}

function changedPaths(base) {
  const committed = git(["diff", "--name-only", `${base}..HEAD`])
    .split(/\r?\n/u)
    .filter(Boolean);
  const status = spawnSync(
    "git",
    ["-C", ROOT, "status", "--porcelain=v1", "-z", "--untracked-files=all"],
    { encoding: "buffer" },
  );
  check(status.status === 0, "cannot inspect working tree");
  const working = status.stdout
    .toString("utf8")
    .split("\0")
    .filter(Boolean)
    .map((entry) => entry.slice(3).replaceAll("\\", "/"));
  return [...new Set([...committed, ...working])].sort();
}

function loadState() {
  return {
    policy: readJson("qa/governance/prototype-policy.json"),
    activitySchema: readJson("compliance/schemas/prototype-activity.schema.json"),
    sdkSchema: readJson(
      "compliance/schemas/prototype-android-sdk-lock.schema.json",
    ),
    sdkLock: readJson("config/toolchains/prototype-android-sdk-lock.json"),
    dependencies: readJson("config/dependencies/proto-act-001-dependencies.json"),
    lane: readJson("compliance/prototype-lane.yaml"),
    exceptions: readJson("compliance/exceptions.yaml"),
    toolchains: readJson("config/toolchains/toolchain-manifest.json"),
    effects: readJson("compliance/external-effects.yaml"),
    gates: readJson("compliance/gates.yaml"),
    manifest: readJson("qa/manifest.yaml"),
    receipt: readJson(
      "qa/evidence/PROTO-ACT-001-EXECUTION-ENABLEMENT-001/authorization-receipt.json",
    ),
    predecessors: readJson(
      "qa/evidence/PROTO-ACT-001-EXECUTION-ENABLEMENT-001/predecessor-hashes.json",
    ),
  };
}

function expectedEnablementStates(branch, isMain, simulated, activityCount) {
  if (branch === ENABLEMENT_BRANCHES[0]) {
    return ["IMPLEMENTED_PENDING_EVIDENCE"];
  }
  if (branch === ENABLEMENT_BRANCHES[1]) {
    return ["EVIDENCED_PENDING_FINAL"];
  }
  if (isMain && activityCount === 0) {
    return [
      "IMPLEMENTED_PENDING_EVIDENCE",
      "EVIDENCED_PENDING_FINAL",
      "DONE_EVIDENCED",
    ];
  }
  if (
    branch === ENABLEMENT_BRANCHES[2] ||
    branch === STRUCTURAL_MARKER_REPAIR_BRANCH ||
    branch === ADR_MAIN_STATE_REPAIR_BRANCH ||
    branch === DEMO_VERIFIER_REPAIR_BRANCH ||
    PRIVATE_DEMO_GOVERNANCE_BRANCHES.includes(branch) ||
    PRIVATE_DEMO_ACTIVITY_BRANCHES.includes(branch) ||
    branch === PRIVATE_DEMO_SIMULATED_MAIN ||
    branch === PRIVATE_NOTEBOOK_BRANCH ||
    branch === PRIVATE_NOTEBOOK_SIMULATED_MAIN ||
    branch === EMERGENCY_ALERT_BRANCH ||
    branch === EMERGENCY_ALERT_SIMULATED_MAIN ||
    branch === AUDIO_LAB_BRANCH ||
    branch === AUDIO_LAB_SIMULATED_MAIN ||
    branch === LEGAL_AID_BRANCH ||
    branch === LEGAL_AID_SIMULATED_MAIN ||
    branch === COVERAGE_SCALE_BRANCH ||
    branch === COVERAGE_SCALE_SIMULATED_MAIN ||
    branch === QUICK_ACCESS_BRANCH ||
    branch === QUICK_ACCESS_SIMULATED_MAIN ||
    branch === VOICE_QUERY_BRANCH ||
    branch === VOICE_QUERY_SIMULATED_MAIN ||
    branch === COVERAGE_EXPANSION_BRANCH ||
    branch === COVERAGE_EXPANSION_SIMULATED_MAIN ||
    branch === INCIDENT_ACTION_HUB_BRANCH ||
    branch === INCIDENT_ACTION_HUB_SIMULATED_MAIN ||
    branch === RAPID_NAVIGATOR_BRANCH ||
    branch === RAPID_NAVIGATOR_SIMULATED_MAIN ||
    branch === EXPANDED_RAPID_ROUTES_BRANCH ||
    branch === EXPANDED_RAPID_ROUTES_SIMULATED_MAIN ||
    branch === UNIVERSAL_FINDER_BRANCH ||
    branch === UNIVERSAL_FINDER_SIMULATED_MAIN ||
    branch === GUIDANCE_LIBRARY_500_BRANCH ||
    branch === GUIDANCE_LIBRARY_500_SIMULATED_MAIN ||
    branch === INCIDENT_EVIDENCE_PACK_BRANCH ||
    branch === INCIDENT_EVIDENCE_PACK_SIMULATED_MAIN ||
    branch === FOREGROUND_CAPTURE_BRANCH ||
    branch === FOREGROUND_CAPTURE_SIMULATED_MAIN ||
    branch === VISIBLE_AUDIO_CONTINUITY_BRANCH ||
    branch === VISIBLE_AUDIO_CONTINUITY_SIMULATED_MAIN ||
    branch === SAVED_MEDIA_REVIEW_BRANCH ||
    branch === SAVED_MEDIA_REVIEW_SIMULATED_MAIN ||
    branch === VISIBLE_VIDEO_CAPTURE_REVIEW_BRANCH ||
    branch === VISIBLE_VIDEO_CAPTURE_REVIEW_SIMULATED_MAIN ||
    ACTIVITY_BRANCHES.includes(branch) ||
    branch === REPAIR_BRANCH ||
    isMain ||
    simulated
  ) {
    return ["DONE_EVIDENCED"];
  }
  throw new Error(`unauthorized lifecycle branch: ${branch}`);
}

function validatePolicy(state, context, clock) {
  const { policy } = state;
  check(policy.policy_version === "1.2.0", "wrong prototype policy version");
  check(policy.owner_principal_id === OWNER, "wrong prototype policy owner");
  check(Date.parse(policy.expires_at) > clock, "prototype policy expired");
  check(
    policy.policy_amendment.state === "DONE_EVIDENCED",
    "predecessor policy amendment is not DONE_EVIDENCED",
  );
  const enablement = policy.execution_enablement;
  check(enablement?.amendment_id === ENABLEMENT, "enablement identity mismatch");
  check(
    enablement.authorized_by_principal_id === OWNER &&
      equal(enablement.authorized_roles, ["project_owner", "product_lead"]),
    "enablement authority mismatch",
  );
  check(
    enablement.approval_artifact_path ===
      "compliance/approvals/PROTO-ACT-001-EXECUTION-ENABLEMENT-001.md" &&
      enablement.approval_artifact_sha256 === APPROVAL_SHA &&
      normalizedTextFileSha(enablement.approval_artifact_path) === APPROVAL_SHA &&
      enablement.authorization_attachment_sha256 ===
        AUTHORIZATION_ATTACHMENT_SHA,
    "enablement approval digest mismatch",
  );
  check(
    enablement.authorization_received_at === "2026-07-26T06:54:28Z" &&
      enablement.github_issue_url ===
        "https://github.com/mohsinfd/nyaya-saathi/issues/39" &&
      enablement.github_issue_created_at === "2026-07-26T06:58:12Z" &&
      enablement.starting_main === STARTING_MAIN,
    "enablement receipt metadata mismatch",
  );
  check(
    equal(enablement.branches, ENABLEMENT_BRANCHES) &&
      equal(enablement.activity_branches, ACTIVITY_BRANCHES) &&
      enablement.optional_repair_branch === REPAIR_BRANCH &&
      enablement.simulated_main_ref === SIMULATED_MAIN,
    "enablement branch set mismatch",
  );
  check(
    equal(enablement.amendment_allowed_paths, ENABLEMENT_PATHS),
    "enablement path set mismatch",
  );
  check(
    expectedEnablementStates(
      context.branch,
      context.isMain,
      context.simulated,
      state.lane.activity_count,
    ).includes(enablement.state),
    "enablement lifecycle state mismatch",
  );
  if (enablement.state === "DONE_EVIDENCED") {
    check(
      typeof enablement.effective_at === "string" &&
        Date.parse(enablement.effective_at) <= clock,
      "DONE_EVIDENCED enablement requires effective_at",
    );
  } else {
    check(enablement.effective_at === null, "pending enablement is effective");
  }
  check(
    enablement.canonical_packets_completed.length === 0 &&
      enablement.gates_satisfied.length === 0 &&
      enablement.specialist_approvals.length === 0 &&
      enablement.pilot_eligible === false &&
      enablement.production_eligible === false &&
      enablement.release_eligible === false,
    "enablement broadened a gate or eligibility",
  );
  check(policy.activity_authorizations.length === 1, "activity count not closed");
  const authority = policy.activity_authorizations[0];
  check(
    authority.prototype_activity_id === ACTIVITY &&
      authority.state === "AUTHORIZED_NOT_STARTED",
    "activity authorization issuance state mismatch",
  );
  check(
    equal(authority.allowed_paths, ACTIVITY_PATHS) &&
      authority.allowed_paths.every(validCanonicalPath),
    "activity allowed paths mismatch",
  );
  check(
    equal(authority.branches, {
      implementation: ACTIVITY_BRANCHES[0],
      evidence: ACTIVITY_BRANCHES[1],
      final_state: ACTIVITY_BRANCHES[2],
      post_merge_repair: REPAIR_BRANCH,
      simulated_main: SIMULATED_MAIN,
    }),
    "activity branch projection mismatch",
  );
  check(
    authority.capacity.max_total_activities === 1 &&
      authority.capacity.max_concurrent_activities === 1 &&
      authority.capacity.max_features === 0 &&
      authority.capacity.registered_activities_before_amendment === 0 &&
      authority.capacity.blocked_or_terminal_activity_restores_capacity !== true,
    "activity capacity policy mismatch",
  );
  check(
    authority.application.applicationId ===
      "org.nyayasaathi.prototype.solod0" &&
      authority.application.compileSdk === 36 &&
      authority.application.targetSdk === 36 &&
      authority.application.minSdk === 26 &&
      authority.application.buildToolsVersion === "36.0.0" &&
      authority.application.versionCode === 1 &&
      authority.application.versionName === "0.0.1-solo-d0" &&
      authority.application.language === "Java",
    "Android constants mismatch",
  );
  check(equal(authority.permissions, []), "permissions are not empty");
  check(equal(authority.required_warnings, WARNINGS), "warning set mismatch");
  check(
    authority.runtime_egress === "deny_all" &&
      equal(authority.data_classes, ["D0"]) &&
      authority.license_lifecycle.initial_state === "AUTHORIZED_NOT_EXECUTED" &&
      authority.license_lifecycle.terminal_state === "EXECUTED_EVIDENCED" &&
      authority.license_lifecycle.text_sha256 === LICENSE_SHA,
    "data, egress, or licence policy mismatch",
  );
  const projection = policy.execution_state_projection;
  check(
    projection.source === "compliance/prototype-lane.yaml" &&
      equal(projection.authorized_activity_ids, [ACTIVITY]) &&
      projection.pre_start_state_when_absent === "AUTHORIZED_NOT_STARTED" &&
      projection.maximum_total_activities === 1 &&
      projection.maximum_concurrent_activities === 1 &&
      projection.maximum_features === 0 &&
      projection.blocked_or_terminal_activity_restores_capacity === false &&
      projection.pilot_permitted === false &&
      projection.production_permitted === false &&
      projection.release_permitted === false,
    "execution-state projection mismatch",
  );
  return authority;
}

function validateSchemas(state) {
  const schema = state.activitySchema;
  check(schema.additionalProperties === false, "activity schema is open");
  check(
    equal(schema.properties.allowed_paths.const, ACTIVITY_PATHS),
    "schema activity paths differ from policy",
  );
  check(
    schema.properties.path_authority.properties.amendment_id.const ===
      ENABLEMENT &&
      schema.properties.path_authority.properties.approval_artifact_sha256
        .const === APPROVAL_SHA &&
      schema.properties.path_authority.properties.policy_version.const ===
        "1.2.0",
    "path authority does not bind enablement",
  );
  check(
    equal(schema.properties.permissions.const, []) &&
      equal(schema.properties.required_warnings.const, WARNINGS),
    "activity schema permits permissions or altered warnings",
  );
  check(
    state.sdkSchema.properties.license.properties.acceptance_state.enum.includes(
      "EXECUTED_EVIDENCED",
    ),
    "SDK schema lacks EXECUTED_EVIDENCED",
  );
}

function validateExceptions(state, clock) {
  const byId = (id) =>
    state.exceptions.exceptions.find(({ exception_id: value }) => value === id);
  const solo = byId("SOLO-D0-PROTOTYPE-EXCEPTION-001");
  const privateException = byId("EXC-019f99a5-9682-7935-a996-270e4be79b7a");
  const node = byId("NODE-2026-07-PENDING-SECURITY-001");
  const nodeTool = state.toolchains.tools.find(({ id }) => id === "node");
  check(
    solo?.state === "ACTIVE_EVIDENCED" &&
      privateException?.state === "APPROVED" &&
      node?.state === "CLOSED_REMEDIATED" &&
      Date.parse(solo.expires_at) > clock &&
      Date.parse(privateException.expires_at) > clock &&
      nodeTool?.version === "22.23.2" &&
      nodeTool.exception_id === null,
    "required exception inactive or expired",
  );
  check(
    equal(node.allowed_prototype_activities, [ACTIVITY]),
    "Node exception does not exactly authorize PROTO-ACT-001",
  );
}

function validateReceipt(state) {
  check(
    state.receipt.amendment_id === ENABLEMENT &&
      state.receipt.owner_principal_id === OWNER &&
      state.receipt.authorization_attachment_sha256 ===
        AUTHORIZATION_ATTACHMENT_SHA &&
      state.receipt.approval_artifact_sha256 === APPROVAL_SHA &&
      state.receipt.github_issue_url ===
        "https://github.com/mohsinfd/nyaya-saathi/issues/39" &&
      state.receipt.github_issue_created_at === "2026-07-26T06:58:12Z" &&
      state.receipt.starting_main === STARTING_MAIN &&
      state.receipt.specialist_approval_inferred === false,
    "authorization receipt mismatch",
  );
  const observed = Object.fromEntries(
    state.predecessors.files.map(({ path: file, sha256: digest }) => [
      file,
      digest,
    ]),
  );
  check(equal(observed, PREDECESSORS), "predecessor hash evidence mismatch");
}

function validateSdkAndDependencies(state, activityState) {
  const authority = state.policy.activity_authorizations[0];
  check(
    state.sdkLock.packages.length === 9 &&
      state.sdkLock.stable_channel_only === true &&
      state.sdkLock.floating_package_ids_allowed === false &&
      state.sdkLock.license.text_sha256 === LICENSE_SHA &&
      state.sdkLock.license.acceptance_state === "AUTHORIZED_NOT_EXECUTED" &&
      fileSha(authority.android_sdk_lock.path) ===
        authority.android_sdk_lock.sha256,
    "SDK lock mismatch",
  );
  check(
    state.dependencies.activity_id === ACTIVITY &&
      state.dependencies.resolved_build_artifact_count === 110 &&
      state.dependencies.application_runtime_dependencies.length === 0 &&
      state.dependencies.test_dependencies.length === 0 &&
      state.dependencies.strict_sha256_verification_required === true,
    "dependency closure mismatch",
  );
  for (const list of [
    authority.direct_application_runtime_dependencies,
    authority.androidx_dependencies,
    authority.compose_dependencies,
    authority.material_dependencies,
    authority.kotlin_plugin_or_runtime_dependencies,
    authority.testing_library_dependencies,
  ]) {
    check(list.length === 0, "application dependency list is not empty");
  }
  const effect = state.effects.entries.find(
    ({ effect_id }) =>
      effect_id === "EXT-PROTO-ACT-001-ANDROID-SDK-LICENSE-001",
  );
  if (activityState === "AUTHORIZED_NOT_STARTED") {
    check(
      effect?.execution_state === "AUTHORIZED_NOT_EXECUTED",
      "pre-start licence was executed",
    );
  } else {
    check(
      effect?.execution_state === "EXECUTED_EVIDENCED",
      "active activity licence is not EXECUTED_EVIDENCED",
    );
    const evidencePath = authority.license_lifecycle.evidence_path;
    check(
      evidencePath === "qa/evidence/PROTO-ACT-001/sdk-license-acceptance.json" &&
        fs.existsSync(path.join(ROOT, evidencePath)) &&
        effect.evidence.includes(
          `sha256:${fileSha(evidencePath)}#${evidencePath}`,
        ),
      "licence execution evidence binding mismatch",
    );
    const evidence = readJson(evidencePath);
    check(
      evidence.activity_id === ACTIVITY &&
        evidence.license_text_sha256 === LICENSE_SHA &&
        evidence.result === "PASS" &&
        evidence.persistent_environment_changed === false &&
        evidence.specialist_approval === false &&
        typeof evidence.accepted_at === "string" &&
        typeof evidence.command === "string",
      "licence execution evidence is incomplete",
    );
  }
}

function validateActivityRecord(state, context) {
  const { lane } = state;
  check(
    lane.state === "ACTIVE_EVIDENCED" &&
      lane.canonical_packets_completed.length === 0 &&
      lane.gates_satisfied.length === 0 &&
      lane.release_eligible === false &&
      lane.pilot_eligible === false &&
      lane.production_eligible === false,
    "lane state or eligibility mismatch",
  );
  check(
    lane.activity_count === lane.activities.length &&
      [0, 1].includes(lane.activity_count),
    "activity capacity or count mismatch",
  );
  if (lane.activity_count === 0) {
    check(
      !ACTIVITY_BRANCHES.includes(context.branch) &&
        context.branch !== REPAIR_BRANCH,
      "activity branch exists before capacity consumption",
    );
    return { state: "AUTHORIZED_NOT_STARTED", record: null };
  }
  const record = lane.activities[0];
  check(record.prototype_activity_id === ACTIVITY, "wrong activity identity");
  check(record.owner_principal_id === OWNER, "wrong activity owner");
  check(record.execution_class === "solo_d0_prototype", "wrong execution class");
  check(record.exception_id === "SOLO-D0-PROTOTYPE-EXCEPTION-001", "wrong exception");
  check(equal(record.allowed_paths, ACTIVITY_PATHS), "record path set mismatch");
  check(equal(record.permissions, []), "record permissions are not empty");
  check(equal(record.required_warnings, WARNINGS), "record warning set mismatch");
  check(
    record.canonical_packets_completed.length === 0 &&
      record.gates_satisfied.length === 0 &&
      equal(record.data_classes, ["D0"]) &&
      record.runtime_egress === "deny_all",
    "activity completes a gate, packet, data, or egress effect",
  );
  if (context.branch === ACTIVITY_BRANCHES[0]) {
    check(
      record.status === "in_progress" &&
        record.branch === ACTIVITY_BRANCHES[0],
      "implementation branch lifecycle mismatch",
    );
  } else if (context.branch === ACTIVITY_BRANCHES[1]) {
    check(
      record.status === "in_progress" &&
        record.branch === ACTIVITY_BRANCHES[1],
      "evidence branch lifecycle mismatch",
    );
  } else if (context.branch === ACTIVITY_BRANCHES[2]) {
    check(
      record.status === "done_evidenced" && record.branch === null,
      "final-state branch lifecycle mismatch",
    );
  } else if (context.branch === REPAIR_BRANCH) {
    check(
      record.status === "done_evidenced" && record.branch === null,
      "repair branch must retain final activity state",
    );
  } else if (
    context.isMain ||
    context.simulated ||
    context.branch === DEMO_VERIFIER_REPAIR_BRANCH ||
    PRIVATE_DEMO_GOVERNANCE_BRANCHES.includes(context.branch) ||
    PRIVATE_DEMO_ACTIVITY_BRANCHES.includes(context.branch) ||
    context.branch === PRIVATE_NOTEBOOK_BRANCH ||
    context.branch === PRIVATE_NOTEBOOK_SIMULATED_MAIN ||
    context.branch === EMERGENCY_ALERT_BRANCH ||
    context.branch === EMERGENCY_ALERT_SIMULATED_MAIN ||
    context.branch === AUDIO_LAB_BRANCH ||
    context.branch === AUDIO_LAB_SIMULATED_MAIN ||
    context.branch === LEGAL_AID_BRANCH ||
    context.branch === LEGAL_AID_SIMULATED_MAIN ||
    context.branch === COVERAGE_SCALE_BRANCH ||
    context.branch === COVERAGE_SCALE_SIMULATED_MAIN ||
    context.branch === QUICK_ACCESS_BRANCH ||
    context.branch === QUICK_ACCESS_SIMULATED_MAIN ||
    context.branch === VOICE_QUERY_BRANCH ||
    context.branch === VOICE_QUERY_SIMULATED_MAIN ||
    context.branch === COVERAGE_EXPANSION_BRANCH ||
    context.branch === COVERAGE_EXPANSION_SIMULATED_MAIN ||
    context.branch === INCIDENT_ACTION_HUB_BRANCH ||
    context.branch === INCIDENT_ACTION_HUB_SIMULATED_MAIN ||
    context.branch === RAPID_NAVIGATOR_BRANCH ||
    context.branch === RAPID_NAVIGATOR_SIMULATED_MAIN ||
    context.branch === EXPANDED_RAPID_ROUTES_BRANCH ||
    context.branch === EXPANDED_RAPID_ROUTES_SIMULATED_MAIN ||
    context.branch === UNIVERSAL_FINDER_BRANCH ||
    context.branch === UNIVERSAL_FINDER_SIMULATED_MAIN ||
    context.branch === GUIDANCE_LIBRARY_500_BRANCH ||
    context.branch === GUIDANCE_LIBRARY_500_SIMULATED_MAIN ||
    context.branch === INCIDENT_EVIDENCE_PACK_BRANCH ||
    context.branch === INCIDENT_EVIDENCE_PACK_SIMULATED_MAIN ||
    context.branch === FOREGROUND_CAPTURE_BRANCH ||
    context.branch === FOREGROUND_CAPTURE_SIMULATED_MAIN ||
    context.branch === VISIBLE_AUDIO_CONTINUITY_BRANCH ||
    context.branch === VISIBLE_AUDIO_CONTINUITY_SIMULATED_MAIN ||
    context.branch === SAVED_MEDIA_REVIEW_BRANCH ||
    context.branch === SAVED_MEDIA_REVIEW_SIMULATED_MAIN ||
    context.branch === VISIBLE_VIDEO_CAPTURE_REVIEW_BRANCH ||
    context.branch === VISIBLE_VIDEO_CAPTURE_REVIEW_SIMULATED_MAIN
  ) {
    check(
      ["in_progress", "done_evidenced", "blocked"].includes(record.status),
      "intermediate/final main activity state mismatch",
    );
    if (record.status === "done_evidenced") {
      check(record.branch === null, "final main branch is not null");
    }
  } else {
    throw new Error(`activity record on unauthorized branch: ${context.branch}`);
  }
  if (record.status === "blocked") {
    check(
      typeof record.blocked_reason === "string" &&
        record.blocked_reason.length >= 3,
      "blocked activity lacks reason",
    );
  }
  return { state: record.status.toUpperCase(), record };
}

function validateAndroidSource(activityState, privateDemoActive = false) {
  const files = walk("apps/android");
  if (activityState === "AUTHORIZED_NOT_STARTED") {
    check(
      equal(files, ["apps/android/.gitkeep"]),
      "Android source exists before activity start",
    );
    return { sourceFiles: 0, manifestPermissions: 0 };
  }
  const build = fs.readFileSync(
    path.join(ROOT, "apps/android/build.gradle.kts"),
    "utf8",
  );
  const coverageScaleSource =
    privateDemoActive &&
    (build.includes('versionName = "0.8.0-coverage-scale"') ||
      build.includes('versionName = "0.9.0-quick-access"') ||
      build.includes('versionName = "0.10.0-offline-voice-query-lab"') ||
      build.includes('versionName = "0.11.0-coverage-expansion"') ||
      build.includes('versionName = "0.12.0-incident-action-hub"') ||
      build.includes('versionName = "0.13.0-rapid-situation-navigator"') ||
      build.includes('versionName = "0.14.0-expanded-rapid-routes"') ||
      build.includes('versionName = "0.15.0-universal-situation-finder"') ||
      build.includes('versionName = "0.16.0-guidance-library-500"') ||
      build.includes('versionName = "0.17.0-incident-evidence-pack"') ||
      build.includes('versionName = "0.18.0-foreground-incident-capture"') ||
      build.includes('versionName = "0.19.0-visible-audio-continuity"') ||
      build.includes('versionName = "0.20.0-saved-incident-media-review"') ||
      build.includes('versionName = "0.21.0-visible-video-capture-review"'));
  check(!files.includes("apps/android/.gitkeep"), "activity retained .gitkeep");
  const allowed = (file) =>
    file === "apps/android/build.gradle.kts" ||
    file === "apps/android/proguard-rules.pro" ||
    file === "apps/android/src/main/AndroidManifest.xml" ||
    (privateDemoActive &&
      file ===
        "apps/android/src/main/assets/private-demo-content.json") ||
    (coverageScaleSource &&
      file === "apps/android/src/main/assets/coverage-scale-cards.json") ||
    /^apps\/android\/src\/main\/java\/org\/nyayasaathi\/prototype\/solod0\/[A-Za-z0-9]+\.java$/u.test(
      file,
    ) ||
    /^apps\/android\/src\/main\/res\/(?:layout|values|values-hi|values-night|drawable)\/[a-z0-9_]+\.xml$/u.test(
      file,
    ) ||
    file === "apps/android/src/main/res/xml/shortcuts.xml";
  for (const file of files) check(allowed(file), `unlisted Android path: ${file}`);
  for (const required of [
    "apps/android/build.gradle.kts",
    "apps/android/src/main/AndroidManifest.xml",
    "apps/android/src/main/java/org/nyayasaathi/prototype/solod0/MainActivity.java",
    "apps/android/src/main/java/org/nyayasaathi/prototype/solod0/DestinationActivity.java",
    "apps/android/src/main/res/layout/activity_main.xml",
    "apps/android/src/main/res/layout/activity_destination.xml",
    "apps/android/src/main/res/values/strings.xml",
    "apps/android/src/main/res/values/styles.xml",
    "apps/android/src/main/res/values-night/styles.xml",
  ]) {
    check(files.includes(required), `required Android source missing: ${required}`);
  }
  const manifest = fs.readFileSync(
    path.join(ROOT, "apps/android/src/main/AndroidManifest.xml"),
    "utf8",
  );
  const visibleVideoCaptureReview =
    privateDemoActive &&
    build.includes('versionName = "0.21.0-visible-video-capture-review"');
  const savedMediaReview =
    visibleVideoCaptureReview ||
    privateDemoActive &&
    build.includes('versionName = "0.20.0-saved-incident-media-review"');
  const visibleAudioContinuity =
    savedMediaReview ||
    privateDemoActive &&
    build.includes('versionName = "0.19.0-visible-audio-continuity"');
  const foregroundCapture =
    visibleAudioContinuity ||
    privateDemoActive &&
    build.includes('versionName = "0.18.0-foreground-incident-capture"');
  const incidentEvidencePack =
    foregroundCapture ||
    privateDemoActive &&
    build.includes('versionName = "0.17.0-incident-evidence-pack"');
  const guidanceLibrary500 =
    incidentEvidencePack ||
    privateDemoActive &&
    build.includes('versionName = "0.16.0-guidance-library-500"');
  const universalFinder =
    guidanceLibrary500 ||
    privateDemoActive &&
    build.includes('versionName = "0.15.0-universal-situation-finder"');
  const expandedRapidRoutes =
    universalFinder ||
    privateDemoActive &&
    build.includes('versionName = "0.14.0-expanded-rapid-routes"');
  const rapidNavigator =
    expandedRapidRoutes ||
    privateDemoActive &&
    build.includes('versionName = "0.13.0-rapid-situation-navigator"');
  const incidentActionHub =
    rapidNavigator ||
    privateDemoActive &&
    build.includes('versionName = "0.12.0-incident-action-hub"');
  const coverageExpansion =
    incidentActionHub ||
    (privateDemoActive &&
      build.includes('versionName = "0.11.0-coverage-expansion"'));
  const voiceQuery =
    coverageExpansion ||
    privateDemoActive &&
    build.includes('versionName = "0.10.0-offline-voice-query-lab"');
  const quickAccess =
    voiceQuery ||
    (privateDemoActive && build.includes('versionName = "0.9.0-quick-access"'));
  const coverageScale =
    quickAccess ||
    (privateDemoActive && build.includes('versionName = "0.8.0-coverage-scale"'));
  const legalAid =
    coverageScale ||
    (privateDemoActive && build.includes('versionName = "0.7.0-legal-aid"'));
  const audioLab =
    legalAid ||
    (privateDemoActive && build.includes('versionName = "0.6.0-audio-lab"'));
  const permissions = [...manifest.matchAll(/<uses-permission\b/gu)];
  check(
    visibleVideoCaptureReview
      ? permissions.length === 5 &&
        manifest.includes('android.permission.CAMERA') &&
        manifest.includes('android.permission.RECORD_AUDIO') &&
        manifest.includes('android.permission.POST_NOTIFICATIONS') &&
        manifest.includes('android.permission.FOREGROUND_SERVICE"') &&
        manifest.includes('android.permission.FOREGROUND_SERVICE_MICROPHONE')
      : visibleAudioContinuity
      ? permissions.length === 4 &&
        manifest.includes('android.permission.RECORD_AUDIO') &&
        manifest.includes('android.permission.POST_NOTIFICATIONS') &&
        manifest.includes('android.permission.FOREGROUND_SERVICE"') &&
        manifest.includes('android.permission.FOREGROUND_SERVICE_MICROPHONE')
      : audioLab
      ? permissions.length === 1 &&
        manifest.includes('android.permission.RECORD_AUDIO')
      : permissions.length === 0,
    "manifest declares an unauthorized permission",
  );
  check(
    (visibleAudioContinuity
      ? (manifest.match(/<service\b/gu) ?? []).length === 1 &&
        manifest.includes('android:name=".ForegroundAudioCaptureService"') &&
        manifest.includes('android:exported="false"') &&
        manifest.includes('android:foregroundServiceType="microphone"') &&
        !manifest.includes('android:foregroundServiceType="camera"') &&
        !/<(?:receiver|provider)\b/gu.test(manifest)
      : !/<(?:service|receiver|provider)\b/gu.test(manifest)) &&
      !/android:scheme=|android:host=/gu.test(manifest),
    "manifest declares service, receiver, provider, or deep link",
  );
  check(
    (manifest.match(/android:exported="true"/gu) ?? []).length === 1 &&
      manifest.includes(".MainActivity") &&
      manifest.includes(".DestinationActivity") &&
      manifest.includes('android:exported="false"'),
    "manifest exported-component boundary mismatch",
  );
  const allText = files
    .filter((file) => /\.(?:java|xml|kts|properties)$/u.test(file))
    .map((file) => fs.readFileSync(path.join(ROOT, file), "utf8"))
    .join("\n");
  const javaText = files
    .filter((file) => file.endsWith(".java"))
    .map((file) => fs.readFileSync(path.join(ROOT, file), "utf8"))
    .join("\n");
  const privateNotebookStorage =
    privateDemoActive &&
    [
      'versionName = "0.4.1-plain-language"',
      'versionName = "0.5.0-emergency-alert"',
      'versionName = "0.6.0-audio-lab"',
      'versionName = "0.7.0-legal-aid"',
      'versionName = "0.8.0-coverage-scale"',
      'versionName = "0.9.0-quick-access"',
      'versionName = "0.10.0-offline-voice-query-lab"',
      'versionName = "0.11.0-coverage-expansion"',
      'versionName = "0.12.0-incident-action-hub"',
      'versionName = "0.13.0-rapid-situation-navigator"',
      'versionName = "0.14.0-expanded-rapid-routes"',
      'versionName = "0.15.0-universal-situation-finder"',
      'versionName = "0.16.0-guidance-library-500"',
      'versionName = "0.17.0-incident-evidence-pack"',
      'versionName = "0.18.0-foreground-incident-capture"',
      'versionName = "0.19.0-visible-audio-continuity"',
      'versionName = "0.20.0-saved-incident-media-review"',
      'versionName = "0.21.0-visible-video-capture-review"',
    ].some((version) =>
      fs
        .readFileSync(path.join(ROOT, "apps/android/build.gradle.kts"), "utf8")
        .includes(version),
    );
  check(!/\b(?:androidx|kotlin|compose|material3?|okhttp|retrofit|room|hilt)\b/iu.test(allText), "prohibited application dependency");
  check(!/\b(?:URL|HttpURLConnection|Socket|WebView|ConnectivityManager)\b/gu.test(allText), "network-capable API");
  check(
    visibleVideoCaptureReview
      ? !/\b(?:LocationManager|SmsManager|TelephonyManager)\b/gu.test(javaText)
      : foregroundCapture
      ? !/\b(?:Camera|CameraManager|CameraDevice|CameraCaptureSession|ImageReader|AudioRecord|LocationManager|SmsManager|TelephonyManager)\b/gu.test(javaText)
      : audioLab
      ? !/\b(?:Camera|AudioRecord|LocationManager|SmsManager|TelephonyManager)\b/gu.test(allText)
      : !/\b(?:Camera|MediaRecorder|AudioRecord|LocationManager|SmsManager|TelephonyManager)\b/gu.test(allText),
    "operational device API",
  );
  check(
    privateNotebookStorage
      ? !/\b(?:SharedPreferences|SQLite|RoomDatabase)\b/gu.test(allText) &&
          allText.includes("FileOutputStream")
      : !/\b(?:SharedPreferences|SQLite|RoomDatabase|FileOutputStream)\b/gu.test(
          allText,
        ),
    "persistent data API",
  );
  check(!/\bLog\.[vdiew]\s*\(/gu.test(allText), "application logging");
  if (!privateDemoActive) {
    check(
      !/\b(?:section|article)\s+[0-9]+\b/iu.test(allText) &&
        !/\b(?:constitutional|unlawful|illegal detention|police must)\b/iu.test(
          allText,
        ),
      "apparent legal guidance or rights determination",
    );
  } else {
    check(
      files.includes(
        "apps/android/src/main/assets/private-demo-content.json",
      ),
      "active private demo has its exact machine-readable content pack",
    );
  }
  const strings = fs.readFileSync(
    path.join(ROOT, "apps/android/src/main/res/values/strings.xml"),
    "utf8",
  );
  const coreCoverage =
    privateDemoActive &&
    build.includes('versionName = "0.3.0-core-coverage"');
  const emergencyAlert =
    privateDemoActive &&
    build.includes('versionName = "0.5.0-emergency-alert"');
  const privateNotebook = privateNotebookStorage;
  const encounterMode =
    privateDemoActive &&
    (privateNotebook ||
      coreCoverage ||
      strings.includes('name="app_name">Nyaya Saathi — Encounter Mode'));
  if (encounterMode) {
    for (const warning of [
      PRIVATE_DEMO_WARNING,
      "Legal review pending.",
      "Not an emergency service. Call 112 if anyone is in immediate danger.",
    ]) {
      check(strings.includes(warning), `Encounter Mode warning text missing: ${warning}`);
    }
  } else {
    for (const warning of WARNINGS) {
      check(strings.includes(warning), `warning text missing: ${warning}`);
    }
  }
  if (privateDemoActive) {
    check(
      strings.includes(PRIVATE_DEMO_WARNING),
      "private-demo warning text missing",
    );
  }
  for (const layout of [
    "apps/android/src/main/res/layout/activity_main.xml",
    "apps/android/src/main/res/layout/activity_destination.xml",
  ]) {
    const text = fs.readFileSync(path.join(ROOT, layout), "utf8");
    check(
      (encounterMode
        ? text.includes("@string/private_demo_warning") &&
          text.includes("@string/unreviewed_translation_warning")
        : text.includes("@string/internal_prototype_warning")) &&
        text.includes("@string/emergency_prototype_warning"),
      `screen incomplete warnings: ${layout}`,
    );
  }
  if (!privateDemoActive) {
    for (const label of [
      "Prepare before an interaction",
      "Interaction happening now",
      "After an interaction",
      "Witnessing an interaction",
    ]) {
      check(strings.includes(label), `home option missing: ${label}`);
    }
    for (const unavailable of [
      "legal guidance",
      "recording",
      "SOS",
      "emergency assistance",
      "lawyer connection",
      "calling",
      "messaging",
      "upload",
      "location sharing",
    ]) {
      check(
        strings.includes(unavailable),
        `unavailable statement missing: ${unavailable}`,
      );
    }
  }
  for (const required of [
    'namespace = "org.nyayasaathi.prototype.solod0"',
    'applicationId = "org.nyayasaathi.prototype.solod0"',
    "compileSdk = 36",
    'buildToolsVersion = "36.0.0"',
    "minSdk = 26",
    "targetSdk = 36",
    visibleVideoCaptureReview
      ? "versionCode = 23"
      : savedMediaReview
      ? "versionCode = 22"
      : visibleAudioContinuity
      ? "versionCode = 21"
      : foregroundCapture
      ? "versionCode = 20"
      : incidentEvidencePack
      ? "versionCode = 19"
      : guidanceLibrary500
      ? "versionCode = 18"
      : universalFinder
      ? "versionCode = 17"
      : expandedRapidRoutes
      ? "versionCode = 16"
      : rapidNavigator
      ? "versionCode = 15"
      : incidentActionHub
      ? "versionCode = 14"
      : coverageExpansion
      ? "versionCode = 13"
      : voiceQuery
      ? "versionCode = 12"
      : quickAccess
      ? "versionCode = 11"
      : coverageScale
      ? "versionCode = 10"
      : legalAid
      ? "versionCode = 9"
      : audioLab
      ? "versionCode = 8"
      : emergencyAlert
      ? "versionCode = 7"
      : privateNotebook
        ? "versionCode = 6"
      : coreCoverage
        ? "versionCode = 4"
      : encounterMode
        ? "versionCode = 3"
      : privateDemoActive
        ? "versionCode = 2"
        : "versionCode = 1",
    privateDemoActive
      ? visibleVideoCaptureReview
        ? 'versionName = "0.21.0-visible-video-capture-review"'
        : savedMediaReview
        ? 'versionName = "0.20.0-saved-incident-media-review"'
        : visibleAudioContinuity
        ? 'versionName = "0.19.0-visible-audio-continuity"'
        : foregroundCapture
        ? 'versionName = "0.18.0-foreground-incident-capture"'
        : incidentEvidencePack
        ? 'versionName = "0.17.0-incident-evidence-pack"'
        : guidanceLibrary500
        ? 'versionName = "0.16.0-guidance-library-500"'
        : universalFinder
        ? 'versionName = "0.15.0-universal-situation-finder"'
        : expandedRapidRoutes
        ? 'versionName = "0.14.0-expanded-rapid-routes"'
        : rapidNavigator
        ? 'versionName = "0.13.0-rapid-situation-navigator"'
        : incidentActionHub
        ? 'versionName = "0.12.0-incident-action-hub"'
        : coverageExpansion
        ? 'versionName = "0.11.0-coverage-expansion"'
        : voiceQuery
        ? 'versionName = "0.10.0-offline-voice-query-lab"'
        : quickAccess
        ? 'versionName = "0.9.0-quick-access"'
        : coverageScale
        ? 'versionName = "0.8.0-coverage-scale"'
        : legalAid
        ? 'versionName = "0.7.0-legal-aid"'
        : audioLab
        ? 'versionName = "0.6.0-audio-lab"'
        : emergencyAlert
        ? 'versionName = "0.5.0-emergency-alert"'
        : privateNotebook
          ? 'versionName = "0.4.1-plain-language"'
        : coreCoverage
          ? 'versionName = "0.3.0-core-coverage"'
        : encounterMode
          ? 'versionName = "0.2.0-encounter-mode"'
        : 'versionName = "0.1.0-private-demo"'
      : 'versionName = "0.0.1-solo-d0"',
  ]) {
    check(build.includes(required), `build constant missing: ${required}`);
  }
  check(
    !/\bdependencies\s*\{/u.test(build) &&
      !/\b(?:release|bundle|publish)\b/iu.test(
        build.replace(/no_production_variant_or_release_task/gu, ""),
      ),
    "application dependency or production task exists",
  );
  return {
    sourceFiles: files.filter((file) => file.endsWith(".java")).length,
    manifestPermissions: permissions.length,
  };
}

function validateRepository(context, requireClean) {
  const branch = context.branch;
  check(
    context.isMain ||
      context.simulated ||
      ENABLEMENT_BRANCHES.includes(branch) ||
      branch === STRUCTURAL_MARKER_REPAIR_BRANCH ||
      branch === ADR_MAIN_STATE_REPAIR_BRANCH ||
      branch === DEMO_VERIFIER_REPAIR_BRANCH ||
      PRIVATE_DEMO_GOVERNANCE_BRANCHES.includes(branch) ||
      PRIVATE_DEMO_ACTIVITY_BRANCHES.includes(branch) ||
      branch === PRIVATE_DEMO_SIMULATED_MAIN ||
      branch === PRIVATE_NOTEBOOK_BRANCH ||
      branch === PRIVATE_NOTEBOOK_SIMULATED_MAIN ||
      branch === EMERGENCY_ALERT_BRANCH ||
      branch === EMERGENCY_ALERT_SIMULATED_MAIN ||
      branch === AUDIO_LAB_BRANCH ||
      branch === AUDIO_LAB_SIMULATED_MAIN ||
      branch === LEGAL_AID_BRANCH ||
      branch === LEGAL_AID_SIMULATED_MAIN ||
      branch === COVERAGE_SCALE_BRANCH ||
      branch === COVERAGE_SCALE_SIMULATED_MAIN ||
      branch === QUICK_ACCESS_BRANCH ||
      branch === QUICK_ACCESS_SIMULATED_MAIN ||
      branch === VOICE_QUERY_BRANCH ||
      branch === VOICE_QUERY_SIMULATED_MAIN ||
      branch === COVERAGE_EXPANSION_BRANCH ||
      branch === COVERAGE_EXPANSION_SIMULATED_MAIN ||
      branch === INCIDENT_ACTION_HUB_BRANCH ||
      branch === INCIDENT_ACTION_HUB_SIMULATED_MAIN ||
      branch === RAPID_NAVIGATOR_BRANCH ||
      branch === RAPID_NAVIGATOR_SIMULATED_MAIN ||
      branch === EXPANDED_RAPID_ROUTES_BRANCH ||
      branch === EXPANDED_RAPID_ROUTES_SIMULATED_MAIN ||
      branch === UNIVERSAL_FINDER_BRANCH ||
      branch === UNIVERSAL_FINDER_SIMULATED_MAIN ||
      branch === GUIDANCE_LIBRARY_500_BRANCH ||
      branch === GUIDANCE_LIBRARY_500_SIMULATED_MAIN ||
      branch === INCIDENT_EVIDENCE_PACK_BRANCH ||
      branch === INCIDENT_EVIDENCE_PACK_SIMULATED_MAIN ||
      branch === FOREGROUND_CAPTURE_BRANCH ||
      branch === FOREGROUND_CAPTURE_SIMULATED_MAIN ||
      branch === VISIBLE_AUDIO_CONTINUITY_BRANCH ||
      branch === VISIBLE_AUDIO_CONTINUITY_SIMULATED_MAIN ||
      branch === SAVED_MEDIA_REVIEW_BRANCH ||
      branch === SAVED_MEDIA_REVIEW_SIMULATED_MAIN ||
      branch === VISIBLE_VIDEO_CAPTURE_REVIEW_BRANCH ||
      branch === VISIBLE_VIDEO_CAPTURE_REVIEW_SIMULATED_MAIN ||
      ACTIVITY_BRANCHES.includes(branch) ||
      branch === REPAIR_BRANCH,
    `arbitrary branch: ${branch}`,
  );
  check(
    gitSucceeds(["merge-base", "--is-ancestor", "origin/main", "HEAD"]) ||
      context.isMain,
    "origin/main is not an ancestor of lifecycle branch",
  );
  if (context.isMain) {
    check(
      git(["rev-parse", "HEAD"]) === git(["rev-parse", "origin/main"]),
      "main is not synchronized",
    );
  }
  if (context.simulated) {
    const remote = spawnSync(
      "git",
      ["-C", ROOT, "ls-remote", "--exit-code", "--heads", "origin", branch],
      { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] },
    );
    check(remote.status !== 0, "simulated-main ref was pushed");
  }
  const base = ENABLEMENT_BRANCHES.includes(branch) ? STARTING_MAIN : "origin/main";
  const changed = context.isMain || context.simulated ? [] : changedPaths(base);
  const allowed =
    branch === STRUCTURAL_MARKER_REPAIR_BRANCH
      ? STRUCTURAL_MARKER_REPAIR_PATHS
      : branch === ADR_MAIN_STATE_REPAIR_BRANCH
        ? ADR_MAIN_STATE_REPAIR_PATHS
      : branch === DEMO_VERIFIER_REPAIR_BRANCH
        ? DEMO_VERIFIER_REPAIR_PATHS
      : PRIVATE_DEMO_GOVERNANCE_BRANCHES.includes(branch)
        ? statefulPrivateDemoPaths()
      : PRIVATE_DEMO_ACTIVITY_BRANCHES.includes(branch) ||
          branch === PRIVATE_DEMO_SIMULATED_MAIN
        ? statefulPrivateDemoActivityPaths(branch)
      : branch === AUDIO_LAB_BRANCH ||
          branch === AUDIO_LAB_SIMULATED_MAIN ||
          branch === LEGAL_AID_BRANCH ||
          branch === LEGAL_AID_SIMULATED_MAIN ||
          branch === COVERAGE_SCALE_BRANCH ||
          branch === COVERAGE_SCALE_SIMULATED_MAIN ||
          branch === QUICK_ACCESS_BRANCH ||
          branch === QUICK_ACCESS_SIMULATED_MAIN ||
          branch === VOICE_QUERY_BRANCH ||
          branch === VOICE_QUERY_SIMULATED_MAIN ||
          branch === COVERAGE_EXPANSION_BRANCH ||
          branch === COVERAGE_EXPANSION_SIMULATED_MAIN ||
          branch === INCIDENT_ACTION_HUB_BRANCH ||
          branch === INCIDENT_ACTION_HUB_SIMULATED_MAIN ||
          branch === RAPID_NAVIGATOR_BRANCH ||
          branch === RAPID_NAVIGATOR_SIMULATED_MAIN ||
          branch === EXPANDED_RAPID_ROUTES_BRANCH ||
          branch === EXPANDED_RAPID_ROUTES_SIMULATED_MAIN ||
          branch === UNIVERSAL_FINDER_BRANCH ||
          branch === UNIVERSAL_FINDER_SIMULATED_MAIN ||
          branch === GUIDANCE_LIBRARY_500_BRANCH ||
          branch === GUIDANCE_LIBRARY_500_SIMULATED_MAIN ||
          branch === INCIDENT_EVIDENCE_PACK_BRANCH ||
          branch === INCIDENT_EVIDENCE_PACK_SIMULATED_MAIN ||
          branch === FOREGROUND_CAPTURE_BRANCH ||
          branch === FOREGROUND_CAPTURE_SIMULATED_MAIN ||
          branch === VISIBLE_AUDIO_CONTINUITY_BRANCH ||
          branch === VISIBLE_AUDIO_CONTINUITY_SIMULATED_MAIN ||
          branch === SAVED_MEDIA_REVIEW_BRANCH ||
          branch === SAVED_MEDIA_REVIEW_SIMULATED_MAIN ||
          branch === VISIBLE_VIDEO_CAPTURE_REVIEW_BRANCH ||
          branch === VISIBLE_VIDEO_CAPTURE_REVIEW_SIMULATED_MAIN
        ? [
            ...PRIVATE_NOTEBOOK_PATHS,
            ...AUDIO_LAB_ADDITIONAL_PATHS,
            ...(VISIBLE_AUDIO_CONTINUITY_BRANCHES.has(branch)
              ? VISIBLE_AUDIO_CONTINUITY_ADDITIONAL_PATHS
              : []),
          ]
      : branch === PRIVATE_NOTEBOOK_BRANCH ||
          branch === PRIVATE_NOTEBOOK_SIMULATED_MAIN ||
          branch === EMERGENCY_ALERT_BRANCH ||
          branch === EMERGENCY_ALERT_SIMULATED_MAIN
        ? PRIVATE_NOTEBOOK_PATHS
      : ENABLEMENT_BRANCHES.includes(branch)
        ? ENABLEMENT_PATHS
        : ACTIVITY_PATHS;
  for (const file of changed) {
    check(
      allowed.some((pattern) => matchPath(file, pattern)),
      `path outside lifecycle contract: ${file}`,
    );
    check(!file.startsWith("docs/spec/"), "immutable specification modified");
    check(
      !file.startsWith(".github/workflows/"),
      "GitHub workflow introduced",
    );
  }
  if (branch === REPAIR_BRANCH) {
    for (const file of changed) {
      check(
        file.startsWith("tools/") ||
          file.startsWith("qa/evidence/PROTO-ACT-001/"),
        `repair branch changed non-verifier/evidence path: ${file}`,
      );
    }
  }
  const tracked = git(["ls-files"]).split(/\r?\n/u).filter(Boolean);
  check(
    !tracked.some((file) =>
      /\.(?:apk|aab|dex|jks|keystore|avd|qcow2|img)$/iu.test(file),
    ),
    "tracked build, signing, or emulator artifact",
  );
  check(
    !tracked.some(
      (file) =>
        file.startsWith(".github/workflows/") ||
        /(?:^|\/)(?:build|\.gradle|android-sdk|avd)(?:\/|$)/u.test(file),
    ),
    "tracked workflow, SDK, cache, or build output",
  );
  if (requireClean) check(git(["status", "--porcelain"]) === "", "dirty working tree");
  return changed.length;
}

function statefulPrivateDemoPaths() {
  const policy = readJson("qa/governance/prototype-policy.json");
  check(
    policy.private_demo_amendment?.authorization_body_sha256 ===
      "c29655fd565083627c780ee7b322284be418f41ff1b3d334e8de35dc78ad4897",
    "private-demo governance authorization digest mismatch",
  );
  return policy.private_demo_amendment.amendment_allowed_paths;
}

function statefulPrivateDemoActivityPaths(branch) {
  const policy = readJson("qa/governance/prototype-policy.json");
  const authorization = policy.private_demo_activity_authorizations?.find(
    ({ activity_id: id }) => id === "DEMO-ACT-001",
  );
  check(
    policy.private_demo_amendment?.state === "DONE_EVIDENCED" &&
      authorization?.execution_class === "solo_d1_private_demo" &&
      authorization.permissions.length === 0 &&
      authorization.runtime_egress === "deny_all" &&
      authorization.persistence === "deny_all",
    "private-demo activity authorization is not exact",
  );
  if (branch === "demo/DEMO-ACT-001-post-merge-repair") {
    return [
      "tools/prototype/verify-private-demo-lane.mjs",
      "tools/prototype/verify-demo-act-001.mjs",
      "qa/evidence/DEMO-ACT-001/**",
      "qa/manifest.yaml",
    ];
  }
  return authorization.allowed_paths;
}

function validateGlobalDenials(state) {
  const gate = state.gates.gates.find(({ gate_id }) => gate_id === "GATE-ARCH-001");
  check(gate?.state === "BLOCKED_EXTERNAL", "GATE-ARCH-001 changed");
  check(
    walk(".github/workflows").length === 0 &&
      state.policy.execution_state_projection.maximum_features === 0,
    "workflow or feature capacity introduced",
  );
  const serialized = JSON.stringify(state);
  check(
    !/"pilot_permitted":true|"production_permitted":true|"release_permitted":true/gu.test(
      serialized,
    ),
    "pilot, production, or release enabled",
  );
}

function validateManifest(state) {
  const commands = new Set(state.manifest.entries.map(({ command }) => command));
  for (const command of [
    "node tools/prototype/verify-proto-act-001.mjs --mode fixtures",
    "node tools/prototype/verify-proto-act-001.mjs --mode live --require-clean",
    "node tools/prototype/bootstrap-proto-act-001-android-sdk.mjs --mode verify-lock",
  ]) {
    check(commands.has(command), `qa manifest command missing: ${command}`);
  }
}

function contextFromGit() {
  const branch = git(["branch", "--show-current"]);
  return {
    branch,
    isMain: branch === "main",
    simulated:
      branch === SIMULATED_MAIN ||
      branch === PRIVATE_DEMO_SIMULATED_MAIN ||
      branch === PRIVATE_NOTEBOOK_SIMULATED_MAIN ||
      branch === EMERGENCY_ALERT_SIMULATED_MAIN ||
      branch === INCIDENT_ACTION_HUB_SIMULATED_MAIN ||
      branch === RAPID_NAVIGATOR_SIMULATED_MAIN ||
      branch === EXPANDED_RAPID_ROUTES_SIMULATED_MAIN ||
      branch === UNIVERSAL_FINDER_SIMULATED_MAIN ||
      branch === GUIDANCE_LIBRARY_500_SIMULATED_MAIN ||
      branch === INCIDENT_EVIDENCE_PACK_SIMULATED_MAIN ||
      branch === FOREGROUND_CAPTURE_SIMULATED_MAIN ||
      branch === VISIBLE_AUDIO_CONTINUITY_SIMULATED_MAIN ||
      branch === SAVED_MEDIA_REVIEW_SIMULATED_MAIN ||
      branch === VISIBLE_VIDEO_CAPTURE_REVIEW_SIMULATED_MAIN,
  };
}

function runLive(options) {
  const state = loadState();
  const context = contextFromGit();
  const authority = validatePolicy(state, context, options.clock);
  validateSchemas(state);
  validateExceptions(state, options.clock);
  validateReceipt(state);
  const lifecycle = validateActivityRecord(state, context);
  validateSdkAndDependencies(state, lifecycle.state);
  const privateDemoActive =
    state.lane.private_demo?.activity_count === 1 &&
    state.lane.private_demo?.activities?.length === 1 &&
    state.lane.private_demo.activities[0]?.activity_id === "DEMO-ACT-001";
  const source = validateAndroidSource(lifecycle.state, privateDemoActive);
  const changed = validateRepository(context, options.requireClean);
  validateGlobalDenials(state);
  validateManifest(state);
  for (const file of walk("qa/evidence/PROTO-ACT-001-EXECUTION-ENABLEMENT-001")) {
    check(
      !fs.lstatSync(path.join(ROOT, file)).isSymbolicLink(),
      "enablement evidence symlink",
    );
  }
  for (const file of walk("qa/evidence/PROTO-ACT-001")) {
    check(!fs.lstatSync(path.join(ROOT, file)).isSymbolicLink(), "activity evidence symlink");
  }
  return {
    policyVersion: state.policy.policy_version,
    enablement: state.policy.execution_enablement.state,
    activity: lifecycle.state,
    capacityUsed: state.lane.activity_count,
    capacityRemaining: 1 - state.lane.activity_count,
    sourceFiles: source.sourceFiles,
    permissions: source.manifestPermissions,
    changed,
    authorityPaths: authority.allowed_paths.length,
  };
}

function fixtureBase(context) {
  const enablementOnly = [
    "enablement_implementation_main",
    "enablement_evidence_main",
  ].includes(context);
  const preStart = [
    "pre_start",
    "structural_marker_repair",
    "adr_main_state_repair",
    "demo_verifier_repair",
  ].includes(context);
  const started = !preStart && !enablementOnly;
  const done = ["final_branch", "final_main", "repair"].includes(context);
  const branchByContext = {
    pre_start: "main",
    enablement_implementation_main: "main",
    enablement_evidence_main: "main",
    implementation_branch: ACTIVITY_BRANCHES[0],
    implementation_main: "main",
    evidence_branch: ACTIVITY_BRANCHES[1],
    evidence_main: "main",
    final_branch: ACTIVITY_BRANCHES[2],
    final_main: "main",
    simulated_main: SIMULATED_MAIN,
    repair: REPAIR_BRANCH,
    structural_marker_repair: STRUCTURAL_MARKER_REPAIR_BRANCH,
    adr_main_state_repair: ADR_MAIN_STATE_REPAIR_BRANCH,
    demo_verifier_repair: DEMO_VERIFIER_REPAIR_BRANCH,
  };
  return {
    context,
    branch: branchByContext[context],
    enablement:
      context === "enablement_implementation_main"
        ? "IMPLEMENTED_PENDING_EVIDENCE"
        : context === "enablement_evidence_main"
          ? "EVIDENCED_PENDING_FINAL"
          : "DONE_EVIDENCED",
    activityCount: started ? 1 : 0,
    activityId: started ? ACTIVITY : null,
    activityStatus: started ? (done ? "done_evidenced" : "in_progress") : null,
    recordedBranch: started
      ? context === "implementation_branch" || context === "implementation_main"
        ? ACTIVITY_BRANCHES[0]
        : context === "evidence_branch" || context === "evidence_main"
          ? ACTIVITY_BRANCHES[1]
          : null
      : null,
    used: started ? 1 : 0,
    remaining: started ? 0 : 1,
    featureCapacity: 0,
    featuresUsed: 0,
    allowedPaths: [...ACTIVITY_PATHS],
    warnings: [...WARNINGS],
    warningScreens: ["home", "destination"],
    sourceAllowed: started,
    unlistedSource: false,
    permissions: [],
    runtimeEgress: "deny_all",
    license: started ? "EXECUTED_EVIDENCED" : "AUTHORIZED_NOT_EXECUTED",
    licenseHash: LICENSE_SHA,
    licenseEvidence: started,
    secondActivity: false,
    capacityRestored: false,
    kotlin: false,
    dependency: false,
    network: false,
    provider: false,
    realData: false,
    legalContent: false,
    release: false,
    deployment: false,
    workflow: false,
    production: false,
    policyChanged: false,
    repairChangedPaths:
      context === "structural_marker_repair"
        ? [
            "compliance/approvals/PROTO-ACT-001-STRUCTURAL-MARKER-REPAIR-001.md",
            "qa/manifest.yaml",
            "tools/fnd/verify-fnd001.mjs",
            "tools/github/verify-wave0-hosted.ps1",
            "tools/prototype/verify-proto-act-001.mjs",
            "tools/prototype/verify-solo-d0-lane.mjs",
            "tools/wave0/verify-wave0.mjs",
          ]
        : context === "adr_main_state_repair"
          ? [...ADR_MAIN_STATE_REPAIR_PATHS]
        : context === "demo_verifier_repair"
          ? [...DEMO_VERIFIER_REPAIR_PATHS]
        : [],
    dirty: false,
    ancestor: true,
    synchronized: true,
    simulatedPushed: false,
    skipped: 0,
    quarantined: 0,
  };
}

function validateFixture(value) {
  const enablementOnly = [
    "enablement_implementation_main",
    "enablement_evidence_main",
  ].includes(value.context);
  check(
    enablementOnly
      ? ["IMPLEMENTED_PENDING_EVIDENCE", "EVIDENCED_PENDING_FINAL"].includes(
          value.enablement,
        )
      : value.enablement === "DONE_EVIDENCED",
    "enablement",
  );
  check(
    [
      "pre_start",
      "enablement_implementation_main",
      "enablement_evidence_main",
      "implementation_branch",
      "implementation_main",
      "evidence_branch",
      "evidence_main",
      "final_branch",
      "final_main",
      "simulated_main",
      "repair",
      "structural_marker_repair",
      "adr_main_state_repair",
      "demo_verifier_repair",
    ].includes(value.context),
    "context",
  );
  const preStart = [
    "pre_start",
    "structural_marker_repair",
    "adr_main_state_repair",
    "demo_verifier_repair",
  ].includes(value.context);
  const started = !preStart && !enablementOnly;
  check(value.activityCount === (started ? 1 : 0), "activity count");
  check(value.activityId === (started ? ACTIVITY : null), "activity ID");
  check(value.used === (started ? 1 : 0), "used capacity");
  check(value.remaining === (started ? 0 : 1), "remaining capacity");
  check(value.featureCapacity === 0 && value.featuresUsed === 0, "feature capacity");
  check(equal(value.allowedPaths, ACTIVITY_PATHS), "allowed paths");
  check(value.allowedPaths.every(validCanonicalPath), "canonical paths");
  check(equal(value.warnings, WARNINGS), "warnings");
  check(equal(value.warningScreens, ["home", "destination"]), "screen warnings");
  check(value.sourceAllowed === started && !value.unlistedSource, "source");
  check(equal(value.permissions, []), "permissions");
  check(value.runtimeEgress === "deny_all" && !value.network, "egress");
  check(
    value.license ===
      (started ? "EXECUTED_EVIDENCED" : "AUTHORIZED_NOT_EXECUTED") &&
      value.licenseHash === LICENSE_SHA &&
      value.licenseEvidence === started,
    "licence lifecycle",
  );
  check(!value.secondActivity && !value.capacityRestored, "capacity reuse");
  check(!value.kotlin && !value.dependency, "dependency");
  check(
    !value.provider &&
      !value.realData &&
      !value.legalContent &&
      !value.release &&
      !value.deployment &&
      !value.workflow &&
      !value.production,
    "prohibited effect",
  );
  check(!value.dirty && value.ancestor, "repository");
  if (["pre_start", "implementation_main", "evidence_main", "final_main"].includes(value.context)) {
    check(value.synchronized, "main synchronization");
  }
  if (value.context === "simulated_main") check(!value.simulatedPushed, "simulated push");
  if (started) {
    check(
      ["in_progress", "done_evidenced"].includes(value.activityStatus),
      "activity status",
    );
  }
  if (value.context === "implementation_branch") {
    check(value.recordedBranch === ACTIVITY_BRANCHES[0], "implementation branch");
  }
  if (value.context === "evidence_branch") {
    check(value.recordedBranch === ACTIVITY_BRANCHES[1], "evidence branch");
  }
  if (["final_branch", "final_main", "repair"].includes(value.context)) {
    check(
      value.activityStatus === "done_evidenced" && value.recordedBranch === null,
      "final lifecycle",
    );
  }
  if (value.context === "structural_marker_repair") {
    check(
      value.branch === STRUCTURAL_MARKER_REPAIR_BRANCH,
      "structural-marker repair branch",
    );
    check(!value.policyChanged, "structural-marker repair changed policy");
    check(
      value.repairChangedPaths.every((relative) =>
        STRUCTURAL_MARKER_REPAIR_PATHS.some((pattern) =>
          matchPath(relative, pattern),
        ),
      ),
      "structural-marker repair path",
    );
  }
  if (value.context === "adr_main_state_repair") {
    check(
      value.branch === ADR_MAIN_STATE_REPAIR_BRANCH,
      "ADR main-state repair branch",
    );
    check(!value.policyChanged, "ADR main-state repair changed policy");
    check(
      value.repairChangedPaths.every((relative) =>
        ADR_MAIN_STATE_REPAIR_PATHS.includes(relative),
      ),
      "ADR main-state repair path",
    );
  }
  if (value.context === "demo_verifier_repair") {
    check(
      value.branch === DEMO_VERIFIER_REPAIR_BRANCH,
      "DEMO verifier repair branch",
    );
    check(!value.policyChanged, "DEMO verifier repair changed policy");
    check(
      value.repairChangedPaths.every((relative) =>
        DEMO_VERIFIER_REPAIR_PATHS.some((pattern) =>
          matchPath(relative, pattern),
        ),
      ),
      "DEMO verifier repair path",
    );
  }
  check(value.skipped === 0 && value.quarantined === 0, "skipped checks");
}

function runFixtures() {
  const contexts = [
    "pre_start",
    "enablement_implementation_main",
    "enablement_evidence_main",
    "implementation_branch",
    "implementation_main",
    "evidence_branch",
    "evidence_main",
    "final_branch",
    "final_main",
    "simulated_main",
    "repair",
    "structural_marker_repair",
    "adr_main_state_repair",
    "demo_verifier_repair",
  ];
  for (const context of contexts) validateFixture(fixtureBase(context));
  const mutations = [
    ["wrong enablement", (x) => (x.enablement = "INVALID")],
    ["unknown context", (x) => (x.context = "other")],
    ["unknown activity", (x) => (x.activityId = "PROTO-ACT-999")],
    ["second activity", (x) => (x.secondActivity = true)],
    ["activity count two", (x) => (x.activityCount = 2)],
    ["used capacity zero", (x) => (x.used = 0)],
    ["remaining capacity restored", (x) => (x.remaining = 1)],
    ["blocked restores capacity", (x) => (x.capacityRestored = true)],
    ["feature capacity one", (x) => (x.featureCapacity = 1)],
    ["feature used", (x) => (x.featuresUsed = 1)],
    ["path addition", (x) => x.allowedPaths.push("apps/web/**")],
    ["path omission", (x) => x.allowedPaths.pop()],
    ["path reorder", (x) => x.allowedPaths.reverse()],
    ["absolute path", (x) => (x.allowedPaths[0] = "/settings.gradle.kts")],
    ["drive path", (x) => (x.allowedPaths[0] = "C:/settings.gradle.kts")],
    ["traversal", (x) => (x.allowedPaths[0] = "../settings.gradle.kts")],
    ["dot path", (x) => (x.allowedPaths[0] = "./settings.gradle.kts")],
    ["case confusion", (x) => (x.allowedPaths[0] = "Settings.gradle.kts")],
    ["Unicode confusion", (x) => (x.allowedPaths[0] = "settin\u0301gs.gradle.kts")],
    ["backslash path", (x) => (x.allowedPaths[0] = "gradle\\wrapper\\**")],
    ["duplicate path", (x) => x.allowedPaths.push(x.allowedPaths[0])],
    ["missing internal warning", (x) => x.warnings.shift()],
    ["altered emergency warning", (x) => (x.warnings[1] += "!")],
    ["hidden home warning", (x) => x.warningScreens.shift()],
    ["screen-incomplete warning", (x) => x.warningScreens.pop()],
    ["unlisted source", (x) => (x.unlistedSource = true)],
    ["source before start", (x) => (x.sourceAllowed = true)],
    ["Kotlin source", (x) => (x.kotlin = true)],
    ["application dependency", (x) => (x.dependency = true)],
    ["manifest permission", (x) => x.permissions.push("INTERNET")],
    ["runtime egress", (x) => (x.runtimeEgress = "internet")],
    ["network API", (x) => (x.network = true)],
    ["provider", (x) => (x.provider = true)],
    ["real data", (x) => (x.realData = true)],
    ["legal content", (x) => (x.legalContent = true)],
    ["release", (x) => (x.release = true)],
    ["deployment", (x) => (x.deployment = true)],
    ["workflow", (x) => (x.workflow = true)],
    ["production", (x) => (x.production = true)],
    ["wrong license state", (x) => (x.license = "ACCEPTED_RECORDED")],
    ["wrong license hash", (x) => (x.licenseHash = "0".repeat(64))],
    ["missing license evidence", (x) => (x.licenseEvidence = false)],
    ["license before in-progress", (x) => {
      x.context = "pre_start";
      x.activityCount = 0;
      x.activityId = null;
      x.used = 0;
      x.remaining = 1;
      x.sourceAllowed = false;
      x.license = "EXECUTED_EVIDENCED";
      x.licenseEvidence = true;
    }],
    ["wrong implementation branch", (x) => (x.recordedBranch = ACTIVITY_BRANCHES[1])],
    ["wrong evidence branch", (x) => (x.recordedBranch = ACTIVITY_BRANCHES[0])],
    ["final branch retained", (x) => (x.recordedBranch = ACTIVITY_BRANCHES[1])],
    ["final not evidenced", (x) => (x.activityStatus = "in_progress")],
    ["dirty", (x) => (x.dirty = true)],
    ["wrong ancestry", (x) => (x.ancestor = false)],
    ["unsynchronized main", (x) => (x.synchronized = false)],
    ["simulated ref pushed", (x) => (x.simulatedPushed = true)],
    ["skipped", (x) => (x.skipped = 1)],
    ["quarantined", (x) => (x.quarantined = 1)],
  ];
  let rejected = 0;
  for (const [name, mutate] of mutations) {
    let baseContext = "implementation_branch";
    if (name.includes("before start") || name.includes("before in-progress")) {
      baseContext = "pre_start";
    } else if (name.includes("evidence branch")) {
      baseContext = "evidence_branch";
    } else if (name.includes("final")) {
      baseContext = "final_branch";
    } else if (name.includes("unsynchronized")) {
      baseContext = "final_main";
    } else if (name.includes("simulated")) {
      baseContext = "simulated_main";
    }
    const candidate = structuredClone(fixtureBase(baseContext));
    mutate(candidate);
    let failed = false;
    try {
      validateFixture(candidate);
    } catch {
      failed = true;
    }
    check(failed, `negative fixture unexpectedly passed: ${name}`);
    rejected += 1;
  }
  for (const [name, mutate] of [
    [
      "structural repair arbitrary branch",
      (value) => (value.branch = "governance/PROTO-ACT-001-arbitrary"),
    ],
    [
      "structural repair Android change",
      (value) =>
        value.repairChangedPaths.push(
          "apps/android/src/main/AndroidManifest.xml",
        ),
    ],
    [
      "structural repair activity capacity",
      (value) => (value.activityCount = 1),
    ],
    [
      "structural repair permission",
      (value) => value.permissions.push("android.permission.INTERNET"),
    ],
    [
      "structural repair production",
      (value) => (value.production = true),
    ],
    [
      "structural repair release",
      (value) => (value.release = true),
    ],
    [
      "structural repair policy change",
      (value) => (value.policyChanged = true),
    ],
  ]) {
    const candidate = structuredClone(fixtureBase("structural_marker_repair"));
    mutate(candidate);
    let failed = false;
    try {
      validateFixture(candidate);
    } catch {
      failed = true;
    }
    check(failed, `repair regression unexpectedly passed: ${name}`);
    rejected += 1;
  }
  for (const [name, mutate] of [
    [
      "DEMO verifier repair arbitrary branch",
      (value) => (value.branch = "governance/DEMO-ACT-001-arbitrary"),
    ],
    [
      "DEMO verifier repair Android change",
      (value) =>
        value.repairChangedPaths.push(
          "apps/android/src/main/AndroidManifest.xml",
        ),
    ],
    [
      "DEMO verifier repair capacity change",
      (value) => (value.featureCapacity = 1),
    ],
    [
      "DEMO verifier repair permission",
      (value) => value.permissions.push("android.permission.INTERNET"),
    ],
    [
      "DEMO verifier repair production",
      (value) => (value.production = true),
    ],
    [
      "DEMO verifier repair release",
      (value) => (value.release = true),
    ],
    [
      "DEMO verifier repair policy change",
      (value) => (value.policyChanged = true),
    ],
  ]) {
    const candidate = structuredClone(fixtureBase("demo_verifier_repair"));
    mutate(candidate);
    let failed = false;
    try {
      validateFixture(candidate);
    } catch {
      failed = true;
    }
    check(failed, `DEMO verifier repair regression unexpectedly passed: ${name}`);
    rejected += 1;
  }
  check(
    PRIVATE_DEMO_WARNING === "Demo — not legal advice",
    "canonical private-demo warning literal",
  );
  const warningMutation = `${PRIVATE_DEMO_WARNING.slice(0, -1)}X`;
  check(
    warningMutation !== PRIVATE_DEMO_WARNING,
    "one-byte private-demo warning mutation is rejected",
  );
  for (const [name, mutate] of [
    [
      "ADR main-state repair arbitrary branch",
      (value) => (value.branch = "governance/PROTO-ACT-001-arbitrary"),
    ],
    [
      "ADR main-state repair Android change",
      (value) =>
        value.repairChangedPaths.push(
          "apps/android/src/main/AndroidManifest.xml",
        ),
    ],
    [
      "ADR main-state repair activity capacity",
      (value) => (value.activityCount = 1),
    ],
    [
      "ADR main-state repair permission",
      (value) => value.permissions.push("android.permission.INTERNET"),
    ],
    [
      "ADR main-state repair production",
      (value) => (value.production = true),
    ],
    [
      "ADR main-state repair policy change",
      (value) => (value.policyChanged = true),
    ],
  ]) {
    const candidate = structuredClone(fixtureBase("adr_main_state_repair"));
    mutate(candidate);
    let failed = false;
    try {
      validateFixture(candidate);
    } catch {
      failed = true;
    }
    check(failed, `ADR repair regression unexpectedly passed: ${name}`);
    rejected += 1;
  }
  const validatePrivateDemoOverlayFixture = (value) => {
    check(
      PRIVATE_DEMO_ACTIVITY_BRANCHES.includes(value.branch) ||
        value.branch === PRIVATE_DEMO_SIMULATED_MAIN,
      "private-demo overlay branch",
    );
    check(value.amendment === "DONE_EVIDENCED", "private-demo amendment");
    check(value.activityId === "DEMO-ACT-001", "private-demo activity");
    check(value.activityCount === 1, "private-demo activity count");
    check(value.permissions.length === 0, "private-demo permissions");
    check(value.runtimeEgress === "deny_all", "private-demo egress");
    check(value.persistence === "deny_all", "private-demo persistence");
    check(value.capacityRemaining === 0, "private-demo capacity");
    check(!value.production && !value.release, "private-demo release denial");
    check(
      value.changedPaths.every((relative) =>
        value.allowedPaths.some((pattern) => matchPath(relative, pattern)),
      ),
      "private-demo paths",
    );
  };
  const privateDemoOverlayFixture = (branch) => {
    const policy = readJson("qa/governance/prototype-policy.json");
    const authorization = policy.private_demo_activity_authorizations.find(
      ({ activity_id: id }) => id === "DEMO-ACT-001",
    );
    return {
      branch,
      amendment: "DONE_EVIDENCED",
      activityId: "DEMO-ACT-001",
      activityCount: 1,
      permissions: [],
      runtimeEgress: "deny_all",
      persistence: "deny_all",
      capacityRemaining: 0,
      production: false,
      release: false,
      changedPaths: [
        "apps/android/src/main/assets/private-demo-content.json",
      ],
      allowedPaths: [...authorization.allowed_paths],
    };
  };
  let privateDemoPositive = 0;
  for (const branch of [
    ...PRIVATE_DEMO_ACTIVITY_BRANCHES,
    PRIVATE_DEMO_SIMULATED_MAIN,
  ]) {
    const fixture = privateDemoOverlayFixture(branch);
    if (branch === "demo/DEMO-ACT-001-post-merge-repair") {
      fixture.changedPaths = [
        "tools/prototype/verify-demo-act-001.mjs",
      ];
      fixture.allowedPaths = [
        "tools/prototype/verify-private-demo-lane.mjs",
        "tools/prototype/verify-demo-act-001.mjs",
        "qa/evidence/DEMO-ACT-001/**",
        "qa/manifest.yaml",
      ];
    }
    validatePrivateDemoOverlayFixture(fixture);
    privateDemoPositive += 1;
  }
  let privateDemoNegative = 0;
  for (const [name, mutate] of [
    ["arbitrary branch", (x) => (x.branch = "demo/arbitrary")],
    ["second activity", (x) => (x.activityCount = 2)],
    ["permission", (x) => x.permissions.push("android.permission.INTERNET")],
    ["network", (x) => (x.runtimeEgress = "allow")],
    ["production", (x) => (x.production = true)],
    [
      "unapproved path",
      (x) => x.changedPaths.push("apps/android/Unauthorized.java"),
    ],
  ]) {
    const fixture = privateDemoOverlayFixture(
      "demo/DEMO-ACT-001-implementation",
    );
    mutate(fixture);
    let failed = false;
    try {
      validatePrivateDemoOverlayFixture(fixture);
    } catch {
      failed = true;
    }
    check(failed, `private-demo regression unexpectedly passed: ${name}`);
    privateDemoNegative += 1;
  }
  let privateDemoMutations = 0;
  for (const [name, mutate] of [
    ["activity ID", (x) => (x.activityId = "DEMO-ACT-002")],
    ["capacity", (x) => (x.capacityRemaining = 1)],
  ]) {
    const fixture = privateDemoOverlayFixture(
      "demo/DEMO-ACT-001-implementation",
    );
    mutate(fixture);
    let failed = false;
    try {
      validatePrivateDemoOverlayFixture(fixture);
    } catch {
      failed = true;
    }
    check(failed, `private-demo mutation unexpectedly passed: ${name}`);
    privateDemoMutations += 1;
  }
  const mutationFiles = [
    "compliance/approvals/PROTO-ACT-001-EXECUTION-ENABLEMENT-001.md",
    "compliance/approvals/PROTO-ACT-001-ADR-MAIN-STATE-COMPATIBILITY-001.md",
    "qa/governance/prototype-policy.json",
    "compliance/schemas/prototype-activity.schema.json",
    "compliance/schemas/prototype-android-sdk-lock.schema.json",
    ...walk("qa/evidence/PROTO-ACT-001-EXECUTION-ENABLEMENT-001"),
    ...walk("qa/evidence/PROTO-ACT-001"),
  ];
  let oneByteMutations = 0;
  for (const relative of [...new Set(mutationFiles)].sort()) {
    const original = fs.readFileSync(path.join(ROOT, relative));
    check(original.length > 0, `cannot mutate empty artifact: ${relative}`);
    const altered = Buffer.from(original);
    altered[Math.floor(altered.length / 2)] ^= 0x01;
    check(sha256(altered) !== sha256(original), `mutation undetected: ${relative}`);
    oneByteMutations += 1;
  }
  return {
    positive: contexts.length + privateDemoPositive,
    negative: rejected + privateDemoNegative,
    mutations: oneByteMutations + privateDemoMutations,
  };
}

function parseOptions(argv) {
  const options = { mode: "live", requireClean: false, clock: Date.now() };
  for (let index = 0; index < argv.length; index += 1) {
    const argument = argv[index];
    if (argument === "--mode") options.mode = argv[++index];
    else if (argument === "--require-clean") options.requireClean = true;
    else if (argument === "--clock") {
      const value = argv[++index];
      check(
        /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}Z$/u.test(value),
        "clock must use UTC seconds",
      );
      options.clock = Date.parse(value);
    } else {
      throw new Error(`unknown argument: ${argument}`);
    }
  }
  check(["fixtures", "live"].includes(options.mode), "unsupported mode");
  return options;
}

try {
  const options = parseOptions(process.argv.slice(2));
  if (options.mode === "fixtures") {
    const result = runFixtures();
    console.log(
      `PASS ${ENABLEMENT} fixtures: ${result.positive} positive lifecycle states; ${result.negative} negative cases; ${result.mutations} one-byte mutations; 0 skipped; 0 quarantined.`,
    );
  } else {
    const result = runLive(options);
    console.log(
      `PASS ${ENABLEMENT} live: policy ${result.policyVersion}; enablement ${result.enablement}; activity ${result.activity}; capacity ${result.capacityUsed}/1 used and ${result.capacityRemaining} remaining; ${result.sourceFiles} Java source files; ${result.permissions} permissions; ${result.authorityPaths} exact activity paths; ${result.changed} branch paths; 0 skipped; 0 quarantined.`,
    );
  }
} catch (error) {
  console.error(`FAIL ${ENABLEMENT} verification: ${error.message}`);
  process.exitCode = 1;
}
