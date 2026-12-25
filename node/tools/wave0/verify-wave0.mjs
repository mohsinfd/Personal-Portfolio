import { execFileSync, spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import { dirname, join, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "../..");
const requireClean = process.argv.includes("--require-clean");
const structuralMarkerFixtures = process.argv.includes(
  "--structural-marker-fixtures",
);
let checks = 0;

function check(condition, message) {
  checks += 1;
  if (!condition) {
    throw new Error(`check ${checks} failed: ${message}`);
  }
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

function sha256(value) {
  return createHash("sha256").update(value).digest("hex");
}

function sameSet(actual, expected) {
  return (
    actual.length === expected.length &&
    JSON.stringify([...actual].sort()) === JSON.stringify([...expected].sort())
  );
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

function walk(directory) {
  const absolute = join(root, directory);
  if (!existsSync(absolute)) return [];
  return readdirSync(absolute).flatMap((name) => {
    const child = join(absolute, name);
    const path = relative(root, child).replaceAll("\\", "/");
    return statSync(child).isDirectory() ? walk(path) : [path];
  });
}

const manifestHash =
  "c9606fb3d0b413d1ff9c256a56725244ba2471ab87e88b05e21d70e3fd466e53";
const approvalId = "APR-019f9991-70b7-73eb-9320-e13246f6a2ab";
const principalId = "019f9991-70b7-73d9-9473-1a5ae36dc4cd";
const approvalArtifactHash =
  "e7fe2094a2d50b73f914a8cdabfc82aed86ec8b83eb22454cf83bc0e534277e2";
const exceptionId = "EXC-019f99a5-9682-7935-a996-270e4be79b7a";
const exceptionArtifactHash =
  "7a15c2ff92306bb7d338f614d877c099d976cd6d295477f744597bdf988bb898";
const primaryFnd001Branch = "fnd/FND-001-repository-foundation";
const evidenceFnd001Branch = "fnd/FND-001-evidence";
const fnd001Branches = new Set([
  primaryFnd001Branch,
  evidenceFnd001Branch,
]);
const primaryFnd002Branch = "fnd/FND-002-toolchain-bom";
const evidenceFnd002Branch = "fnd/FND-002-evidence";
const finalFnd002Branch = "fnd/FND-002-final-state";
const fnd002Branches = new Set([
  primaryFnd002Branch,
  evidenceFnd002Branch,
  finalFnd002Branch,
]);
const nodeRemediationPaths = new Set([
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
const primaryFnd005Branch = "fnd/FND-005-requirements-traceability";
const evidenceFnd005Branch = "fnd/FND-005-evidence";
const fnd005Branches = new Set([
  primaryFnd005Branch,
  evidenceFnd005Branch,
]);
const primaryFnd006Branch = "fnd/FND-006-compliance-registers";
const evidenceFnd006Branch = "fnd/FND-006-evidence";
const fnd006Branches = new Set([
  primaryFnd006Branch,
  evidenceFnd006Branch,
]);
const primaryFnd009Branch = "fnd/FND-009-adr-governance";
const evidenceFnd009Branch = "fnd/FND-009-evidence";
const finalFnd009Branch = "fnd/FND-009-final-state";
const fnd009Branches = new Set([
  primaryFnd009Branch,
  evidenceFnd009Branch,
  finalFnd009Branch,
]);
const primaryFnd011Branch = "fnd/FND-011-release-manifest";
const evidenceFnd011Branch = "fnd/FND-011-evidence";
const finalFnd011Branch = "fnd/FND-011-final-state";
const fnd011Branches = new Set([
  primaryFnd011Branch,
  evidenceFnd011Branch,
  finalFnd011Branch,
]);
const prototypeGovernanceBranches = new Set([
  "governance/solo-d0-prototype-exception",
  "governance/solo-d0-prototype-evidence",
  "governance/solo-d0-prototype-final",
  "governance/SOLO-D0-POLICY-AMENDMENT-001",
  "governance/SOLO-D0-POLICY-AMENDMENT-001-evidence",
  "governance/SOLO-D0-POLICY-AMENDMENT-001-final-state",
  "governance/PROTO-ACT-001-EXECUTION-ENABLEMENT-001",
  "governance/PROTO-ACT-001-EXECUTION-ENABLEMENT-001-evidence",
  "governance/PROTO-ACT-001-EXECUTION-ENABLEMENT-001-final-state",
]);
const prototypePolicyAmendmentBranches = new Set([
  "governance/SOLO-D0-POLICY-AMENDMENT-001",
  "governance/SOLO-D0-POLICY-AMENDMENT-001-evidence",
  "governance/SOLO-D0-POLICY-AMENDMENT-001-final-state",
]);
const prototypeExecutionEnablementBranches = new Set([
  "governance/PROTO-ACT-001-EXECUTION-ENABLEMENT-001",
  "governance/PROTO-ACT-001-EXECUTION-ENABLEMENT-001-evidence",
  "governance/PROTO-ACT-001-EXECUTION-ENABLEMENT-001-final-state",
]);
const privateDemoGovernanceBranches = new Set([
  "governance/SOLO-D1-PRIVATE-DEMO-AMENDMENT-001-implementation",
  "governance/SOLO-D1-PRIVATE-DEMO-AMENDMENT-001-evidence",
  "governance/SOLO-D1-PRIVATE-DEMO-AMENDMENT-001-final-state",
]);
for (const branch of privateDemoGovernanceBranches) {
  prototypeGovernanceBranches.add(branch);
}
const prototypeStructuralMarkerRepairBranch =
  "governance/PROTO-ACT-001-EXECUTION-ENABLEMENT-001-repair";
prototypeGovernanceBranches.add(prototypeStructuralMarkerRepairBranch);
const prototypeAdrMainStateRepairBranch =
  "governance/PROTO-ACT-001-ADR-MAIN-STATE-COMPATIBILITY-001";
prototypeGovernanceBranches.add(prototypeAdrMainStateRepairBranch);
const demoVerifierRepairBranch =
  "governance/DEMO-ACT-001-PRE-MERGE-VERIFIER-COMPATIBILITY-001";
prototypeGovernanceBranches.add(demoVerifierRepairBranch);
const prototypeStructuralMarkerRepairAllowedExactPaths = new Set([
  "compliance/approvals/PROTO-ACT-001-STRUCTURAL-MARKER-REPAIR-001.md",
  "compliance/build-state.yaml",
  "compliance/external-effects.yaml",
  "qa/manifest.yaml",
  "tools/adr/verify-pr-governance.mjs",
  "tools/fnd/verify-fnd001.mjs",
  "tools/github/verify-wave0-hosted.ps1",
  "tools/prototype/verify-proto-act-001.mjs",
  "tools/prototype/verify-solo-d0-lane.mjs",
  "tools/wave0/verify-wave0.mjs",
]);
const prototypeStructuralMarkerRepairEvidencePrefix =
  "qa/evidence/PROTO-ACT-001-STRUCTURAL-MARKER-REPAIR-001/";
const prototypeAdrMainStateRepairAllowedExactPaths = new Set([
  "compliance/approvals/PROTO-ACT-001-ADR-MAIN-STATE-COMPATIBILITY-001.md",
  "qa/manifest.yaml",
  "tools/adr/verify-adrs.mjs",
  "tools/adr/verify-pr-governance.mjs",
  "tools/github/verify-wave0-hosted.ps1",
  "tools/prototype/verify-proto-act-001.mjs",
  "tools/prototype/verify-solo-d0-lane.mjs",
  "tools/wave0/verify-wave0.mjs",
]);
const demoVerifierRepairAllowedExactPaths = new Set([
  "compliance/approvals/DEMO-ACT-001-PRE-MERGE-VERIFIER-COMPATIBILITY-001.md",
  "qa/manifest.yaml",
  "tools/adr/verify-adrs.mjs",
  "tools/adr/verify-pr-governance.mjs",
  "tools/github/verify-wave0-hosted.ps1",
  "tools/prototype/verify-private-demo-lane.mjs",
  "tools/prototype/verify-proto-act-001.mjs",
  "tools/prototype/verify-solo-d0-lane.mjs",
  "tools/wave0/verify-wave0.mjs",
]);
const demoVerifierRepairEvidencePrefix =
  "qa/evidence/DEMO-ACT-001-PRE-MERGE-VERIFIER-COMPATIBILITY-001/";
const prototypeActivityImplementationBranch =
  "prototype/PROTO-ACT-001-implementation";
const prototypeActivityEvidenceBranch = "prototype/PROTO-ACT-001-evidence";
const prototypeActivityFinalStateBranch =
  "prototype/PROTO-ACT-001-final-state";
const prototypeActivityRepairBranch =
  "prototype/PROTO-ACT-001-post-merge-repair";
const prototypeSimulatedMainBranch = "simulated/PROTO-ACT-001-main";
const prototypeActivityBranches = new Set([
  prototypeActivityImplementationBranch,
  prototypeActivityEvidenceBranch,
  prototypeActivityFinalStateBranch,
  prototypeActivityRepairBranch,
  prototypeSimulatedMainBranch,
]);
const privateDemoActivityBranches = new Set([
  "demo/DEMO-ACT-001-implementation",
  "demo/DEMO-ACT-001-evidence",
  "demo/DEMO-ACT-001-final-state",
  "demo/DEMO-ACT-001-post-merge-repair",
  "simulated/DEMO-ACT-001-main",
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
const privateNotebookBranches = new Set([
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
const visibleAudioContinuityBranches = new Set([
  "feature/visible-audio-continuity-v1",
  "simulated/visible-audio-continuity-v1-main",
  "feature/saved-incident-media-review-v1",
  "simulated/saved-incident-media-review-v1-main",
  "feature/visible-video-capture-review-v1",
  "simulated/visible-video-capture-review-v1-main",
]);
const audioLabBranches = new Set([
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
const privateNotebookAllowedPaths = [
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
const audioLabAdditionalPaths = [
  "qa/evidence/VISIBLE-LOCAL-AUDIO-LAB-001/adr-successor-hashes.json",
  "tools/adr/verify-adrs.mjs",
  "tools/fnd/verify-fnd001.mjs",
  "tools/qa/verify-requirements.mjs",
];
const prototypePolicyAmendmentConfigPaths = new Set([
  "config/dependencies/proto-act-001-dependencies.json",
  "config/toolchains/prototype-android-sdk-lock.json",
]);
const fnd001Markers = new Set([
  "apps/android/.gitkeep",
  "apps/pwa/.gitkeep",
  "apps/admin/.gitkeep",
  "services/core-api/.gitkeep",
  "services/admin-api/.gitkeep",
  "services/evidence-worker/.gitkeep",
  "services/notification-worker/.gitkeep",
  "services/privacy-worker/.gitkeep",
  "services/content-publisher/.gitkeep",
  "services/realtime-bootstrap/.gitkeep",
  "config/realtime/.gitkeep",
  "packages/api-contracts/.gitkeep",
  "packages/content-schema/.gitkeep",
  "packages/crypto-test-vectors/.gitkeep",
  "packages/design-tokens/.gitkeep",
  "packages/test-fixtures/.gitkeep",
  "infra/terraform/admin-plane/.gitkeep",
  "infra/terraform/realtime/.gitkeep",
  "ops/runbooks/.gitkeep",
  "security/threat-models/.gitkeep",
  "legal/approved-notices/.gitkeep",
]);
const androidStructuralMarker = "apps/android/.gitkeep";
const fnd001AllowedExactPaths = new Set([
  "README.md",
  "CONTRIBUTING.md",
  "AGENTS.md",
  ".github/CODEOWNERS",
  ".github/pull_request_template.md",
  "compliance/build-state.yaml",
  "compliance/gates.yaml",
  "compliance/external-effects.yaml",
  "compliance/exceptions.yaml",
  "qa/manifest.yaml",
  "tools/fnd/verify-fnd001.mjs",
  "tools/wave0/verify-wave0.mjs",
  "tools/github/verify-wave0-hosted.ps1",
  ...fnd001Markers,
]);
const fnd005AllowedExactPaths = new Set([
  "qa/requirements.yaml",
  "qa/contracts/requirements.schema.json",
  "qa/manifest.yaml",
  "tools/wave0/verify-wave0.mjs",
  "tools/github/verify-wave0-hosted.ps1",
  "tools/fnd/verify-fnd001.mjs",
  "compliance/build-state.yaml",
  "compliance/external-effects.yaml",
]);
const fnd006AllowedExactPaths = new Set([
  "qa/manifest.yaml",
  "tools/wave0/verify-wave0.mjs",
  "tools/github/verify-wave0-hosted.ps1",
  "tools/fnd/verify-fnd001.mjs",
  "tools/qa/verify-requirements.mjs",
]);
const fnd009AllowedExactPaths = new Set([
  ".github/pull_request_template.md",
  "CONTRIBUTING.md",
  "compliance/build-state.yaml",
  "compliance/external-effects.yaml",
  "docs/adr/ADR-TEMPLATE.md",
  "docs/adr/DECISION-REQUEST-TEMPLATE.md",
  "docs/adr/README.md",
  "qa/contracts/adr-metadata.schema.json",
  "qa/contracts/decision-request.schema.json",
  "qa/contracts/pr-governance-declaration.schema.json",
  "qa/governance/adr-policy.json",
  "qa/manifest.yaml",
  "tools/adr/verify-adrs.mjs",
  "tools/adr/verify-pr-governance.mjs",
  "tools/compliance/verify-compliance.mjs",
  "tools/fnd/verify-fnd001.mjs",
  "tools/github/verify-wave0-hosted.ps1",
  "tools/qa/verify-requirements.mjs",
  "tools/wave0/verify-wave0.mjs",
]);
const fnd011AllowedExactPaths = new Set([
  "release/release-manifest.schema.json",
  "release/release-policy.json",
  "release/README.md",
  "tools/release/verify-release-manifest.mjs",
  "qa/manifest.yaml",
  "compliance/build-state.yaml",
  "compliance/external-effects.yaml",
  "tools/adr/verify-adrs.mjs",
  "tools/adr/verify-pr-governance.mjs",
  "tools/compliance/verify-compliance.mjs",
  "tools/fnd/verify-fnd001.mjs",
  "tools/github/verify-wave0-hosted.ps1",
  "tools/qa/verify-requirements.mjs",
  "tools/wave0/verify-wave0.mjs",
]);

function validateFnd002ChangedPaths() {
  const policy = json("qa/governance/adr-policy.json");
  const allowance = policy.approval_packet_allowance;
  const patternMatches = (path, pattern) =>
    pattern.endsWith("/**")
      ? path.startsWith(pattern.slice(0, -2))
      : path === pattern;
  const changedPaths = git(["diff", "--name-only", "origin/main..HEAD"])
    .trim()
    .split(/\r?\n/u)
    .filter(Boolean)
    .map((path) => path.replaceAll("\\", "/"));
  for (const path of changedPaths) {
    check(
      allowance.allowed_paths.some((pattern) => patternMatches(path, pattern)),
      `FND-002 branch changed only an exact allowed path: ${path}`,
    );
    check(!path.startsWith("docs/spec/"), `FND-002 did not modify docs/spec: ${path}`);
    check(!path.startsWith(".github/workflows/"), `FND-002 did not add a workflow: ${path}`);
    check(!path.startsWith("legal/approved-notices/"), `FND-002 did not add approved legal content: ${path}`);
    check(
      !/^(?:apps|services|packages)\/.*\.(?:java|js|jsx|kt|ts|tsx)$/iu.test(path),
      `FND-002 did not add application source: ${path}`,
    );
    check(
      !path.startsWith("infra/"),
      `FND-002 did not add infrastructure implementation: ${path}`,
    );
  }
  return changedPaths.length;
}

function validateNodeRemediationChangedPaths() {
  const changedPaths = git(["diff", "--name-only", "origin/main..HEAD"])
    .trim()
    .split(/\r?\n/u)
    .filter(Boolean)
    .map((path) => path.replaceAll("\\", "/"));
  check(
    changedPaths.length === nodeRemediationPaths.size &&
      new Set(changedPaths).size === changedPaths.length,
    "Node remediation changed-path count is exact and unique",
  );
  for (const path of changedPaths) {
    check(
      nodeRemediationPaths.has(path),
      `Node remediation changed only an exact allowed path: ${path}`,
    );
    check(!path.startsWith("docs/spec/"), `Node remediation did not modify docs/spec: ${path}`);
    check(!path.startsWith(".github/workflows/"), `Node remediation did not add a workflow: ${path}`);
    check(!path.startsWith("apps/"), `Node remediation did not modify application code: ${path}`);
  }
  for (const path of nodeRemediationPaths) {
    check(changedPaths.includes(path), `Node remediation includes required path: ${path}`);
  }
  return changedPaths.length;
}

function validateFnd006ChangedPaths() {
  const changedPaths = git(["diff", "--name-only", "origin/main..HEAD"])
    .trim()
    .split(/\r?\n/)
    .filter(Boolean)
    .map((path) => path.replaceAll("\\", "/"));
  for (const path of changedPaths) {
    const allowed =
      path.startsWith("compliance/") ||
      path.startsWith("qa/evidence/FND-006/") ||
      path.startsWith("tools/compliance/") ||
      fnd006AllowedExactPaths.has(path);
    check(allowed, `FND-006 branch changed only an allowed path: ${path}`);
    check(!path.startsWith("docs/spec/"), `FND-006 did not modify docs/spec: ${path}`);
    check(
      !path.startsWith(".github/workflows/"),
      `FND-006 did not add a workflow: ${path}`,
    );
    check(
      !/\.(kt|tsx|ts)$/i.test(path),
      `FND-006 did not add application source: ${path}`,
    );
    check(
      !/(^|\/)(package\.json|pnpm-lock\.yaml|gradle)(\/|$)/.test(path),
      `FND-006 did not add a dependency or toolchain manifest: ${path}`,
    );
    check(
      !/^(apps|services|packages|infra|legal)\//.test(path),
      `FND-006 did not add feature, infrastructure, or legal content: ${path}`,
    );
  }
  return changedPaths.length;
}

function validateFnd009ChangedPaths() {
  const changedPaths = git(["diff", "--name-only", "origin/main..HEAD"])
    .trim()
    .split(/\r?\n/)
    .filter(Boolean)
    .map((path) => path.replaceAll("\\", "/"));
  for (const path of changedPaths) {
    const allowed =
      fnd009AllowedExactPaths.has(path) ||
      path.startsWith("qa/evidence/FND-009/");
    check(allowed, `FND-009 branch changed only an exact allowed path: ${path}`);
    check(!path.startsWith("docs/spec/"), `FND-009 did not modify docs/spec: ${path}`);
    check(
      !path.startsWith(".github/workflows/"),
      `FND-009 did not add a workflow: ${path}`,
    );
    check(
      !/\.(kt|tsx|ts)$/i.test(path),
      `FND-009 did not add application source: ${path}`,
    );
    check(
      !/(^|\/)(package\.json|pnpm-lock\.yaml|gradle)(\/|$)/.test(path),
      `FND-009 did not add a dependency or toolchain manifest: ${path}`,
    );
    check(
      !/^(apps|services|packages|infra|ops|security|config|legal|release)\//.test(
        path,
      ),
      `FND-009 did not add feature, infrastructure, security, legal, or release content: ${path}`,
    );
  }
  return changedPaths.length;
}

function validateFnd011ChangedPaths() {
  const changedPaths = git(["diff", "--name-only", "origin/main..HEAD"])
    .trim()
    .split(/\r?\n/u)
    .filter(Boolean)
    .map((path) => path.replaceAll("\\", "/"));
  for (const path of changedPaths) {
    const allowed =
      fnd011AllowedExactPaths.has(path) ||
      path.startsWith("qa/evidence/FND-011/");
    check(allowed, `FND-011 branch changed only an exact allowed path: ${path}`);
    check(!path.startsWith("docs/spec/"), `FND-011 did not modify docs/spec: ${path}`);
    check(!path.startsWith("docs/adr/"), `FND-011 did not modify ADR records: ${path}`);
    check(
      !path.startsWith(".github/workflows/"),
      `FND-011 did not add a workflow: ${path}`,
    );
    check(
      !/\.(kt|tsx|ts)$/iu.test(path),
      `FND-011 did not add application source: ${path}`,
    );
    check(
      !/(^|\/)(package\.json|pnpm-lock\.yaml|gradle)(\/|$)/u.test(path),
      `FND-011 did not add a dependency or toolchain manifest: ${path}`,
    );
    check(
      !/^(apps|services|packages|infra|ops|security|config|legal)\//u.test(path),
      `FND-011 did not add feature, infrastructure, security, or legal content: ${path}`,
    );
  }
  return changedPaths.length;
}

function validatePrototypeGovernanceChangedPaths() {
  const policy = json("qa/governance/prototype-policy.json");
  const changedPaths = git(["diff", "--name-only", "origin/main..HEAD"])
    .trim()
    .split(/\r?\n/u)
    .filter(Boolean)
    .map((path) => path.replaceAll("\\", "/"));
  const repairPathAllowed = (path) =>
    prototypeStructuralMarkerRepairAllowedExactPaths.has(path) ||
    path.startsWith(prototypeStructuralMarkerRepairEvidencePrefix);
  const adrMainStateRepairPathAllowed = (path) =>
    prototypeAdrMainStateRepairAllowedExactPaths.has(path);
  const demoVerifierRepairPathAllowed = (path) =>
    demoVerifierRepairAllowedExactPaths.has(path) ||
    path.startsWith(demoVerifierRepairEvidencePrefix);
  const exactRepairBranch =
    currentBranch === prototypeStructuralMarkerRepairBranch ||
    currentBranch === prototypeAdrMainStateRepairBranch ||
    currentBranch === demoVerifierRepairBranch;
  const allowedPatterns =
    exactRepairBranch
      ? []
      : privateDemoGovernanceBranches.has(currentBranch)
        ? policy.private_demo_amendment.amendment_allowed_paths
        : prototypeExecutionEnablementBranches.has(currentBranch) ||
          currentBranch === prototypeSimulatedMainBranch
        ? policy.execution_enablement.amendment_allowed_paths
        : prototypePolicyAmendmentBranches.has(currentBranch)
          ? [
              ...policy.policy_amendment.amendment_allowed_paths,
              ...policy.policy_amendment.conditionally_allowed_verifier_paths,
            ]
          : policy.governance_allowed_paths;
  const allowed = (path) =>
    (currentBranch === prototypeStructuralMarkerRepairBranch &&
      repairPathAllowed(path)) ||
    (currentBranch === prototypeAdrMainStateRepairBranch &&
      adrMainStateRepairPathAllowed(path)) ||
    (currentBranch === demoVerifierRepairBranch &&
      demoVerifierRepairPathAllowed(path)) ||
    allowedPatterns.some((pattern) =>
        pattern.endsWith("/**")
          ? path.startsWith(pattern.slice(0, -2))
          : path === pattern,
      );
  for (const path of changedPaths) {
    check(
      allowed(path),
      `prototype-governance branch changed only an exact allowed path: ${path}`,
    );
    check(
      !path.startsWith("docs/spec/"),
      `prototype-governance branch did not modify docs/spec: ${path}`,
    );
    check(
      !path.startsWith(".github/workflows/"),
      `prototype-governance branch did not add a workflow: ${path}`,
    );
    check(
      !/^(apps|services|packages|infra|ops|security|config|legal)\//u.test(path) ||
        (prototypePolicyAmendmentBranches.has(currentBranch) &&
          prototypePolicyAmendmentConfigPaths.has(path)),
      `prototype-governance branch did not add feature, infrastructure, security, or legal content: ${path}`,
    );
    check(
      !/\.(?:kt|kts|java|ts|tsx|jsx|py|go|rs|tf)$/iu.test(path),
      `prototype-governance branch did not add application or infrastructure source: ${path}`,
    );
  }
  return changedPaths.length;
}

function validateStructuralMarkerLifecycle({
  lane,
  entries,
  activityAuthorization,
  privateDemoAuthorization = null,
  successorAndroidPaths = [],
}) {
  const activities = Array.isArray(lane.activities) ? lane.activities : [];
  check(
    lane.activity_count === activities.length,
    "prototype activity count matches its exact activity records",
  );
  check(
    lane.activity_count === 0 || lane.activity_count === 1,
    "prototype capacity permits at most one activity",
  );
  check(
    activityAuthorization.capacity.max_total_activities === 1 &&
      activityAuthorization.capacity.max_concurrent_activities === 1 &&
      activityAuthorization.capacity.max_features === 0,
    "prototype capacity remains one activity and zero features",
  );
  check(
    lane.production_eligible === false &&
      lane.pilot_eligible === false &&
      lane.release_eligible === false,
    "prototype lane remains ineligible for pilot, production, and release",
  );

  const activity = activities[0];
  const activityActive = lane.activity_count === 1;
  const privateDemo = lane.private_demo;
  const privateDemoActivities = Array.isArray(privateDemo?.activities)
    ? privateDemo.activities
    : [];
  const privateDemoActivityCount = privateDemo?.activity_count ?? 0;
  const privateDemoActive =
    privateDemoActivityCount === 1 &&
    privateDemoActivities.length === 1 &&
    privateDemoActivities[0]?.activity_id === "DEMO-ACT-001";
  check(
    privateDemoActivityCount === privateDemoActivities.length &&
      [0, 1].includes(privateDemoActivityCount),
    "private-demo activity count matches its one-activity capacity",
  );
  if (privateDemoActive) {
    const privateDemoActivity = privateDemoActivities[0];
    check(
      privateDemoAuthorization?.activity_id === "DEMO-ACT-001" &&
        privateDemoAuthorization.execution_class ===
          "solo_d1_private_demo" &&
        privateDemoAuthorization.runtime_egress === "deny_all" &&
        privateDemoAuthorization.persistence === "deny_all" &&
        privateDemoAuthorization.permissions.length === 0,
      "private-demo Android overlay has its exact deny-all authorization",
    );
    check(
      privateDemo.amendment_state === "DONE_EVIDENCED" &&
        ["IN_PROGRESS", "DONE_EVIDENCED"].includes(
          privateDemoActivity.status,
        ) &&
        privateDemoActivity.permissions.length === 0 &&
        privateDemoActivity.runtime_egress === "deny_all" &&
        privateDemoActivity.persistence === "deny_all" &&
        privateDemoActivity.release_eligible === false,
      "only the exact private-demo activity can extend the Android source set",
    );
  }
  if (activityActive) {
    check(
      activity?.prototype_activity_id === "PROTO-ACT-001" &&
        ["in_progress", "done_evidenced"].includes(activity.status),
      "only PROTO-ACT-001 in an exact active or evidenced state replaces the Android marker",
    );
    check(
      sameSet(activity.data_classes, ["D0"]),
      "prototype activity remains D0-only",
    );
    check(
      Array.isArray(activity.permissions) && activity.permissions.length === 0,
      "prototype activity retains zero permissions",
    );
    check(
      activity.runtime_egress === "deny_all",
      "prototype activity retains deny-all runtime networking",
    );
    check(
      activity.canonical_packets_completed.length === 0 &&
        activity.gates_satisfied.length === 0,
      "prototype activity claims no canonical completion or gate",
    );
  }

  const entryByPath = new Map(entries.map((entry) => [entry.path, entry]));
  check(entryByPath.size === entries.length, "foundation paths are unique");
  const requiredMarkers = new Set(fnd001Markers);
  if (activityActive) requiredMarkers.delete(androidStructuralMarker);

  for (const marker of requiredMarkers) {
    check(entryByPath.has(marker), `required structural marker exists: ${marker}`);
    check(
      entryByPath.get(marker).size === 0,
      `required structural marker is zero bytes: ${marker}`,
    );
  }
  if (activityActive) {
    check(
      !entryByPath.has(androidStructuralMarker),
      "authorized PROTO-ACT-001 lifecycle removes the Android structural marker",
    );
  } else {
    check(
      entryByPath.has(androidStructuralMarker),
      "pre-start lifecycle retains the Android structural marker",
    );
  }

  for (const marker of fnd001Markers) {
    if (entryByPath.has(marker)) {
      check(
        entryByPath.get(marker).size === 0,
        `every retained structural marker is zero bytes: ${marker}`,
      );
    }
  }

  const patternMatches = (path, pattern) =>
    pattern.endsWith("/**")
      ? path.startsWith(pattern.slice(0, -2))
      : path === pattern;
  const androidFiles = entries
    .map(({ path }) => path)
    .filter(
      (path) =>
        path.startsWith("apps/android/") && path !== androidStructuralMarker,
    );
  if (!activityActive) {
    check(
      androidFiles.length === 0,
      "Android source is absent before PROTO-ACT-001 starts",
    );
  } else {
    for (const path of androidFiles) {
      check(
        [
          ...activityAuthorization.allowed_paths,
          ...(privateDemoActive ? privateDemoAuthorization.allowed_paths : []),
          ...successorAndroidPaths,
        ].some((pattern) => patternMatches(path, pattern)),
        `Android file is exactly PROTO-ACT-001 or active DEMO-ACT-001 authorized: ${path}`,
      );
    }
  }
  check(
    entries.filter((entry) =>
      entry.path.startsWith("legal/approved-notices/"),
    ).length === 1 &&
      entryByPath.has("legal/approved-notices/.gitkeep"),
    "legal/approved-notices contains only its structural marker",
  );
}

function runStructuralMarkerFixtures() {
  let positiveCases = 0;
  let negativeCases = 0;
  let mutationCases = 0;
  const policy = json("qa/governance/prototype-policy.json");
  const activityAuthorization = policy.activity_authorizations.find(
    ({ prototype_activity_id: id }) => id === "PROTO-ACT-001",
  );
  const privateDemoAuthorization =
    policy.private_demo_activity_authorizations.find(
      ({ activity_id: id }) => id === "DEMO-ACT-001",
    );
  const preStartLane = {
    activity_count: 0,
    activities: [],
    pilot_eligible: false,
    production_eligible: false,
    release_eligible: false,
  };
  const activity = (status) => ({
    prototype_activity_id: "PROTO-ACT-001",
    status,
    data_classes: ["D0"],
    permissions: [],
    runtime_egress: "deny_all",
    canonical_packets_completed: [],
    gates_satisfied: [],
  });
  const activeLane = (status) => ({
    ...preStartLane,
    activity_count: 1,
    activities: [activity(status)],
  });
  const markerEntries = (includeAndroid = true) =>
    [...fnd001Markers]
      .filter((path) => includeAndroid || path !== androidStructuralMarker)
      .map((path) => ({ path, size: 0 }));
  const androidSource = {
    path: "apps/android/src/main/AndroidManifest.xml",
    size: 1,
  };
  const activeEntries = () => [...markerEntries(false), androidSource];
  const validate = (lane, entries, authorization = activityAuthorization) =>
    validateStructuralMarkerLifecycle({
      lane,
      entries,
      activityAuthorization: authorization,
      privateDemoAuthorization,
    });
  const positive = (name, action) => {
    action();
    check(true, `structural-marker positive fixture passes: ${name}`);
    positiveCases += 1;
  };
  const reject = (name, action, mutation = false) => {
    let rejected = false;
    try {
      action();
    } catch {
      rejected = true;
    }
    check(
      rejected,
      `${mutation ? "mutation" : "negative"} fixture is rejected: ${name}`,
    );
    if (mutation) mutationCases += 1;
    else negativeCases += 1;
  };

  positive("pre-start marker state", () =>
    validate(preStartLane, markerEntries()),
  );
  positive("authorized IN_PROGRESS marker state", () =>
    validate(activeLane("in_progress"), activeEntries()),
  );
  positive("authorized DONE_EVIDENCED marker state", () =>
    validate(activeLane("done_evidenced"), activeEntries()),
  );
  const privateDemoLane = {
    ...activeLane("done_evidenced"),
    private_demo: {
      amendment_state: "DONE_EVIDENCED",
      activity_count: 1,
      activities: [
        {
          activity_id: "DEMO-ACT-001",
          status: "IN_PROGRESS",
          permissions: [],
          runtime_egress: "deny_all",
          persistence: "deny_all",
          release_eligible: false,
        },
      ],
    },
  };
  positive("authorized D1 demo Android overlay", () =>
    validate(privateDemoLane, [
      ...activeEntries(),
      {
        path: "apps/android/src/main/assets/private-demo-content.json",
        size: 1,
      },
    ]),
  );

  reject("Android marker deleted before activity start", () =>
    validate(preStartLane, markerEntries(false)),
  );
  reject("Android marker retained beside source", () =>
    validate(activeLane("in_progress"), [...markerEntries(), androidSource]),
  );
  reject("non-Android FND-001 marker deleted", () =>
    validate(
      activeLane("in_progress"),
      activeEntries().filter((entry) => entry.path !== "apps/pwa/.gitkeep"),
    ),
  );
  reject("unauthorized Android file", () =>
    validate(activeLane("in_progress"), [
      ...markerEntries(false),
      { path: "apps/android/Unauthorized.java", size: 1 },
    ]),
  );
  reject("D1 asset without active private-demo activity", () =>
    validate(activeLane("done_evidenced"), [
      ...activeEntries(),
      {
        path: "apps/android/src/main/assets/private-demo-content.json",
        size: 1,
      },
    ]),
  );
  reject("second activity", () =>
    validate(
      {
        ...activeLane("in_progress"),
        activity_count: 2,
        activities: [activity("in_progress"), activity("in_progress")],
      },
      activeEntries(),
    ),
  );
  reject("production eligibility", () =>
    validate(
      { ...activeLane("in_progress"), production_eligible: true },
      activeEntries(),
    ),
  );
  reject("release eligibility", () =>
    validate(
      { ...activeLane("in_progress"), release_eligible: true },
      activeEntries(),
    ),
  );
  reject("legal content sibling", () =>
    validate(activeLane("in_progress"), [
      ...activeEntries(),
      { path: "legal/approved-notices/notice.md", size: 1 },
    ]),
  );
  reject("non-D0 data", () =>
    validate(
      {
        ...activeLane("in_progress"),
        activities: [{ ...activity("in_progress"), data_classes: ["D1"] }],
      },
      activeEntries(),
    ),
  );
  reject("Android permission", () =>
    validate(
      {
        ...activeLane("in_progress"),
        activities: [
          {
            ...activity("in_progress"),
            permissions: ["android.permission.INTERNET"],
          },
        ],
      },
      activeEntries(),
    ),
  );
  reject("runtime networking", () =>
    validate(
      {
        ...activeLane("in_progress"),
        activities: [
          { ...activity("in_progress"), runtime_egress: "internet" },
        ],
      },
      activeEntries(),
    ),
  );

  reject(
    "one-byte marker mutation",
    () =>
      validate(
        activeLane("in_progress"),
        activeEntries().map((entry) =>
          entry.path === "apps/pwa/.gitkeep" ? { ...entry, size: 1 } : entry,
        ),
      ),
    true,
  );
  reject(
    "one-byte feature-capacity mutation",
    () =>
      validate(activeLane("in_progress"), activeEntries(), {
        ...activityAuthorization,
        capacity: {
          ...activityAuthorization.capacity,
          max_features: 1,
        },
      }),
    true,
  );
  reject(
    "one-byte activity-count mutation",
    () =>
      validate(
        { ...activeLane("in_progress"), activity_count: 2 },
        activeEntries(),
      ),
    true,
  );
  reject(
    "one-byte Android allowlist path mutation",
    () =>
      validate(activeLane("in_progress"), [
        ...markerEntries(false),
        { path: "apps/android/src/main/XndroidManifest.xml", size: 1 },
      ]),
    true,
  );
  reject(
    "one-byte private-demo permission mutation",
    () => {
      const mutated = structuredClone(privateDemoLane);
      mutated.private_demo.activities[0].permissions = [
        "android.permission.INTERNET",
      ];
      validate(mutated, [
        ...activeEntries(),
        {
          path: "apps/android/src/main/assets/private-demo-content.json",
          size: 1,
        },
      ]);
    },
    true,
  );

  console.log(
    `PASS structural-marker repair fixtures: ${positiveCases} positive; ${negativeCases} negative; ${mutationCases} mutation; 0 skipped; 0 quarantined.`,
  );
}

if (structuralMarkerFixtures) {
  runStructuralMarkerFixtures();
  process.exit(0);
}

function validatePrototypeActivityChangedPaths() {
  const policy = json("qa/governance/prototype-policy.json");
  const authorization = policy.activity_authorizations.find(
    ({ prototype_activity_id: id }) => id === "PROTO-ACT-001",
  );
  const changedPaths = git(["diff", "--name-only", "origin/main..HEAD"])
    .trim()
    .split(/\r?\n/u)
    .filter(Boolean)
    .map((path) => path.replaceAll("\\", "/"));
  const patternMatches = (path, pattern) =>
    pattern.endsWith("/**")
      ? path.startsWith(pattern.slice(0, -2))
      : path === pattern;
  for (const path of changedPaths) {
    const allowed =
      currentBranch === prototypeActivityRepairBranch
        ? path.startsWith("tools/") ||
          path.startsWith("qa/evidence/PROTO-ACT-001/")
        : authorization.allowed_paths.some((pattern) =>
            patternMatches(path, pattern),
          );
    check(
      allowed,
      `prototype activity branch changed only an exact allowed path: ${path}`,
    );
    check(
      !path.startsWith("docs/spec/"),
      `prototype activity did not modify docs/spec: ${path}`,
    );
    check(
      !path.startsWith(".github/workflows/"),
      `prototype activity did not add a workflow: ${path}`,
    );
    check(
      !path.startsWith("infra/terraform/production/"),
      `prototype activity did not add production infrastructure: ${path}`,
    );
  }
  return changedPaths.length;
}

function validatePrivateDemoActivityChangedPaths() {
  const policy = json("qa/governance/prototype-policy.json");
  const authorization = policy.private_demo_activity_authorizations.find(
    ({ activity_id: id }) => id === "DEMO-ACT-001",
  );
  const changedPaths = git(["diff", "--name-only", "origin/main..HEAD"])
    .trim()
    .split(/\r?\n/u)
    .filter(Boolean)
    .map((path) => path.replaceAll("\\", "/"));
  const patternMatches = (path, pattern) =>
    pattern.endsWith("/**")
      ? path.startsWith(pattern.slice(0, -2))
      : path === pattern;
  for (const path of changedPaths) {
    const allowed =
      privateNotebookBranches.has(currentBranch)
          ? [
            ...privateNotebookAllowedPaths,
            ...(audioLabBranches.has(currentBranch) ? audioLabAdditionalPaths : []),
            ...(visibleAudioContinuityBranches.has(currentBranch)
              ? [
                  "tools/compliance/verify-compliance.mjs",
                  "tools/fnd/verify-fnd002.mjs",
                ]
              : []),
          ].some((pattern) =>
            patternMatches(path, pattern),
          )
      : currentBranch === "demo/DEMO-ACT-001-post-merge-repair"
        ? [
            "tools/prototype/verify-private-demo-lane.mjs",
            "tools/prototype/verify-demo-act-001.mjs",
            "qa/evidence/DEMO-ACT-001/**",
            "qa/manifest.yaml",
          ].some((pattern) => patternMatches(path, pattern))
        : authorization.allowed_paths.some((pattern) =>
            patternMatches(path, pattern),
          );
    check(
      allowed,
      `private-demo activity branch changed only an exact allowed path: ${path}`,
    );
    check(!path.startsWith("docs/spec/"), `private demo did not modify docs/spec: ${path}`);
    check(!path.startsWith(".github/workflows/"), `private demo did not add a workflow: ${path}`);
    check(!path.startsWith("release/"), `private demo did not add a release artifact: ${path}`);
    check(!path.startsWith("legal/approved-notices/"), `private demo did not claim approved legal content: ${path}`);
  }
  return changedPaths.length;
}

check(existsSync(join(root, ".git")), "repository is initialized");
const buildState = json("compliance/build-state.yaml");
const fnd001 = buildState.work_packets["FND-001"];
const fnd002 = buildState.work_packets["FND-002"];
const fnd005 = buildState.work_packets["FND-005"];
const fnd006 = buildState.work_packets["FND-006"];
const fnd009 = buildState.work_packets["FND-009"];
const fnd011 = buildState.work_packets["FND-011"];
const currentBranch = git(["branch", "--show-current"]).trim();
const coverageExpansionOnMain =
  currentBranch === "main" &&
  text("apps/android/build.gradle.kts").includes("versionCode = 13") &&
  text("apps/android/build.gradle.kts").includes(
    'versionName = "0.11.0-coverage-expansion"',
  ) &&
  json("docs/product/use-case-coverage-source.json").schema_version === 2 &&
  json("docs/product/use-case-coverage-source.json").cards.length === 108 &&
  json("apps/android/src/main/assets/coverage-scale-cards.json").encounter_results.length === 108 &&
  json("docs/product/use-case-catalogue-v1.json").use_cases.length === 3000 &&
  json("docs/product/use-case-catalogue-v1.json").counts.total_active_cards === 120;
const incidentActionHubOnMain =
  currentBranch === "main" &&
  text("apps/android/build.gradle.kts").includes("versionCode = 14") &&
  text("apps/android/build.gradle.kts").includes(
    'versionName = "0.12.0-incident-action-hub"',
  ) &&
  json("docs/product/use-case-coverage-source.json").schema_version === 2 &&
  json("docs/product/use-case-coverage-source.json").cards.length === 108 &&
  json("apps/android/src/main/assets/coverage-scale-cards.json").encounter_results.length === 108 &&
  json("docs/product/use-case-catalogue-v1.json").use_cases.length === 3000 &&
  json("docs/product/use-case-catalogue-v1.json").counts.total_active_cards === 120;
const rapidNavigatorOnMain =
  currentBranch === "main" &&
  text("apps/android/build.gradle.kts").includes("versionCode = 15") &&
  text("apps/android/build.gradle.kts").includes(
    'versionName = "0.13.0-rapid-situation-navigator"',
  ) &&
  json("docs/product/use-case-coverage-source.json").schema_version === 2 &&
  json("docs/product/use-case-coverage-source.json").cards.length === 108 &&
  json("apps/android/src/main/assets/coverage-scale-cards.json").encounter_results.length === 108 &&
  json("docs/product/use-case-catalogue-v1.json").use_cases.length === 3000 &&
  json("docs/product/use-case-catalogue-v1.json").counts.total_active_cards === 120;
const expandedRapidRoutesOnMain =
  currentBranch === "main" &&
  text("apps/android/build.gradle.kts").includes("versionCode = 16") &&
  text("apps/android/build.gradle.kts").includes(
    'versionName = "0.14.0-expanded-rapid-routes"',
  ) &&
  json("docs/product/use-case-coverage-source.json").schema_version === 2 &&
  json("docs/product/use-case-coverage-source.json").cards.length === 108 &&
  json("apps/android/src/main/assets/coverage-scale-cards.json").encounter_results.length === 108 &&
  json("docs/product/use-case-catalogue-v1.json").use_cases.length === 3000 &&
  json("docs/product/use-case-catalogue-v1.json").counts.total_active_cards === 120;
const universalSituationFinderOnMain =
  currentBranch === "main" &&
  text("apps/android/build.gradle.kts").includes("versionCode = 17") &&
  text("apps/android/build.gradle.kts").includes(
    'versionName = "0.15.0-universal-situation-finder"',
  ) &&
  json("docs/product/use-case-coverage-source.json").schema_version === 2 &&
  json("docs/product/use-case-coverage-source.json").cards.length === 108 &&
  json("apps/android/src/main/assets/coverage-scale-cards.json").encounter_results.length === 108 &&
  json("docs/product/use-case-catalogue-v1.json").use_cases.length === 3000 &&
  json("docs/product/use-case-catalogue-v1.json").counts.total_active_cards === 120;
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
  coverageExpansionOnMain ||
  incidentActionHubOnMain ||
  rapidNavigatorOnMain ||
  expandedRapidRoutesOnMain ||
  universalSituationFinderOnMain ||
  guidanceLibrary500OnMain ||
  incidentEvidencePackOnMain ||
  foregroundCaptureOnMain ||
  visibleAudioContinuityOnMain ||
  savedMediaReviewOnMain ||
  visibleVideoCaptureReviewOnMain;
const clean = git(["status", "--porcelain"]).trim() === "";
const mainSynchronized =
  currentBranch === "main" &&
  git(["rev-parse", "HEAD"]).trim() === git(["rev-parse", "origin/main"]).trim();
const originMainAncestor = gitSucceeds([
  "merge-base",
  "--is-ancestor",
  "origin/main",
  "HEAD",
]);
const nodeRemediationException = json("compliance/exceptions.yaml").exceptions.find(
  ({ exception_id: id }) => id === "NODE-2026-07-PENDING-SECURITY-001",
);
const nodeRemediationActive =
  currentBranch === primaryFnd002Branch &&
  originMainAncestor &&
  clean &&
  fnd002?.state === "DONE_EVIDENCED" &&
  fnd002.owner === principalId &&
  fnd002.branch === null &&
  nodeRemediationException?.state === "CLOSED_REMEDIATED" &&
  json("package.json").engines.node === "22.23.2";
const activeFnd002 =
  fnd002?.state === "IN_PROGRESS" &&
  fnd002.owner === principalId &&
  fnd002Branches.has(fnd002.branch) &&
  currentBranch === fnd002.branch;
const stagedFnd002Finalization =
  fnd002?.state === "DONE_EVIDENCED" &&
  fnd002.owner === principalId &&
  fnd002.branch === null &&
  currentBranch === finalFnd002Branch;
const activeFnd009 =
  fnd009?.state === "IN_PROGRESS" &&
  fnd009.owner === principalId &&
  fnd009Branches.has(fnd009.branch) &&
  currentBranch === fnd009.branch;
const stagedFnd009Finalization =
  fnd009?.state === "DONE_EVIDENCED" &&
  fnd009.owner === principalId &&
  fnd009.branch === null &&
  currentBranch === finalFnd009Branch;
const activeFnd011 =
  fnd011?.state === "IN_PROGRESS" &&
  fnd011.owner === principalId &&
  fnd011Branches.has(fnd011.branch) &&
  currentBranch === fnd011.branch;
const stagedFnd011Finalization =
  fnd011?.state === "DONE_EVIDENCED" &&
  fnd011.owner === principalId &&
  fnd011.branch === null &&
  currentBranch === finalFnd011Branch;
const activePrototypeGovernance =
  prototypeGovernanceBranches.has(currentBranch) &&
  originMainAncestor &&
  clean;
const prototypeLane = json("compliance/prototype-lane.yaml");
const prototypePolicyState = json("qa/governance/prototype-policy.json");
const prototypeActivity = prototypeLane.activities.find(
  ({ prototype_activity_id: id }) => id === "PROTO-ACT-001",
);
const activePrototypeActivity =
  prototypeActivityBranches.has(currentBranch) &&
  originMainAncestor &&
  clean &&
  prototypeLane.activity_count === 1 &&
  prototypeLane.activities.length === 1 &&
  Boolean(prototypeActivity) &&
  ((currentBranch === prototypeActivityImplementationBranch &&
    prototypeActivity.status === "in_progress" &&
    prototypeActivity.branch === prototypeActivityImplementationBranch) ||
    (currentBranch === prototypeActivityEvidenceBranch &&
      prototypeActivity.status === "in_progress" &&
      prototypeActivity.branch === prototypeActivityEvidenceBranch) ||
    ([prototypeActivityFinalStateBranch, prototypeActivityRepairBranch, prototypeSimulatedMainBranch].includes(
      currentBranch,
    ) &&
      prototypeActivity.status === "done_evidenced" &&
      prototypeActivity.branch === null));
const activePrototypeEnablementSimulation =
  currentBranch === prototypeSimulatedMainBranch &&
  originMainAncestor &&
  clean &&
  prototypeLane.activity_count === 0 &&
  prototypeLane.activities.length === 0 &&
  prototypePolicyState.execution_enablement.state === "DONE_EVIDENCED";
const privateDemoActivity = prototypeLane.private_demo?.activities?.find(
  ({ activity_id: id }) => id === "DEMO-ACT-001",
);
const privateDemoAuthorization =
  prototypePolicyState.private_demo_activity_authorizations?.find(
    ({ activity_id: id }) => id === "DEMO-ACT-001",
  );
const activePrivateDemoActivity =
  privateDemoActivityBranches.has(currentBranch) &&
  originMainAncestor &&
  clean &&
  prototypePolicyState.private_demo_amendment.state === "DONE_EVIDENCED" &&
  prototypeLane.private_demo?.activity_count === 1 &&
  prototypeLane.private_demo?.activities?.length === 1 &&
  Boolean(privateDemoActivity) &&
  ((currentBranch === "demo/DEMO-ACT-001-implementation" &&
    privateDemoActivity.status === "IN_PROGRESS" &&
    privateDemoActivity.branch === currentBranch) ||
    (currentBranch === "demo/DEMO-ACT-001-evidence" &&
      privateDemoActivity.status === "IN_PROGRESS" &&
      privateDemoActivity.branch === currentBranch) ||
    ([
      "demo/DEMO-ACT-001-final-state",
      "demo/DEMO-ACT-001-post-merge-repair",
      "simulated/DEMO-ACT-001-main",
    ].includes(currentBranch) &&
      privateDemoActivity.status === "DONE_EVIDENCED" &&
      privateDemoActivity.branch === null) ||
    (privateNotebookBranches.has(currentBranch) &&
      privateDemoActivity.status === "IN_PROGRESS" &&
      privateDemoActivity.branch === "demo/DEMO-ACT-001-implementation"));
if (activePrototypeGovernance) {
  validatePrototypeGovernanceChangedPaths();
}
if (activePrototypeActivity) {
  validatePrototypeActivityChangedPaths();
}
if (activePrototypeEnablementSimulation) {
  validatePrototypeGovernanceChangedPaths();
}
if (activePrivateDemoActivity) {
  validatePrivateDemoActivityChangedPaths();
}
if (nodeRemediationActive) {
  validateNodeRemediationChangedPaths();
}

check(fnd001 !== undefined, "FND-001 lifecycle record exists");
check(
  fnd001.state === "DONE_EVIDENCED",
  "FND-001 remains DONE_EVIDENCED before FND-005",
);
check(fnd001.owner === principalId, "DONE_EVIDENCED FND-001 owner is exact");
check(fnd001.branch === null, "DONE_EVIDENCED FND-001 branch is null");
check(
  fnd001.evidence.some((value) =>
    /^https:\/\/github\.com\/mohsinfd\/nyaya-saathi\/pull\/[0-9]+$/.test(value),
  ),
  "FND-001 retains a merged pull request",
);
check(
  fnd001.evidence.some((value) => /^git:[0-9a-f]{40}#main$/.test(value)),
  "FND-001 retains a merge commit",
);
check(
  fnd001.evidence.some((value) =>
    /^sha256:[0-9a-f]{64}#qa\/evidence\/FND-001\/verification\.json$/.test(
      value,
    ),
  ),
  "FND-001 retains verification evidence",
);

check(fnd002 !== undefined, "FND-002 lifecycle record exists");
check(
  fnd002.dependencies.length === 1 && fnd002.dependencies[0] === "FND-001",
  "FND-002 records its exact dependency",
);
if (fnd002.state === "IN_PROGRESS") {
  check(fnd002.owner === principalId, "IN_PROGRESS FND-002 owner is exact");
  check(
    fnd002Branches.has(fnd002.branch),
    "IN_PROGRESS FND-002 uses one exact authorized branch",
  );
  check(
    currentBranch === fnd002.branch,
    "current branch equals the recorded FND-002 branch",
  );
  check(originMainAncestor, "origin/main is an ancestor of the FND-002 branch");
  check(clean, "IN_PROGRESS FND-002 worktree is clean");
  validateFnd002ChangedPaths();
} else if (fnd002.state === "DONE_EVIDENCED") {
  check(fnd002.owner === principalId, "DONE_EVIDENCED FND-002 owner is exact");
  check(fnd002.branch === null, "DONE_EVIDENCED FND-002 branch is null");
  check(
    mainSynchronized ||
      stagedFnd002Finalization ||
      activePrototypeGovernance ||
      activePrototypeActivity ||
      activePrototypeEnablementSimulation ||
      activePrivateDemoActivity ||
      nodeRemediationActive,
    "DONE_EVIDENCED FND-002 is synchronized main or its exact final-state branch",
  );
  if (stagedFnd002Finalization) {
    check(originMainAncestor, "FND-002 final-state branch descends from origin/main");
    check(clean, "FND-002 final-state branch is clean");
    validateFnd002ChangedPaths();
  }
  check(
    fnd002.evidence.some((value) =>
      /^https:\/\/github\.com\/mohsinfd\/nyaya-saathi\/pull\/[0-9]+$/u.test(value),
    ),
    "DONE_EVIDENCED FND-002 records a merged pull request",
  );
  check(
    fnd002.evidence.some((value) => /^git:[0-9a-f]{40}#main$/u.test(value)),
    "DONE_EVIDENCED FND-002 records a merge commit",
  );
  check(
    fnd002.evidence.some((value) =>
      /^sha256:[0-9a-f]{64}#qa\/evidence\/FND-002\/verification\.json$/u.test(
        value,
      ),
    ),
    "DONE_EVIDENCED FND-002 records verification evidence",
  );
} else {
  check(false, `unsupported FND-002 lifecycle state: ${fnd002.state}`);
}

check(fnd005 !== undefined, "FND-005 lifecycle record exists");
if (fnd005.state === "READY") {
  check(fnd005.owner === null, "READY FND-005 owner is null");
  check(fnd005.branch === null, "READY FND-005 branch is null");
  check(currentBranch === "main", "READY FND-005 verification runs on main");
  check(mainSynchronized, "READY FND-005 main equals origin/main");
} else if (fnd005.state === "IN_PROGRESS") {
  check(
    fnd005.owner === principalId,
    "IN_PROGRESS FND-005 uses the exact assigned principal",
  );
  check(
    fnd005Branches.has(fnd005.branch),
    "IN_PROGRESS FND-005 uses one exact authorized branch",
  );
  check(
    currentBranch === fnd005.branch,
    "current branch equals the recorded FND-005 branch",
  );
  check(
    originMainAncestor,
    "origin/main is an ancestor of the FND-005 branch",
  );

  const changedPaths = git(["diff", "--name-only", "origin/main..HEAD"])
    .trim()
    .split(/\r?\n/)
    .filter(Boolean)
    .map((path) => path.replaceAll("\\", "/"));
  for (const path of changedPaths) {
    const allowed =
      fnd005AllowedExactPaths.has(path) ||
      path.startsWith("qa/evidence/FND-005/") ||
      path.startsWith("tools/qa/");
    check(allowed, `FND-005 branch changed only an allowed path: ${path}`);
    check(!path.startsWith("docs/spec/"), `FND-005 did not modify docs/spec: ${path}`);
    check(
      !path.startsWith(".github/workflows/"),
      `FND-005 did not add a workflow: ${path}`,
    );
    check(
      !/\.(kt|tsx|ts)$/i.test(path),
      `FND-005 did not add application source: ${path}`,
    );
    check(
      !/(^|\/)(package\.json|pnpm-lock\.yaml)$/.test(path),
      `FND-005 did not add a dependency manifest: ${path}`,
    );
    check(
      !/^(apps|services|packages|infra|legal)\//.test(path),
      `FND-005 did not add feature, infrastructure, or legal content: ${path}`,
    );
  }
} else if (fnd005.state === "DONE_EVIDENCED") {
  check(fnd005.owner === principalId, "DONE_EVIDENCED FND-005 owner is exact");
  check(fnd005.branch === null, "DONE_EVIDENCED FND-005 branch is null");
  if (activeFnd002 || stagedFnd002Finalization || nodeRemediationActive) {
    check(
      currentBranch ===
        (stagedFnd002Finalization
          ? finalFnd002Branch
          : nodeRemediationActive
            ? primaryFnd002Branch
            : fnd002.branch),
      "DONE_EVIDENCED FND-005 permits the exact active FND-002 branch",
    );
    check(
      originMainAncestor,
      "origin/main is an ancestor of the downstream FND-002 branch",
    );
  } else if (activeFnd011 || stagedFnd011Finalization) {
    check(
      currentBranch ===
        (stagedFnd011Finalization ? finalFnd011Branch : fnd011.branch),
      "DONE_EVIDENCED FND-005 permits the exact active FND-011 branch",
    );
    check(
      originMainAncestor,
      "origin/main is an ancestor of the downstream FND-011 branch",
    );
  } else if (activeFnd009 || stagedFnd009Finalization) {
    check(
      currentBranch ===
        (stagedFnd009Finalization ? finalFnd009Branch : fnd009.branch),
      "DONE_EVIDENCED FND-005 permits the exact active FND-009 branch",
    );
    check(
      originMainAncestor,
      "origin/main is an ancestor of the downstream FND-009 branch",
    );
  } else if (
    fnd006?.state === "IN_PROGRESS" ||
    (fnd006?.state === "DONE_EVIDENCED" &&
      fnd006.owner === principalId &&
      fnd006.branch === null &&
      currentBranch === evidenceFnd006Branch)
  ) {
    check(
      (fnd006.state === "IN_PROGRESS" &&
        fnd006Branches.has(fnd006.branch) &&
        currentBranch === fnd006.branch) ||
        (fnd006.state === "DONE_EVIDENCED" &&
          currentBranch === evidenceFnd006Branch),
      "DONE_EVIDENCED FND-005 permits only exact FND-006 work or finalization",
    );
    check(
      originMainAncestor,
      "origin/main is an ancestor of the downstream FND-006 branch",
    );
  } else if (
    activePrototypeGovernance ||
    activePrototypeActivity ||
    activePrototypeEnablementSimulation ||
    activePrivateDemoActivity
  ) {
    check(
      prototypeGovernanceBranches.has(currentBranch) ||
        prototypeActivityBranches.has(currentBranch) ||
        activePrototypeEnablementSimulation ||
        privateDemoActivityBranches.has(currentBranch),
      "DONE_EVIDENCED FND-005 permits only an exact prototype lifecycle branch",
    );
    check(
      originMainAncestor,
      "prototype-governance branch descends from origin/main",
    );
  } else {
    check(currentBranch === "main", "DONE_EVIDENCED verification runs on main");
    check(mainSynchronized, "DONE_EVIDENCED main equals origin/main");
  }
  check(
    fnd005.evidence.some((value) =>
      /^https:\/\/github\.com\/mohsinfd\/nyaya-saathi\/pull\/[0-9]+$/.test(value),
    ),
    "DONE_EVIDENCED FND-005 records a merged pull request",
  );
  check(
    fnd005.evidence.some((value) => /^git:[0-9a-f]{40}#main$/.test(value)),
    "DONE_EVIDENCED FND-005 records a merge commit",
  );
  check(
    fnd005.evidence.some((value) =>
      /^sha256:[0-9a-f]{64}#qa\/evidence\/FND-005\/verification\.json$/.test(
        value,
      ),
    ),
    "DONE_EVIDENCED FND-005 records verification evidence",
  );
} else {
  check(false, `unsupported FND-005 lifecycle state: ${fnd005.state}`);
}
check(
  git(["config", "--get", "core.autocrlf"]).trim() === "false",
  "repository disables line-ending conversion",
);

check(fnd006 !== undefined, "FND-006 lifecycle record exists");
check(
  fnd006.dependencies.includes("FND-005") &&
    fnd006.dependencies.includes("GATE-BASELINE-001"),
  "FND-006 records its exact dependencies",
);
if (fnd006.state === "READY") {
  check(fnd006.owner === null, "READY FND-006 owner is null");
  check(fnd006.branch === null, "READY FND-006 branch is null");
  check(mainSynchronized, "READY FND-006 is synchronized main");
} else if (fnd006.state === "IN_PROGRESS") {
  check(
    fnd006.owner === principalId,
    "IN_PROGRESS FND-006 uses the exact assigned principal",
  );
  check(
    fnd006Branches.has(fnd006.branch),
    "IN_PROGRESS FND-006 uses one exact authorized branch",
  );
  check(
    currentBranch === fnd006.branch,
    "current branch equals the recorded FND-006 branch",
  );
  check(
    originMainAncestor,
    "origin/main is an ancestor of the FND-006 branch",
  );
  validateFnd006ChangedPaths();
} else if (fnd006.state === "DONE_EVIDENCED") {
  const stagedFinalization =
    currentBranch === evidenceFnd006Branch && originMainAncestor && clean;
  check(fnd006.owner === principalId, "DONE_EVIDENCED FND-006 owner is exact");
  check(fnd006.branch === null, "DONE_EVIDENCED FND-006 branch is null");
  check(
    mainSynchronized ||
      stagedFinalization ||
      activeFnd002 ||
      stagedFnd002Finalization ||
      activeFnd009 ||
      stagedFnd009Finalization ||
      activeFnd011 ||
      stagedFnd011Finalization ||
      activePrototypeGovernance ||
      activePrototypeActivity ||
      activePrototypeEnablementSimulation ||
      activePrivateDemoActivity ||
      nodeRemediationActive,
    "DONE_EVIDENCED FND-006 is synchronized main or an exact staged/downstream foundation branch",
  );
  if (stagedFinalization) validateFnd006ChangedPaths();
  check(
    fnd006.evidence.some((value) =>
      /^https:\/\/github\.com\/mohsinfd\/nyaya-saathi\/pull\/[0-9]+$/.test(value),
    ),
    "DONE_EVIDENCED FND-006 records a merged pull request",
  );
  check(
    fnd006.evidence.some((value) => /^git:[0-9a-f]{40}#main$/.test(value)),
    "DONE_EVIDENCED FND-006 records a merge commit",
  );
  check(
    fnd006.evidence.includes(
      `sha256:${sha256(
        read("qa/evidence/FND-006/verification.json"),
      )}#qa/evidence/FND-006/verification.json`,
    ),
    "DONE_EVIDENCED FND-006 records the exact current verification hash",
  );
} else {
  check(false, `unsupported FND-006 lifecycle state: ${fnd006.state}`);
}

check(fnd009 !== undefined, "FND-009 lifecycle record exists");
check(
  fnd009.dependencies.length === 2 &&
    fnd009.dependencies.includes("FND-001") &&
    fnd009.dependencies.includes("GATE-BASELINE-001"),
  "FND-009 records its exact dependencies",
);
if (fnd009.state === "IN_PROGRESS") {
  check(
    fnd009.owner === principalId,
    "IN_PROGRESS FND-009 uses the exact assigned principal",
  );
  check(
    fnd009Branches.has(fnd009.branch),
    "IN_PROGRESS FND-009 uses one exact authorized branch",
  );
  check(
    currentBranch === fnd009.branch,
    "current branch equals the recorded FND-009 branch",
  );
  check(
    originMainAncestor,
    "origin/main is an ancestor of the FND-009 branch",
  );
  check(clean, "IN_PROGRESS FND-009 worktree is clean");
  validateFnd009ChangedPaths();
} else if (fnd009.state === "DONE_EVIDENCED") {
  check(fnd009.owner === principalId, "DONE_EVIDENCED FND-009 owner is exact");
  check(fnd009.branch === null, "DONE_EVIDENCED FND-009 branch is null");
  check(
    mainSynchronized ||
      activeFnd002 ||
      stagedFnd002Finalization ||
      stagedFnd009Finalization ||
      activeFnd011 ||
      stagedFnd011Finalization ||
      activePrototypeGovernance ||
      activePrototypeActivity ||
      activePrototypeEnablementSimulation ||
      activePrivateDemoActivity ||
      nodeRemediationActive,
    "DONE_EVIDENCED FND-009 is synchronized main, its exact final-state branch, or an exact downstream FND-011 branch",
  );
  if (stagedFnd009Finalization) {
    check(originMainAncestor, "FND-009 final-state branch descends from origin/main");
    check(clean, "FND-009 final-state branch is clean");
    validateFnd009ChangedPaths();
  }
  check(
    fnd009.evidence.some((value) =>
      /^https:\/\/github\.com\/mohsinfd\/nyaya-saathi\/pull\/[0-9]+$/.test(value),
    ),
    "DONE_EVIDENCED FND-009 records a merged pull request",
  );
  check(
    fnd009.evidence.some((value) => /^git:[0-9a-f]{40}#main$/.test(value)),
    "DONE_EVIDENCED FND-009 records a merge commit",
  );
  check(
    fnd009.evidence.some((value) =>
      /^sha256:[0-9a-f]{64}#qa\/evidence\/FND-009\/verification\.json$/.test(
        value,
      ),
    ),
    "DONE_EVIDENCED FND-009 records verification evidence",
  );
} else {
  check(false, `unsupported FND-009 lifecycle state: ${fnd009.state}`);
}

check(fnd011 !== undefined, "FND-011 lifecycle record exists");
check(
  fnd011.dependencies.length === 2 &&
    fnd011.dependencies.includes("FND-005") &&
    fnd011.dependencies.includes("GATE-BASELINE-001"),
  "FND-011 records its exact dependencies",
);
for (const requirement of [
  "FND-011",
  "G-11",
  "GATE-BASELINE-001",
  "WAVE-0-SOLO-PRIVATE-REPOSITORY-EXCEPTION-001",
]) {
  check(
    fnd011.requirement_ids.includes(requirement),
    `FND-011 cites required contract: ${requirement}`,
  );
}
check(
  fnd011.evidence.includes(exceptionId),
  "FND-011 cites the solo-private exception",
);
check(
  fnd011.evidence.includes("https://github.com/mohsinfd/nyaya-saathi/issues/20"),
  "FND-011 cites its bounded issue",
);
check(
  fnd011.evidence.some((value) =>
    /^sha256:[0-9a-f]{64}#qa\/evidence\/FND-011\/TASK-AUTHORIZATION\.md$/u.test(
      value,
    ),
  ),
  "FND-011 cites hashed task authorization",
);
if (fnd011.state === "READY") {
  check(fnd011.owner === null, "READY FND-011 owner is null");
  check(fnd011.branch === null, "READY FND-011 branch is null");
  check(currentBranch === "main", "READY FND-011 runs only on main");
  check(mainSynchronized, "READY FND-011 main is synchronized");
} else if (fnd011.state === "IN_PROGRESS") {
  check(fnd011.owner === principalId, "IN_PROGRESS FND-011 owner is exact");
  check(
    fnd011Branches.has(fnd011.branch),
    "IN_PROGRESS FND-011 uses one exact authorized branch",
  );
  check(
    currentBranch === fnd011.branch,
    "current branch equals the recorded FND-011 branch",
  );
  check(originMainAncestor, "origin/main is an ancestor of the FND-011 branch");
  check(clean, "IN_PROGRESS FND-011 worktree is clean");
  validateFnd011ChangedPaths();
} else if (fnd011.state === "DONE_EVIDENCED") {
  check(fnd011.owner === principalId, "DONE_EVIDENCED FND-011 owner is exact");
  check(fnd011.branch === null, "DONE_EVIDENCED FND-011 branch is null");
  check(
    mainSynchronized ||
      activeFnd002 ||
      stagedFnd002Finalization ||
      stagedFnd011Finalization ||
      activePrototypeGovernance ||
      activePrototypeActivity ||
      activePrototypeEnablementSimulation ||
      activePrivateDemoActivity ||
      nodeRemediationActive,
    "DONE_EVIDENCED FND-011 is synchronized main or its exact final-state branch",
  );
  if (stagedFnd011Finalization) {
    check(originMainAncestor, "FND-011 final-state branch descends from origin/main");
    check(clean, "FND-011 final-state branch is clean");
    validateFnd011ChangedPaths();
  }
  check(
    fnd011.evidence.some((value) =>
      /^https:\/\/github\.com\/mohsinfd\/nyaya-saathi\/pull\/[0-9]+$/u.test(value),
    ),
    "DONE_EVIDENCED FND-011 records a merged pull request",
  );
  check(
    fnd011.evidence.some((value) => /^git:[0-9a-f]{40}#main$/u.test(value)),
    "DONE_EVIDENCED FND-011 records a merge commit",
  );
  check(
    fnd011.evidence.some((value) =>
      /^sha256:[0-9a-f]{64}#qa\/evidence\/FND-011\/verification\.json$/u.test(
        value,
      ),
    ),
    "DONE_EVIDENCED FND-011 records verification evidence",
  );
} else {
  check(false, `unsupported FND-011 lifecycle state: ${fnd011.state}`);
}
if (requireClean) {
  check(clean, "working tree is clean");
}

const manifestBytes = read("docs/spec/SHA256SUMS.txt");
check(sha256(manifestBytes) === manifestHash, "manifest file hash matches approval");
const manifestLines = manifestBytes
  .toString("utf8")
  .trim()
  .split(/\r?\n/)
  .map((line) => {
    const match = /^([0-9a-f]{64})\s{2}(.+)$/.exec(line);
    check(match !== null, `valid manifest line: ${line}`);
    return { digest: match[1], name: match[2] };
  });
check(manifestLines.length === 14, "manifest contains 14 packet entries");
check(
  new Set(manifestLines.map(({ name }) => name)).size === 14,
  "manifest has no duplicate paths",
);

for (const { digest, name } of manifestLines) {
  const path = name === "AGENTS.md" ? "AGENTS.md" : `docs/spec/${name}`;
  check(existsSync(join(root, path)), `packet file exists: ${path}`);
  check(sha256(read(path)) === digest, `packet file digest matches: ${path}`);
}

check(
  text(".gitattributes").includes("docs/spec/* -text"),
  "specification files are exempt from line-ending normalization",
);

const approvalArtifact = read(
  "compliance/approvals/GATE-BASELINE-001-APPROVAL.md",
);
check(
  sha256(approvalArtifact) === approvalArtifactHash,
  "approval artifact digest matches the approval record",
);
const approvalText = approvalArtifact.toString("utf8");
for (const requiredText of [
  "This message is the human approval decision for GATE-BASELINE-001.",
  "acting as Project Owner and interim Product Lead",
  manifestHash,
  "695c601d8d527142af6a40b720de442bd0027924fb329ed6fd74724eb7ef0a08",
  "Do not begin Wave 1.",
]) {
  check(approvalText.includes(requiredText), `approval includes: ${requiredText}`);
}

const approvals = json("compliance/human-approvals.yaml");
check(approvals.schema_version === 2, "approval schema version is 2");
check(
  approvals.approvals.length === 2,
  "baseline and solo-D0 governance approvals are the exact live set",
);
const approval = approvals.approvals.find(
  ({ approval_id: id }) => id === approvalId,
);
check(Boolean(approval), "baseline approval remains present");
check(approval.approval_id === approvalId, "approval ID is stable");
check(approval.gate_id === "GATE-BASELINE-001", "approval targets baseline gate");
check(approval.decision === "approved", "baseline decision is approved");
check(approval.scope_hash === manifestHash, "approval scope is the packet manifest");
check(
  approval.evidence_sha256 === approvalArtifactHash,
  "approval evidence digest is exact",
);
check(approval.expires_at === null, "approval has no fixed expiry");
check(
  approval.review_trigger === "baseline_change",
  "approval review is triggered by a baseline change",
);

const evidenceMatch = /^git:([0-9a-f]{40})#(.+)$/.exec(approval.evidence_uri);
check(evidenceMatch !== null, "approval evidence URI is an immutable Git commit");
const [, evidenceCommit, evidencePath] = evidenceMatch;
git(["cat-file", "-e", `${evidenceCommit}:${evidencePath}`]);
git(["merge-base", "--is-ancestor", evidenceCommit, "HEAD"]);
const committedEvidence = git(
  ["show", `${evidenceCommit}:${evidencePath}`],
  "buffer",
);
check(
  sha256(committedEvidence) === approvalArtifactHash,
  "committed evidence bytes match the recorded digest",
);

const principals = json("compliance/principals.yaml");
check(principals.principals.length === 1, "one project principal is registered");
const principal = principals.principals[0];
check(principal.principal_id === principalId, "project principal UUID is stable");
check(
  /^[0-9a-f]{8}-[0-9a-f]{4}-7[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/.test(
    principal.principal_id,
  ),
  "project principal is UUIDv7",
);
const assignedRoles = new Set(
  principal.role_assignments.map(({ role }) => role),
);
check(assignedRoles.has("project_owner"), "project_owner role is assigned");
check(assignedRoles.has("product_lead"), "product_lead role is assigned");
check(
  approval.approvers.length === 2 &&
    approval.approvers.every(({ principal_id }) => principal_id === principalId),
  "both required approval roles use the stable principal",
);

const exceptionArtifactPath =
  "compliance/approvals/WAVE-0-SOLO-PRIVATE-REPOSITORY-EXCEPTION-001.md";
const exceptionArtifact = read(exceptionArtifactPath);
check(
  sha256(exceptionArtifact) === exceptionArtifactHash,
  "solo-private exception artifact digest matches",
);
const exceptionArtifactText = exceptionArtifact.toString("utf8");
for (const requiredText of [
  "Do not purchase GitHub Pro and do not make the repository public.",
  "Approve a temporary solo-private-repository exception",
  "No force-push, history rewriting or branch deletion on main.",
  "It does not permit FND-004",
  "2026-10-25T00:00:00Z",
  "Do not begin FND-001 in this task.",
]) {
  check(
    exceptionArtifactText.includes(requiredText),
    `exception approval includes: ${requiredText}`,
  );
}

const exceptionRegister = json("compliance/exceptions.yaml");
check(
  exceptionRegister.schema_version === 2 &&
    exceptionRegister.exceptions.length === 4,
  "exactly four separately typed governance exceptions exist",
);
const exception = exceptionRegister.exceptions.find(
  ({ exception_id: id }) => id === exceptionId,
);
const nodeException = exceptionRegister.exceptions.find(
  ({ exception_id: id }) => id === "NODE-2026-07-PENDING-SECURITY-001",
);
const nodeTool = json("config/toolchains/toolchain-manifest.json").tools.find(
  ({ id }) => id === "node",
);
const privateDemoException = exceptionRegister.exceptions.find(
  ({ exception_id: id }) =>
    id === "SOLO-D1-PRIVATE-DEMO-EXCEPTION-001",
);
check(
  nodeException?.state === "CLOSED_REMEDIATED" &&
    nodeException.boundaries.release_eligible === false &&
    nodeException.boundaries.security_approval_inferred === false &&
    nodeTool?.version === "22.23.2" &&
    nodeTool.exception_id === null &&
    nodeTool.signed_checksums_sha256 ===
      "cfcf12eb3146d641be185d08ca018166b98495b1d8e5f7f94ab77f9965b651d2",
  "Node security exception is remediated without granting release or security approval",
);
check(
  ["APPROVED_PENDING_EVIDENCE", "ACTIVE_EVIDENCED"].includes(
    privateDemoException?.state,
  ) &&
    privateDemoException.scope_hash ===
      "68cbb71d2119f48b138b3b7a6c8ab26c5c7dc4409d7164f216b0a15c0094fd83" &&
    privateDemoException.content_status ===
      "DRAFT_SOURCE_BACKED_NOT_LEGALLY_APPROVED" &&
    JSON.stringify(privateDemoException.allowed_activity_ids) ===
      JSON.stringify(["DEMO-ACT-001"]) &&
    privateDemoException.boundaries.maximum_private_installations === 10 &&
    privateDemoException.boundaries.record_tester_identities === false &&
    privateDemoException.boundaries.runtime_network_policy === "deny_all" &&
    privateDemoException.boundaries.permissions.length === 0 &&
    privateDemoException.boundaries.public_distribution_allowed === false &&
    privateDemoException.boundaries.pilot_or_release_allowed === false &&
    privateDemoException.boundaries.specialist_approval_inferred === false,
  "private-demo exception is exact and grants no specialist, public, production, or release authority",
);
check(Boolean(exception), "solo-private exception remains present");
check(exception.exception_id === exceptionId, "exception ID is stable");
check(exception.state === "APPROVED", "exception uses canonical APPROVED state");
check(
  exception.scope_hash === exceptionArtifactHash &&
    exception.evidence_sha256 === exceptionArtifactHash,
  "exception scope and evidence hashes are exact",
);
check(
  exception.evidence_uri ===
    `sha256:${exceptionArtifactHash}#${exceptionArtifactPath}`,
  "exception uses a content-addressed evidence URI",
);
check(
  Date.parse(exception.expires_at) === Date.parse("2026-10-25T00:00:00Z") &&
    Date.now() < Date.parse(exception.expires_at),
  "exception has not reached its absolute expiry",
);
check(
  exception.approved_by.length === 2 &&
    exception.approved_by.every(
      ({ principal_id }) => principal_id === principalId,
    ),
  "exception approval uses the stable project principal",
);
check(
  new Set(exception.approved_by.map(({ role }) => role)).size === 2 &&
    exception.approved_by.some(({ role }) => role === "project_owner") &&
    exception.approved_by.some(({ role }) => role === "product_lead"),
  "exception has both required human roles",
);
const expectedTerminationConditions = new Set([
  "SECOND_COLLABORATOR",
  "FND_004_STARTED",
  "PRODUCTION_CREDENTIAL_PROVIDER_OR_DEPLOYMENT",
  "ABSOLUTE_EXPIRY",
]);
check(
  exception.termination_conditions.length ===
    expectedTerminationConditions.size &&
    exception.termination_conditions.every((value) =>
      expectedTerminationConditions.has(value),
    ),
  "all four earliest-expiry conditions are recorded",
);
const expectedAllowedPackets = new Set([
  "FND-001",
  "FND-002",
  "FND-003",
  "FND-005",
  "FND-006",
  "FND-007",
  "FND-008",
  "FND-009",
  "FND-010",
  "FND-011",
  "FND-012",
]);
check(
  exception.allowed_work_packets.length === expectedAllowedPackets.size &&
    exception.allowed_work_packets.every((packet) =>
      expectedAllowedPackets.has(packet),
    ),
  "exception permits only the approved foundation packet set",
);
check(
  !exception.allowed_work_packets.includes("FND-004") &&
    exception.forbidden_work_packets.includes("FND-004") &&
    exception.forbidden_work_packets.includes("WAVE-2") &&
    exception.forbidden_work_packets.includes("PILOT") &&
    exception.forbidden_work_packets.includes("PRODUCTION_DEPLOYMENT"),
  "FND-004 and downstream execution remain forbidden",
);
for (const [boundary, expected] of Object.entries({
  repository_visibility: "private",
  maximum_collaborators: 1,
  allowed_collaborator: "mohsinfd",
  bounded_task_branches_required: true,
  codeowners_required: true,
  force_push_allowed: false,
  main_deletion_allowed: false,
  production_credentials_allowed: false,
  providers_allowed: false,
  deployments_allowed: false,
  release_artifacts_allowed: false,
  real_user_data_allowed: false,
  approved_legal_content_allowed: false,
})) {
  check(
    exception.boundaries[boundary] === expected,
    `exception boundary is locked: ${boundary}`,
  );
}

const orchestrator = text("docs/spec/12_ORCHESTRATOR_EXECUTION_MANIFEST.md");
const gateSection = orchestrator
  .split("## 4. Gate registry")[1]
  .split("### 4.5 Seed-work and promotion map")[0];
const initialGates = new Map(
  [...gateSection.matchAll(/^\| `(GATE-[A-Z0-9-]+)` \| `(BLOCKED_EXTERNAL|BLOCKED_TECHNICAL)` \|/gm)].map(
    ([, gateId, state]) => [gateId, state],
  ),
);
check(initialGates.size === 25, "all 25 execution gates were parsed");

const gateRegistry = json("compliance/gates.yaml");
check(gateRegistry.gates.length === 25, "gate registry contains all 25 gates");
const recordedGates = new Map(
  gateRegistry.gates.map((gate) => [gate.gate_id, gate]),
);
check(recordedGates.size === 25, "gate IDs are unique");
for (const [gateId, initialState] of initialGates) {
  check(recordedGates.has(gateId), `gate is recorded: ${gateId}`);
  const expectedState =
    gateId === "GATE-BASELINE-001" ? "APPROVED" : initialState;
  check(
    recordedGates.get(gateId).state === expectedState,
    `${gateId} retains its honest state`,
  );
  if (gateId !== "GATE-BASELINE-001") {
    check(
      recordedGates.get(gateId).evidence.length === 0,
      `${gateId} has no invented evidence`,
    );
  }
}
check(
  recordedGates.get("GATE-BASELINE-001").evidence[0] === approvalId,
  "baseline gate cites its approval",
);

check(buildState.spec.baseline_id === "ADR-BASELINE-001", "baseline ADR is active");
check(buildState.spec.manifest_sha256 === manifestHash, "build state pins manifest");
check(buildState.spec.adopted_by === principalId, "build state pins adopter");
check(
  Object.keys(buildState.work_packets).length === 6 &&
    Object.hasOwn(buildState.work_packets, "FND-001") &&
    Object.hasOwn(buildState.work_packets, "FND-002") &&
    Object.hasOwn(buildState.work_packets, "FND-005") &&
    Object.hasOwn(buildState.work_packets, "FND-006") &&
    Object.hasOwn(buildState.work_packets, "FND-009") &&
    Object.hasOwn(buildState.work_packets, "FND-011"),
  "only the six authorized foundation work packets are initialized",
);
check(
  buildState.work_packets["FND-001"].evidence.includes(exceptionId),
  "FND-001 lifecycle cites the temporary repository exception",
);
check(
  buildState.work_packets["FND-002"].evidence.includes(exceptionId),
  "FND-002 lifecycle cites the temporary repository exception",
);
check(
  buildState.work_packets["FND-005"].evidence.includes(exceptionId),
  "FND-005 lifecycle cites the temporary repository exception",
);
check(
  buildState.work_packets["FND-006"].evidence.includes(exceptionId),
  "FND-006 lifecycle cites the temporary repository exception",
);
check(
  buildState.work_packets["FND-009"].evidence.includes(exceptionId),
  "FND-009 lifecycle cites the temporary repository exception",
);
check(
  buildState.work_packets["FND-011"].evidence.includes(exceptionId),
  "FND-011 lifecycle cites the temporary repository exception",
);
check(
  !Object.hasOwn(buildState.work_packets, "FND-004"),
  "FND-004 has not been started or initialized",
);
check(
  Object.keys(buildState.gates).length === 25,
  "build state mirrors all 25 gates",
);
for (const [gateId, gate] of recordedGates) {
  check(
    buildState.gates[gateId]?.state === gate.state,
    `build state agrees with gate registry: ${gateId}`,
  );
}

const controlIndex = json("compliance/control-file-index.json");
check(
  controlIndex.files.length === 16,
  "all required controls plus both exception registers are indexed",
);
for (const control of controlIndex.files) {
  check(existsSync(join(root, control.path)), `control file exists: ${control.path}`);
  JSON.parse(text(control.path));
  if (!control.schema.startsWith("https://")) {
    check(existsSync(join(root, control.schema)), `schema exists: ${control.schema}`);
    const schema = json(control.schema);
    check(
      schema.$schema === "https://json-schema.org/draft/2020-12/schema",
      `schema uses JSON Schema 2020-12: ${control.schema}`,
    );
  }
}

for (const path of [
  "compliance/data-inventory.yaml",
  "compliance/external-effects.yaml",
  "compliance/permissions.yaml",
  "compliance/providers.yaml",
  "compliance/legal-content-status.yaml",
  "compliance/telemetry-events.yaml",
  "qa/requirements.yaml",
  "qa/manifest.yaml",
  "qa/play/phase1-android-surface.yaml",
]) {
  const register = json(path);
  check(register.release_eligible === false, `${path} is fail-closed`);
  check(register.fail_closed_policy.length > 0, `${path} declares its deny policy`);
}

check(
  json("compliance/permissions.yaml").entries.length === 0,
  "no permission is authorized",
);
check(
  json("compliance/providers.yaml").entries.length === 0,
  "no provider is authorized",
);
check(
  json("compliance/legal-content-status.yaml").entries.length === 0,
  "no legal content is approved or published",
);
check(
  json("compliance/telemetry-events.yaml").entries.length === 0,
  "no telemetry is authorized",
);
check(
  json("compliance/data-inventory.yaml").entries.some(
    ({ entry_id, data_class }) =>
      entry_id === "DATA-WAVE0-GOVERNANCE-001" && data_class === "D2",
  ),
  "governance identity data is inventoried",
);
check(
  json("compliance/external-effects.yaml").entries[0].execution_state ===
    "DONE_EVIDENCED" &&
    json("compliance/external-effects.yaml").entries[0].exception_id ===
      exceptionId,
  "hosted Wave 0 external effect is evidenced only under the exception",
);

const releaseSchema = json("release/release-manifest.schema.json");
check(
  releaseSchema.$id ===
    "urn:nyaya-saathi:schema:release-manifest:1.0.0" &&
    releaseSchema.additionalProperties === false &&
    releaseSchema.properties?.schema_version?.const === "1.0.0",
  "FND-011 replaces the placeholder only with the exact closed schema",
);
const releasePolicy = json("release/release-policy.json");
check(
  releasePolicy.policy_version === "1.0.0" &&
    releasePolicy.policy_state === "foundation_deny_live" &&
    releasePolicy.current_state.approved_live_promotion_policy === false,
  "FND-011 policy remains foundation-deny-live",
);
const authorizationHash = sha256(read("qa/evidence/FND-011/TASK-AUTHORIZATION.md"));
check(
  fnd011.evidence.includes(
    `sha256:${authorizationHash}#qa/evidence/FND-011/TASK-AUTHORIZATION.md`,
  ),
  "FND-011 authorization artifact digest matches build-state",
);

const codeowners = text(".github/CODEOWNERS");
for (const requiredOwnerPath of [
  "* @mohsinfd",
  "/docs/spec/ @mohsinfd",
  "/compliance/ @mohsinfd",
  "/release/ @mohsinfd",
  "/.github/ @mohsinfd",
]) {
  check(
    codeowners.includes(requiredOwnerPath),
    `CODEOWNERS protects ${requiredOwnerPath}`,
  );
}

const repositoryPolicy = json("compliance/repository-policy.yaml");
check(repositoryPolicy.repository.owner === "mohsinfd", "GitHub owner is pinned");
check(repositoryPolicy.repository.name === "nyaya-saathi", "repository name is pinned");
check(repositoryPolicy.repository.visibility === "private", "visibility is private");
check(
  repositoryPolicy.remote_state.state === "DONE_EVIDENCED" &&
    repositoryPolicy.remote_state.exception_id === exceptionId,
  "remote governance state is evidenced only under the exception",
);
check(
  repositoryPolicy.local_state.remote_branch_enforcement_active === false,
  "local control state does not claim remote enforcement",
);
check(
  repositoryPolicy.remote_state.repository_created === true &&
    repositoryPolicy.remote_state.main_pushed === true,
  "private GitHub repository creation and initial push are recorded",
);
check(
  repositoryPolicy.remote_state.branch_protection_active === false,
  "remote branch protection remains honestly inactive",
);
check(
  git(["remote", "get-url", "origin"]).trim() ===
    "https://github.com/mohsinfd/nyaya-saathi.git",
  "origin targets the approved private GitHub repository",
);
check(
  repositoryPolicy.required_remote_policy.codeowner_review_required === true,
  "required remote policy demands CODEOWNERS review",
);
const protection = json("compliance/github-main-protection.json");
check(protection.enforce_admins === true, "branch protection applies to admins");
check(
  protection.required_pull_request_reviews.require_code_owner_reviews === true,
  "branch protection requires CODEOWNERS review",
);
check(protection.allow_force_pushes === false, "force push is denied");
check(protection.allow_deletions === false, "main deletion is denied");
check(
  existsSync(join(root, "tools/github/complete-wave0.ps1")),
  "single GitHub completion command is prepared",
);
check(
  existsSync(join(root, "tools/github/verify-wave0-hosted.ps1")),
  "hosted exception verifier is prepared",
);
check(
  walk(".github/workflows").length === 0,
  "FND-004 and production CI workflows are absent",
);

const trackedPaths = git(["ls-files"])
  .trim()
  .split(/\r?\n/)
  .filter(Boolean)
  .map((path) => path.replaceAll("\\", "/"));
check(
  trackedPaths.every(
    (path) =>
      path.startsWith("docs/spec/") ||
      !/(^|\/)(\.env($|\.)|credentials?|production-secrets?)(\/|$)/i.test(
        path,
      ),
  ),
  "no production credential file is tracked",
);
check(
  sameSet(
    walk("release"),
    [
      "release/README.md",
      "release/release-manifest.schema.json",
      "release/release-policy.json",
    ],
  ),
  "release directory contains only the FND-011 contract and no artifact",
);

const foundationDirectoryFiles = [
  "apps",
  "services",
  "packages",
  "infra",
  "legal",
  "config",
  "ops",
  "security",
].flatMap((directory) => walk(directory));

if (fnd001.state === "READY") {
  check(
    foundationDirectoryFiles.length === 0,
    "READY FND-001 has no Wave 1 or feature files",
  );
} else {
  const foundationEntries = foundationDirectoryFiles.map((path) => ({
    path,
    size: statSync(join(root, path)).size,
  }));
  const activityAuthorization =
    prototypePolicyState.activity_authorizations.find(
      ({ prototype_activity_id: id }) => id === "PROTO-ACT-001",
    );
  check(
    activityAuthorization !== undefined,
    "PROTO-ACT-001 authorization exists for structural-marker lifecycle checks",
  );
  validateStructuralMarkerLifecycle({
    lane: prototypeLane,
    entries: foundationEntries,
    activityAuthorization,
    privateDemoAuthorization:
      prototypePolicyState.private_demo_activity_authorizations?.find(
        ({ activity_id: id }) => id === "DEMO-ACT-001",
      ),
    successorAndroidPaths: [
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
    ].includes(currentBranch) || coverageAssetOnMain || nodeRemediationActive
      ? ["apps/android/src/main/assets/coverage-scale-cards.json"]
      : [],
  });
  const expectedFnd002FoundationFiles = new Set([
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
  const nonStructuralFiles = foundationDirectoryFiles.filter(
    (path) => !fnd001Markers.has(path),
  );
  if (prototypeLane.activity_count === 0) {
    check(
      sameSet(nonStructuralFiles, [...expectedFnd002FoundationFiles]),
      "foundation directories contain only FND-001 markers and exact FND-002 D0 inventories before prototype execution",
    );
  } else {
    check(
      prototypeLane.activity_count === 1 &&
        prototypeLane.activities.length === 1 &&
        prototypeActivity?.prototype_activity_id === "PROTO-ACT-001",
      "one exact prototype activity authorizes the Android shell files",
    );
    const activityAuthorization = json(
      "qa/governance/prototype-policy.json",
    ).activity_authorizations.find(
      ({ prototype_activity_id: id }) => id === "PROTO-ACT-001",
    );
    const privateDemoAuthorization = json(
      "qa/governance/prototype-policy.json",
    ).private_demo_activity_authorizations?.find(
      ({ activity_id: id }) => id === "DEMO-ACT-001",
    );
    const privateDemoActive =
      prototypeLane.private_demo?.activity_count === 1 &&
      prototypeLane.private_demo?.activities?.length === 1 &&
      prototypeLane.private_demo.activities[0]?.activity_id ===
        "DEMO-ACT-001";
    const patternMatches = (path, pattern) =>
      pattern.endsWith("/**")
        ? path.startsWith(pattern.slice(0, -2))
        : path === pattern;
    const prototypeFoundationFiles = nonStructuralFiles.filter(
      (path) => !expectedFnd002FoundationFiles.has(path),
    );
    for (const path of prototypeFoundationFiles) {
      check(
        [
          ...activityAuthorization.allowed_paths,
          ...(privateDemoActive ? privateDemoAuthorization.allowed_paths : []),
          ...([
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
          ].includes(currentBranch) || coverageAssetOnMain || nodeRemediationActive
            ? ["apps/android/src/main/assets/coverage-scale-cards.json"]
            : []),
        ].some((pattern) => patternMatches(path, pattern)),
        `prototype foundation file is exactly D0-shell or active D1-demo authorized: ${path}`,
      );
    }
    check(
      prototypeFoundationFiles.every((path) => path.startsWith("apps/android/")),
      "prototype adds foundation files only under apps/android",
    );
  }
}

console.log(
  `PASS Wave 0 verification: ${checks} checks; 14/14 packet hashes; 25/25 gate states; ${fnd001Markers.size} structural markers; 0 production-eligible feature files.`,
);
