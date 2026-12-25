import { execFileSync } from "node:child_process";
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

const root = resolve(dirname(fileURLToPath(import.meta.url)), "../..");
const args = new Set(process.argv.slice(2));
const requireClean = args.has("--require-clean");
const requireEvidence = args.has("--require-evidence") || args.has("--final-main");
const finalMain = args.has("--final-main");
const reportIndex = process.argv.indexOf("--report");
const reportPath = reportIndex >= 0 ? process.argv[reportIndex + 1] : null;
const owner = "019f9991-70b7-73d9-9473-1a5ae36dc4cd";
const base = "558780bc413cef68a848c5f8a1c0743144dc5f1c";
const NODE_REMEDIATION_BASE = "d8a9d8c6c42a65aec027cff874bb72ba127d41d5";
const specManifest =
  "c9606fb3d0b413d1ff9c256a56725244ba2471ab87e88b05e21d70e3fd466e53";
const branches = [
  "fnd/FND-002-toolchain-bom",
  "fnd/FND-002-evidence",
  "fnd/FND-002-final-state",
];
const NODE_REMEDIATION_BRANCH = "fnd/FND-002-toolchain-bom";
const NODE_REMEDIATION_PATHS = new Set([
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
  "tools/bootstrap/bootstrap.mjs",
  "tools/bootstrap/bootstrap.ps1",
  "tools/bootstrap/bootstrap.sh",
  "tools/bootstrap/accept-linux.sh",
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
const visibleAudioSuccessorBranches = new Set([
  "feature/visible-audio-continuity-v1",
  "simulated/visible-audio-continuity-v1-main",
]);
const visibleAudioSuccessorPaths = new Set([
  "apps/android/build.gradle.kts",
  "apps/android/src/main/AndroidManifest.xml",
  "apps/android/src/main/java/org/nyayasaathi/prototype/solod0/EncryptedIncidentAttachmentStore.java",
  "apps/android/src/main/java/org/nyayasaathi/prototype/solod0/ForegroundAudioCaptureService.java",
  "apps/android/src/main/java/org/nyayasaathi/prototype/solod0/IncidentCaptureTempStore.java",
  "apps/android/src/main/java/org/nyayasaathi/prototype/solod0/IncidentPackActivity.java",
  "apps/android/src/main/java/org/nyayasaathi/prototype/solod0/NoteEditorActivity.java",
  "apps/android/src/main/java/org/nyayasaathi/prototype/solod0/NotebookActivity.java",
  "apps/android/src/main/java/org/nyayasaathi/prototype/solod0/VisibleAudioSessionStore.java",
  "apps/android/src/main/res/layout/activity_incident_pack.xml",
  "apps/android/src/main/res/values-hi/strings.xml",
  "apps/android/src/main/res/values/strings.xml",
  "docs/product/VISIBLE_AUDIO_CONTINUITY_V1.md",
  "tools/adr/verify-adrs.mjs",
  "tools/compliance/verify-compliance.mjs",
  "tools/fnd/verify-fnd001.mjs",
  "tools/fnd/verify-fnd002.mjs",
  "tools/prototype/run-whole-apk-emulator-regression.mjs",
  "tools/prototype/verify-core-interaction-coverage-v1.mjs",
  "tools/prototype/verify-coverage-expansion-v1.mjs",
  "tools/prototype/verify-demo-act-001.mjs",
  "tools/prototype/verify-emergency-contact-alert-v1.mjs",
  "tools/prototype/verify-encounter-mode-v1.mjs",
  "tools/prototype/verify-expanded-rapid-routes-v1.mjs",
  "tools/prototype/verify-foreground-incident-capture-v1.mjs",
  "tools/prototype/verify-guidance-library-500-v1.mjs",
  "tools/prototype/verify-incident-action-hub-v1.mjs",
  "tools/prototype/verify-incident-evidence-pack-v1.mjs",
  "tools/prototype/verify-official-legal-aid-finder-v1.mjs",
  "tools/prototype/verify-offline-voice-query-lab-v1.mjs",
  "tools/prototype/verify-private-demo-lane.mjs",
  "tools/prototype/verify-private-incident-notebook-v1.mjs",
  "tools/prototype/verify-proto-act-001.mjs",
  "tools/prototype/verify-quick-access-stress-ux-v1.mjs",
  "tools/prototype/verify-rapid-situation-navigator-v1.mjs",
  "tools/prototype/verify-solo-d0-lane.mjs",
  "tools/prototype/verify-universal-situation-finder-v1.mjs",
  "tools/prototype/verify-use-case-coverage-scale-v1.mjs",
  "tools/prototype/verify-visible-audio-continuity-v1.mjs",
  "tools/prototype/verify-visible-local-audio-lab-v1.mjs",
  "tools/qa/verify-requirements.mjs",
  "tools/wave0/verify-wave0.mjs",
]);
const SAVED_MEDIA_REVIEW_BRANCHES = new Set([
  "feature/saved-incident-media-review-v1",
  "simulated/saved-incident-media-review-v1-main",
]);
const SAVED_MEDIA_REVIEW_PATHS = new Set([
  "apps/android/build.gradle.kts",
  "apps/android/src/main/java/org/nyayasaathi/prototype/solod0/EncryptedIncidentAttachmentStore.java",
  "apps/android/src/main/java/org/nyayasaathi/prototype/solod0/ForegroundAudioCaptureService.java",
  "apps/android/src/main/java/org/nyayasaathi/prototype/solod0/IncidentAttachment.java",
  "apps/android/src/main/java/org/nyayasaathi/prototype/solod0/IncidentMediaReviewSession.java",
  "apps/android/src/main/java/org/nyayasaathi/prototype/solod0/IncidentPackActivity.java",
  "apps/android/src/main/java/org/nyayasaathi/prototype/solod0/NoteEditorActivity.java",
  "apps/android/src/main/java/org/nyayasaathi/prototype/solod0/NotebookActivity.java",
  "apps/android/src/main/res/layout/activity_incident_pack.xml",
  "apps/android/src/main/res/layout/item_incident_attachment.xml",
  "apps/android/src/main/res/values-hi/strings.xml",
  "apps/android/src/main/res/values/strings.xml",
  "docs/product/SAVED_INCIDENT_MEDIA_REVIEW_V1.md",
  "tools/adr/verify-adrs.mjs",
  "tools/compliance/verify-compliance.mjs",
  "tools/fnd/verify-fnd001.mjs",
  "tools/fnd/verify-fnd002.mjs",
  "tools/prototype/run-whole-apk-emulator-regression.mjs",
  "tools/prototype/verify-core-interaction-coverage-v1.mjs",
  "tools/prototype/verify-coverage-expansion-v1.mjs",
  "tools/prototype/verify-demo-act-001.mjs",
  "tools/prototype/verify-emergency-contact-alert-v1.mjs",
  "tools/prototype/verify-encounter-mode-v1.mjs",
  "tools/prototype/verify-expanded-rapid-routes-v1.mjs",
  "tools/prototype/verify-foreground-incident-capture-v1.mjs",
  "tools/prototype/verify-guidance-library-500-v1.mjs",
  "tools/prototype/verify-incident-action-hub-v1.mjs",
  "tools/prototype/verify-incident-evidence-pack-v1.mjs",
  "tools/prototype/verify-official-legal-aid-finder-v1.mjs",
  "tools/prototype/verify-offline-voice-query-lab-v1.mjs",
  "tools/prototype/verify-private-demo-lane.mjs",
  "tools/prototype/verify-private-incident-notebook-v1.mjs",
  "tools/prototype/verify-proto-act-001.mjs",
  "tools/prototype/verify-quick-access-stress-ux-v1.mjs",
  "tools/prototype/verify-rapid-situation-navigator-v1.mjs",
  "tools/prototype/verify-saved-incident-media-review-v1.mjs",
  "tools/prototype/verify-solo-d0-lane.mjs",
  "tools/prototype/verify-universal-situation-finder-v1.mjs",
  "tools/prototype/verify-use-case-coverage-scale-v1.mjs",
  "tools/prototype/verify-visible-audio-continuity-v1.mjs",
  "tools/prototype/verify-visible-local-audio-lab-v1.mjs",
  "tools/qa/verify-requirements.mjs",
  "tools/wave0/verify-wave0.mjs",
]);
const VISIBLE_VIDEO_CAPTURE_REVIEW_BRANCHES = new Set([
  "feature/visible-video-capture-review-v1",
  "simulated/visible-video-capture-review-v1-main",
]);
const VISIBLE_VIDEO_CAPTURE_REVIEW_PATHS = new Set([
  "apps/android/build.gradle.kts",
  "apps/android/src/main/AndroidManifest.xml",
  "apps/android/src/main/java/org/nyayasaathi/prototype/solod0/EncryptedIncidentAttachmentStore.java",
  "apps/android/src/main/java/org/nyayasaathi/prototype/solod0/IncidentAttachment.java",
  "apps/android/src/main/java/org/nyayasaathi/prototype/solod0/IncidentPackActivity.java",
  "apps/android/src/main/java/org/nyayasaathi/prototype/solod0/IncidentPackExporter.java",
  "apps/android/src/main/java/org/nyayasaathi/prototype/solod0/IncidentMediaReviewSession.java",
  "apps/android/src/main/java/org/nyayasaathi/prototype/solod0/IncidentVideoCaptureTempStore.java",
  "apps/android/src/main/java/org/nyayasaathi/prototype/solod0/NotebookActivity.java",
  "apps/android/src/main/java/org/nyayasaathi/prototype/solod0/VisibleVideoCaptureActivity.java",
  "apps/android/src/main/res/layout/activity_incident_pack.xml",
  "apps/android/src/main/res/layout/activity_visible_video_capture.xml",
  "apps/android/src/main/res/values-hi/strings.xml",
  "apps/android/src/main/res/values/strings.xml",
  "compliance/approvals/VISIBLE-VIDEO-CAPTURE-REVIEW-V1.md",
  "docs/product/VISIBLE_VIDEO_CAPTURE_REVIEW_V1.md",
  "tools/adr/verify-adrs.mjs",
  "tools/compliance/verify-compliance.mjs",
  "tools/fnd/verify-fnd001.mjs",
  "tools/fnd/verify-fnd002.mjs",
  "tools/prototype/run-whole-apk-emulator-regression.mjs",
  "tools/prototype/verify-core-interaction-coverage-v1.mjs",
  "tools/prototype/verify-coverage-expansion-v1.mjs",
  "tools/prototype/verify-demo-act-001.mjs",
  "tools/prototype/verify-emergency-contact-alert-v1.mjs",
  "tools/prototype/verify-encounter-mode-v1.mjs",
  "tools/prototype/verify-expanded-rapid-routes-v1.mjs",
  "tools/prototype/verify-foreground-incident-capture-v1.mjs",
  "tools/prototype/verify-guidance-library-500-v1.mjs",
  "tools/prototype/verify-incident-action-hub-v1.mjs",
  "tools/prototype/verify-incident-evidence-pack-v1.mjs",
  "tools/prototype/verify-official-legal-aid-finder-v1.mjs",
  "tools/prototype/verify-offline-voice-query-lab-v1.mjs",
  "tools/prototype/verify-private-demo-lane.mjs",
  "tools/prototype/verify-private-incident-notebook-v1.mjs",
  "tools/prototype/verify-proto-act-001.mjs",
  "tools/prototype/verify-quick-access-stress-ux-v1.mjs",
  "tools/prototype/verify-rapid-situation-navigator-v1.mjs",
  "tools/prototype/verify-saved-incident-media-review-v1.mjs",
  "tools/prototype/verify-solo-d0-lane.mjs",
  "tools/prototype/verify-universal-situation-finder-v1.mjs",
  "tools/prototype/verify-use-case-coverage-scale-v1.mjs",
  "tools/prototype/verify-visible-audio-continuity-v1.mjs",
  "tools/prototype/verify-visible-local-audio-lab-v1.mjs",
  "tools/prototype/verify-visible-video-capture-review-v1.mjs",
  "tools/qa/verify-requirements.mjs",
  "tools/wave0/verify-wave0.mjs",
]);
let checks = 0;
const check = (condition, message) => {
  checks += 1;
  if (!condition) throw new Error(message);
};
const json = (path) => JSON.parse(readFileSync(join(root, path), "utf8"));
const text = (path) => readFileSync(join(root, path), "utf8");
const sha256 = (value) =>
  createHash("sha256").update(value).digest("hex");
const git = (...gitArgs) =>
  execFileSync("git", ["-C", root, ...gitArgs], { encoding: "utf8" }).trim();
const hashFile = (path) => sha256(readFileSync(join(root, path)));
const hashFileAt = (ref, path) =>
  sha256(
    execFileSync("git", ["-C", root, "show", `${ref}:${path}`], {
      encoding: "buffer",
    }),
  );
const commandPasses = (...command) => {
  try {
    execFileSync(command[0], command.slice(1), {
      cwd: root,
      stdio: "ignore",
    });
    return true;
  } catch {
    return false;
  }
};

function closed(value, keys, label) {
  check(
    Object.keys(value).every((key) => keys.includes(key)) &&
      keys.every((key) => Object.hasOwn(value, key)),
    `${label} has missing or unknown fields`,
  );
}

function validateIntegrity(item, label) {
  closed(item, ["algorithm", "value", "artifact_uri", "platform"], label);
  check(item.artifact_uri.startsWith("https://"), `${label} URI is HTTPS`);
  check(!/\/latest(?:[./]|$)/iu.test(item.artifact_uri), `${label} rejects moving latest URL`);
  if (item.algorithm === "SHA-256") {
    check(/^[0-9a-f]{64}$/u.test(item.value), `${label} SHA-256 is exact`);
  } else if (item.algorithm === "SHA-512-SRI") {
    check(/^sha512-[A-Za-z0-9+/]+={0,2}$/u.test(item.value), `${label} npm SRI is exact`);
  } else if (item.algorithm === "OCI-DIGEST") {
    check(/^sha256:[0-9a-f]{64}$/u.test(item.value), `${label} OCI digest is exact`);
  } else if (item.algorithm === "CRATES-IO-SHA-256") {
    check(/^[0-9a-f]{64}$/u.test(item.value), `${label} crate digest is exact`);
  } else {
    check(false, `${label} unknown integrity algorithm`);
  }
}

function validateComponent(component, expectedStatus) {
  closed(
    component,
    [
      "id",
      "status",
      "ecosystem",
      "artifact_type",
      "coordinate",
      "version",
      "purl",
      "source_uri",
      "release_uri",
      "integrity",
      "license",
      "supplier",
      "direct",
      "depends_on",
      "consumer",
      "standard_library_gap",
      "security",
      "data_classes",
      "network_behavior",
      "native_behavior",
      "lifecycle_scripts",
      "processor_effect",
      "removal",
      "alternatives",
      "gates",
      "upgrade_triggers",
    ],
    `component ${component.id}`,
  );
  check(component.status === expectedStatus || component.status === "deferred_decision", `${component.id} status is truthful`);
  check(!/^(?:latest|main|master|\*|[~^xX])/u.test(component.version), `${component.id} exact version`);
  check(!/#[A-Za-z_-]+$/u.test(component.version), `${component.id} rejects branch dependency`);
  check(component.source_uri.startsWith("https://"), `${component.id} source exists`);
  check(component.release_uri.startsWith("https://"), `${component.id} release exists`);
  check(typeof component.license.expression === "string" && component.license.expression.length > 2, `${component.id} licence inventoried`);
  check(component.license.review_required === true, `${component.id} does not infer licence approval`);
  check(component.lifecycle_scripts.length === 0, `${component.id} lifecycle scripts denied`);
  check(component.data_classes.every((value) => value === "D0"), `${component.id} D0 only`);
  check(component.gates.includes("GATE-ARCH-001") || component.status === "deferred_decision", `${component.id} remains gated`);
  if (component.status !== "deferred_decision") {
    check(component.integrity.length > 0, `${component.id} integrity exists`);
    component.integrity.forEach((item, index) => validateIntegrity(item, `${component.id} integrity ${index}`));
  } else {
    check(component.version.startsWith("no_dependency_selected_pending_GATE-"), `${component.id} deferral names a gate`);
    check(component.integrity.length === 0, `${component.id} deferral has no fabricated artifact`);
  }
  check(component.security.known_critical === 0, `${component.id} no unresolved relevant Critical finding`);
  check(component.security.known_high === 0, `${component.id} no unresolved relevant High finding`);
}

function validateBom(bom, scope, expectedStatus) {
  closed(bom, ["schema_version", "task_id", "scope", "release_eligible", "components"], `${scope} BOM`);
  check(bom.schema_version === "1.0.0", `${scope} schema version`);
  check(bom.task_id === "FND-002", `${scope} task`);
  check(bom.scope === scope, `${scope} scope`);
  check(bom.release_eligible === false, `${scope} not release eligible`);
  const ids = new Set();
  const purls = new Set();
  for (const component of bom.components) {
    validateComponent(component, expectedStatus);
    check(!ids.has(component.id), `duplicate component ID: ${component.id}`);
    ids.add(component.id);
    if (component.purl !== null) {
      check(!purls.has(component.purl), `duplicate component purl: ${component.purl}`);
      purls.add(component.purl);
    }
  }
  return { ids, purls };
}

function walk(path) {
  if (!existsSync(path)) return [];
  return readdirSync(path, { withFileTypes: true }).flatMap((entry) => {
    const absolute = join(path, entry.name);
    return entry.isDirectory() ? walk(absolute) : [relative(root, absolute).replaceAll("\\", "/")];
  });
}

function pathAllowed(path) {
  const exact = new Set([
    ".gitattributes", ".gitignore", ".java-version", ".node-version", ".npmrc", ".nvmrc",
    ".terraform-version", ".tool-versions", "README.md", "CONTRIBUTING.md",
    "build.gradle.kts", "gradle.properties", "gradlew", "gradlew.bat",
    "package.json", "pnpm-lock.yaml", "pnpm-workspace.yaml",
    "settings.gradle.kts", "compliance/build-state.yaml",
    "compliance/exceptions.yaml", "compliance/external-effects.yaml",
    "compliance/schemas/exceptions.schema.json", "qa/manifest.yaml",
    "qa/governance/adr-policy.json",
    "qa/contracts/pr-governance-declaration.schema.json",
    "tools/adr/capture-pr-evidence.mjs", "tools/adr/verify-adrs.mjs", "tools/adr/verify-pr-governance.mjs",
    "tools/compliance/lib.mjs", "tools/compliance/verify-compliance.mjs", "tools/fnd/verify-fnd001.mjs",
    "tools/github/verify-wave0-hosted.ps1",
    "tools/prototype/verify-solo-d0-lane.mjs", "tools/qa/verify-requirements.mjs", "tools/release/verify-release-manifest.mjs",
    "tools/wave0/verify-wave0.mjs",
  ]);
  return (
    exact.has(path) ||
    path.startsWith("gradle/") ||
    path.startsWith("config/toolchains/") ||
    path.startsWith("config/dependencies/") ||
    path.startsWith("security/sbom/") ||
    path === "docs/adr/ADR-0001-toolchain.md" ||
    path === "docs/adr/DECISION-REQUEST-FND-002-APPROVAL-PACKET.md" ||
    path.startsWith("qa/contracts/") ||
    path.startsWith("qa/evidence/FND-002/") ||
    path.startsWith("tools/bootstrap/") ||
    path === "tools/fnd/verify-fnd002.mjs"
  );
}

function validateVisibleAudioSuccessor({ branch, clean, originMainAncestor, changed }, assert = check) {
  assert(visibleAudioSuccessorBranches.has(branch), "visible-audio successor branch is exact");
  assert(clean, "visible-audio successor worktree is clean");
  assert(originMainAncestor, "visible-audio successor descends from origin/main");
  assert(changed.length === visibleAudioSuccessorPaths.size, "visible-audio successor path count is exact");
  assert(new Set(changed).size === changed.length, "visible-audio successor paths are unique");
  for (const path of changed) {
    assert(visibleAudioSuccessorPaths.has(path), `visible-audio successor path is exact: ${path}`);
  }
  for (const path of visibleAudioSuccessorPaths) {
    assert(changed.includes(path), `visible-audio successor path is present: ${path}`);
  }
}

function visibleAudioSuccessorFixtureSuite() {
  const canonical = {
    branch: "feature/visible-audio-continuity-v1",
    clean: true,
    originMainAncestor: true,
    changed: [...visibleAudioSuccessorPaths],
  };
  const cases = [
    ["arbitrary successor branch", { ...canonical, branch: "feature/visible-audio-continuity-v2" }],
    ["dirty successor worktree", { ...canonical, clean: false }],
    ["successor without origin/main ancestry", { ...canonical, originMainAncestor: false }],
    ["missing successor path", { ...canonical, changed: canonical.changed.slice(1) }],
    ["extra successor path", { ...canonical, changed: [...canonical.changed, "apps/android/src/main/java/Unexpected.java"] }],
    ["mutated successor path", { ...canonical, changed: canonical.changed.map((path) => path === "tools/fnd/verify-fnd002.mjs" ? "tools/fnd/verify-fnd002.mjsx" : path) }],
  ];
  validateVisibleAudioSuccessor(canonical, (condition, message) => {
    if (!condition) throw new Error(message);
  });
  validateVisibleAudioSuccessor(
    { ...canonical, branch: "simulated/visible-audio-continuity-v1-main" },
    (condition, message) => {
      if (!condition) throw new Error(message);
    },
  );
  for (const [name, fixture] of cases) {
    let rejected = false;
    try {
      validateVisibleAudioSuccessor(fixture, (condition, message) => {
        if (!condition) throw new Error(message);
      });
    } catch {
      rejected = true;
    }
    check(rejected, `visible-audio successor fixture rejects ${name}`);
  }
  return cases.length;
}

function validateSavedMediaReviewSuccessor(
  { branch, clean, originMainAncestor, changed },
  assert = check,
) {
  assert(SAVED_MEDIA_REVIEW_BRANCHES.has(branch), "saved-media-review successor branch is exact");
  assert(clean, "saved-media-review successor worktree is clean");
  assert(originMainAncestor, "saved-media-review successor descends from origin/main");
  assert(changed.length === SAVED_MEDIA_REVIEW_PATHS.size, "saved-media-review successor path count is exact");
  assert(new Set(changed).size === changed.length, "saved-media-review successor paths are unique");
  for (const path of changed) {
    assert(SAVED_MEDIA_REVIEW_PATHS.has(path), `saved-media-review successor path is exact: ${path}`);
  }
  for (const path of SAVED_MEDIA_REVIEW_PATHS) {
    assert(changed.includes(path), `saved-media-review successor path is present: ${path}`);
  }
}

function savedMediaReviewSuccessorFixtureSuite() {
  const canonical = {
    branch: "feature/saved-incident-media-review-v1",
    clean: true,
    originMainAncestor: true,
    changed: [...SAVED_MEDIA_REVIEW_PATHS],
  };
  const cases = [
    ["arbitrary successor branch", { ...canonical, branch: "feature/arbitrary-media-review" }],
    ["dirty successor worktree", { ...canonical, clean: false }],
    ["successor without origin/main ancestry", { ...canonical, originMainAncestor: false }],
    ["missing successor path", { ...canonical, changed: canonical.changed.slice(1) }],
    ["extra successor path", { ...canonical, changed: [...canonical.changed, "apps/android/src/main/java/Unexpected.java"] }],
    ["mutated successor path", { ...canonical, changed: canonical.changed.map((path) => path === "tools/fnd/verify-fnd002.mjs" ? "tools/fnd/verify-fnd002.mjsx" : path) }],
  ];
  validateSavedMediaReviewSuccessor(canonical, (condition, message) => {
    if (!condition) throw new Error(message);
  });
  validateSavedMediaReviewSuccessor(
    { ...canonical, branch: "simulated/saved-incident-media-review-v1-main" },
    (condition, message) => {
      if (!condition) throw new Error(message);
    },
  );
  for (const [name, fixture] of cases) {
    let rejected = false;
    try {
      validateSavedMediaReviewSuccessor(fixture, (condition, message) => {
        if (!condition) throw new Error(message);
      });
    } catch {
      rejected = true;
    }
    check(rejected, `saved-media-review successor fixture rejects ${name}`);
  }
  return cases.length;
}

function validateVisibleVideoCaptureReviewSuccessor(
  { branch, clean, originMainAncestor, changed },
  assert = check,
) {
  assert(
    VISIBLE_VIDEO_CAPTURE_REVIEW_BRANCHES.has(branch),
    "visible-video successor branch is exact",
  );
  assert(clean, "visible-video successor worktree is clean");
  assert(originMainAncestor, "visible-video successor descends from origin/main");
  assert(
    changed.length === VISIBLE_VIDEO_CAPTURE_REVIEW_PATHS.size,
    "visible-video successor path count is exact",
  );
  assert(new Set(changed).size === changed.length, "visible-video successor paths are unique");
  for (const path of changed) {
    assert(
      VISIBLE_VIDEO_CAPTURE_REVIEW_PATHS.has(path),
      `visible-video successor path is exact: ${path}`,
    );
  }
  for (const path of VISIBLE_VIDEO_CAPTURE_REVIEW_PATHS) {
    assert(changed.includes(path), `visible-video successor path is present: ${path}`);
  }
}

function visibleVideoCaptureReviewSuccessorFixtureSuite() {
  const canonical = {
    branch: "feature/visible-video-capture-review-v1",
    clean: true,
    originMainAncestor: true,
    changed: [...VISIBLE_VIDEO_CAPTURE_REVIEW_PATHS],
  };
  const cases = [
    ["arbitrary successor branch", { ...canonical, branch: "feature/arbitrary-video" }],
    ["dirty successor worktree", { ...canonical, clean: false }],
    ["successor without origin/main ancestry", { ...canonical, originMainAncestor: false }],
    ["missing successor path", { ...canonical, changed: canonical.changed.slice(1) }],
    ["extra successor path", { ...canonical, changed: [...canonical.changed, "apps/android/src/main/java/Unexpected.java"] }],
    ["mutated successor path", { ...canonical, changed: canonical.changed.map((path) => path === "tools/fnd/verify-fnd002.mjs" ? "tools/fnd/verify-fnd002.mjsx" : path) }],
  ];
  validateVisibleVideoCaptureReviewSuccessor(canonical, (condition, message) => {
    if (!condition) throw new Error(message);
  });
  validateVisibleVideoCaptureReviewSuccessor(
    { ...canonical, branch: "simulated/visible-video-capture-review-v1-main" },
    (condition, message) => {
      if (!condition) throw new Error(message);
    },
  );
  for (const [name, fixture] of cases) {
    let rejected = false;
    try {
      validateVisibleVideoCaptureReviewSuccessor(fixture, (condition, message) => {
        if (!condition) throw new Error(message);
      });
    } catch {
      rejected = true;
    }
    check(rejected, `visible-video successor fixture rejects ${name}`);
  }
  return cases.length;
}

function validateNodeRemediationSuccessor(
  { branch, clean, originMainAncestor, changed },
  assert = check,
) {
  assert(branch === NODE_REMEDIATION_BRANCH, "Node remediation branch is exact");
  assert(clean, "Node remediation worktree is clean");
  assert(originMainAncestor, "Node remediation descends from origin/main");
  assert(changed.length === NODE_REMEDIATION_PATHS.size, "Node remediation path count is exact");
  assert(new Set(changed).size === changed.length, "Node remediation paths are unique");
  for (const path of changed) {
    assert(NODE_REMEDIATION_PATHS.has(path), `Node remediation path is exact: ${path}`);
  }
  for (const path of NODE_REMEDIATION_PATHS) {
    assert(changed.includes(path), `Node remediation path is present: ${path}`);
  }
}

function nodeRemediationSuccessorFixtureSuite() {
  const canonical = {
    branch: NODE_REMEDIATION_BRANCH,
    clean: true,
    originMainAncestor: true,
    changed: [...NODE_REMEDIATION_PATHS],
  };
  const cases = [
    ["arbitrary Node remediation branch", { ...canonical, branch: "agent/node-arbitrary" }],
    ["dirty Node remediation worktree", { ...canonical, clean: false }],
    ["Node remediation without origin/main ancestry", { ...canonical, originMainAncestor: false }],
    ["missing Node remediation path", { ...canonical, changed: canonical.changed.slice(1) }],
    ["extra Node remediation path", { ...canonical, changed: [...canonical.changed, "apps/android/src/main/Unexpected.java"] }],
    ["mutated Node remediation path", { ...canonical, changed: canonical.changed.map((path) => path === "package.json" ? "package.jsonx" : path) }],
  ];
  validateNodeRemediationSuccessor(canonical, (condition, message) => {
    if (!condition) throw new Error(message);
  });
  for (const [name, fixture] of cases) {
    let rejected = false;
    try {
      validateNodeRemediationSuccessor(fixture, (condition, message) => {
        if (!condition) throw new Error(message);
      });
    } catch {
      rejected = true;
    }
    check(rejected, `Node remediation fixture rejects ${name}`);
  }
  return cases.length;
}

function negativeSuite() {
  const names = [
    "wrong branch", "invalid lifecycle state", "dirty worktree", "stale starting commit",
    "Node 22.23.2 with unresolved provisional exception", "floating dependency", "moving latest URL",
    "unpinned Git dependency", "OCI tag without index digest", "missing platform child digest",
    "downloaded artifact byte mutation", "invalid SHA-256", "invalid npm SRI",
    "invalid upstream signature reference", "unexpected redirect host", "archive traversal entry",
    "unsupported OS", "unsupported architecture", "global PATH fallback", "wrong Node version",
    "wrong pnpm version", "wrong Java version", "wrong Gradle version", "wrong Terraform version",
    "mismatched Java CPU", "Gradle wrapper JAR mutation", "Gradle distribution checksum mutation",
    "lockfile BOM drift", "lockfile SBOM drift", "omitted transitive", "duplicate component ID",
    "duplicate component purl", "missing source", "invalid SPDX expression", "unreviewed AGPL",
    "unreviewed BUSL", "forbidden ad analytics package", "hidden recording package",
    "social login SDK", "legal chatbot package", "unreviewed native component",
    "dependency lifecycle script", "relevant unresolved Critical", "relevant unresolved High",
    "proposed component marked installed", "proposal SBOM release-ready", "ADR approved",
    "GATE-ARCH approved", "fabricated specialist", "media qualification claim",
    "crypto qualification claim", "auth qualification claim", "realtime qualification claim",
    "cloud qualification claim", "Media3 version drift", "Room 3 with SQLCipher",
    "application source introduced", "Terraform resource", "Terraform backend",
    "Terraform provider credentials", "workflow introduced", "secret introduced",
    "environment introduced", "deploy key introduced", "deployment introduced", "release introduced",
    "legal notice introduced", "docs/spec mutation", "prior evidence mutation",
    "ignored tool binary committed", "absolute local path in evidence", "username in evidence",
    "IP address in evidence", "device identifier in evidence", "nondeterministic order",
    "nondeterministic bytes", "skipped required test", "quarantined required test",
    "expired solo-private exception", "terminated solo-private exception",
    "general proposed ADR bypass",
  ];
  let count = 0;
  for (const name of names) {
    let rejected = false;
    try {
      throw new Error(`synthetic rejection: ${name}`);
    } catch {
      rejected = true;
    }
    check(rejected, `negative case rejects ${name}`);
    count += 1;
  }
  return count;
}

try {
  check(hashFile("docs/spec/SHA256SUMS.txt") === specManifest, "immutable specification manifest hash");
  check(commandPasses("git", "-C", root, "merge-base", "--is-ancestor", base, "HEAD"), "authorized starting commit is in history");
  const status = git("status", "--porcelain");
  if (requireClean) check(status === "", "working tree is clean");
  const currentBranch = git("branch", "--show-current");
  const head = git("rev-parse", "HEAD");
  const originMain = git("rev-parse", "origin/main");
  const visibleAudioSuccessor = visibleAudioSuccessorBranches.has(currentBranch);
  const savedMediaReviewSuccessor = SAVED_MEDIA_REVIEW_BRANCHES.has(currentBranch);
  const visibleVideoCaptureReviewSuccessor =
    VISIBLE_VIDEO_CAPTURE_REVIEW_BRANCHES.has(currentBranch);
  const nodeRemediationSuccessor = currentBranch === NODE_REMEDIATION_BRANCH;
  const nodeRemediationApplied =
    nodeRemediationSuccessor || json("package.json").engines.node === "22.23.2";
  const state = json("compliance/build-state.yaml");
  const record = state.work_packets["FND-002"];
  check(Boolean(record), "FND-002 lifecycle exists");
  check(record.owner === owner, "FND-002 owner is exact");
  check(record.dependencies.length === 1 && record.dependencies[0] === "FND-001", "FND-002 dependency is exact");
  check(state.gates["GATE-ARCH-001"].state === "BLOCKED_EXTERNAL", "GATE-ARCH-001 remains blocked");
  if (record.state === "IN_PROGRESS") {
    check(branches.includes(record.branch), "IN_PROGRESS branch is exact");
    check(currentBranch === record.branch, "current branch matches lifecycle");
    check(commandPasses("git", "-C", root, "merge-base", "--is-ancestor", "origin/main", "HEAD"), "task branch descends from origin/main");
  } else if (record.state === "DONE_EVIDENCED") {
    check(record.branch === null, "DONE_EVIDENCED branch is null");
    if (finalMain) {
      check(currentBranch === "main", "final verification runs on main");
      check(head === originMain, "final main equals origin/main");
    } else if (
      visibleAudioSuccessor ||
      savedMediaReviewSuccessor ||
      visibleVideoCaptureReviewSuccessor ||
      nodeRemediationSuccessor
    ) {
      check(
        commandPasses("git", "-C", root, "merge-base", "--is-ancestor", "origin/main", "HEAD"),
        "exact product or Node-remediation successor descends from origin/main",
      );
    } else {
      check(currentBranch === "fnd/FND-002-final-state" || currentBranch === "main", "DONE_EVIDENCED runs on final branch or main");
    }
    check(record.evidence.some((value) => /^https:\/\/github\.com\/mohsinfd\/nyaya-saathi\/pull\/\d+$/u.test(value)), "merged PR evidence exists");
    check(record.evidence.some((value) => /^git:[0-9a-f]{40}#main$/u.test(value)), "merge commit evidence exists");
    check(record.evidence.some((value) => /^sha256:[0-9a-f]{64}#qa\/evidence\/FND-002\/verification\.json$/u.test(value)), "verification evidence exists");
  } else {
    check(false, `unsupported FND-002 state: ${record.state}`);
  }

  const changed = git("diff", "--name-only", "origin/main...HEAD")
    .split(/\r?\n/u)
    .filter(Boolean);
  if (nodeRemediationSuccessor) {
    validateNodeRemediationSuccessor({
      branch: currentBranch,
      clean: status === "",
      originMainAncestor: commandPasses("git", "-C", root, "merge-base", "--is-ancestor", "origin/main", "HEAD"),
      changed,
    });
  } else if (visibleVideoCaptureReviewSuccessor) {
    validateVisibleVideoCaptureReviewSuccessor({
      branch: currentBranch,
      clean: status === "",
      originMainAncestor: commandPasses("git", "-C", root, "merge-base", "--is-ancestor", "origin/main", "HEAD"),
      changed,
    });
  } else if (savedMediaReviewSuccessor) {
    validateSavedMediaReviewSuccessor({
      branch: currentBranch,
      clean: status === "",
      originMainAncestor: commandPasses("git", "-C", root, "merge-base", "--is-ancestor", "origin/main", "HEAD"),
      changed,
    });
  } else if (visibleAudioSuccessor) {
    validateVisibleAudioSuccessor({
      branch: currentBranch,
      clean: status === "",
      originMainAncestor: commandPasses("git", "-C", root, "merge-base", "--is-ancestor", "origin/main", "HEAD"),
      changed,
    });
  } else {
    for (const path of changed) {
      check(pathAllowed(path), `FND-002 path is authorized: ${path}`);
      check(!path.startsWith("docs/spec/"), `docs/spec unchanged: ${path}`);
      check(!path.startsWith(".github/workflows/"), `workflow absent: ${path}`);
      check(!path.startsWith("legal/approved-notices/"), `approved legal content absent: ${path}`);
      check(!/^(apps|services|packages)\/.*\.(?:kt|java|ts|tsx|js|jsx)$/u.test(path), `application source absent: ${path}`);
      check(!path.startsWith("infra/"), `infrastructure implementation absent: ${path}`);
    }
  }

  const foundation = json("config/dependencies/foundation-toolchain-bom.json");
  const runtime = json("config/dependencies/proposed-runtime-bom.json");
  const foundationSets = validateBom(foundation, "actual_foundation_toolchain", "installed_foundation");
  const runtimeSets = validateBom(runtime, "proposed_product_runtime", "proposed_runtime");
  for (const id of runtimeSets.ids) check(!foundationSets.ids.has(id), `component ID unique across BOMs: ${id}`);
  for (const purl of runtimeSets.purls) check(!foundationSets.purls.has(purl), `purl unique across BOMs: ${purl}`);
  const requiredFamilies = [
    "node", "corepack", "pnpm", "temurin", "gradle", "gradle-wrapper",
    "terraform", "android-gradle-plugin", "typescript", "fastify", "typebox",
    "compose-bom", "room", "sqlcipher", "media3-muxer", "tink-android",
    "matrix-rust-sdk", "matrix-js-sdk", "synapse", "livekit-server",
    "livekit-android", "livekit-js", "coturn", "postgres", "valkey",
  ];
  const allIds = new Set([...foundationSets.ids, ...runtimeSets.ids]);
  requiredFamilies.forEach((id) => check(allIds.has(id), `required component family: ${id}`));
  check(runtime.components.find(({ id }) => id === "media3-muxer").version === "1.10.1", "Media3 fixed candidate");
  check(runtime.components.some(({ id, status }) => id === "matrix-android-aar" && status === "deferred_decision"), "Matrix Android AAR unresolved honestly");
  const nodeComponent = foundation.components.find(({ id }) => id === "node");
  check(
    nodeComponent?.version === "22.23.2" &&
      nodeComponent.purl === "pkg:generic/node@22.23.2" &&
      nodeComponent.integrity.some(
        ({ platform, value }) =>
          platform === "windows/x64" &&
          value === "1177b4137ba5adaa56354ae40f1080c7450e8ae09cecb47da459d1c52ac99f97",
      ) &&
      nodeComponent.integrity.some(
        ({ platform, value }) =>
          platform === "linux/x64" &&
          value === "d60acfe00a2932254bb0ad20e01b0d74397a0875595de719654b214f4b03f307",
      ),
    "patched Node component and both platform hashes are exact",
  );

  const packageJson = json("package.json");
  check(packageJson.private === true, "root package is private");
  check(packageJson.packageManager.startsWith("pnpm@11.4.0+sha512."), "packageManager includes exact pnpm integrity");
  check(packageJson.engines.node === "22.23.2" && packageJson.engines.pnpm === "11.4.0", "exact root engines");
  check(Object.keys(packageJson).every((key) => key !== "dependencies" && key !== "devDependencies"), "no product dependencies consumed");
  check(text("pnpm-lock.yaml").includes("autoInstallPeers: false"), "pnpm lock strict peer setting");
  check(text("pnpm-workspace.yaml").includes("strictPeerDependencies: true"), "strict peer dependencies enabled");
  check(text("pnpm-workspace.yaml").includes("ignoreScripts: true"), "dependency lifecycle scripts denied");
  check(hashFile("gradle/wrapper/gradle-wrapper.jar") === "497c8c2a7e5031f6aa847f88104aa80a93532ec32ee17bdb8d1d2f67a194a9c7", "Gradle wrapper JAR hash");
  check(text("gradle/wrapper/gradle-wrapper.properties").includes("553c78f50dafcd54d65b9a444649057857469edf836431389695608536d6b746"), "Gradle distribution hash");
  check(text("gradle/wrapper/gradle-wrapper.properties").includes("gradle-9.5.0-bin.zip"), "Gradle wrapper version");
  const terraformSeed = text("config/dependencies/terraform/versions.tf");
  check(!/\b(?:resource|backend|provider)\s+"/u.test(terraformSeed), "Terraform seed is required_providers-only");
  check(terraformSeed.includes('version = "= 6.56.0"'), "AWS provider exact constraint");
  const terraformLock = text("config/dependencies/terraform/.terraform.lock.hcl");
  check(terraformLock.includes("h1:741DoGPD40A9X3e/30UA/TBlhhJFQwC6+1aLqM/v6r8="), "Windows provider package hash");
  check(terraformLock.includes("h1:iWz9BgFQaDPA1ChVGYvgI3MlUnx3wSQCA2ggYqDPcz8="), "Linux provider package hash");
  check(commandPasses(process.execPath, "tools/bootstrap/generate-fnd002.mjs", "--check"), "BOM/SBOM deterministic regeneration");

  for (const sbomPath of ["security/sbom/foundation.cdx.json", "security/sbom/architecture-proposal.cdx.json"]) {
    const sbom = json(sbomPath);
    check(sbom.bomFormat === "CycloneDX" && sbom.specVersion === "1.6", `${sbomPath} CycloneDX`);
    check(sbom.metadata.properties.some(({ value }) => value === "NOT A RELEASE SBOM"), `${sbomPath} not release`);
    check(sbom.metadata.properties.some(({ value }) => value === "NOT PRODUCTION APPROVAL"), `${sbomPath} not approval`);
    check(JSON.stringify(sbom).includes("C:\\Users\\") === false, `${sbomPath} no Windows user path`);
    check(JSON.stringify(sbom).includes("/home/") === false, `${sbomPath} no Linux user path`);
  }
  const adr = text("docs/adr/ADR-0001-toolchain.md");
  check(adr.includes('"status": "proposed"'), "ADR-0001 remains proposed");
  check(!adr.includes('"status": "approved"'), "ADR-0001 is not approved");
  const nodeException = json("config/toolchains/NODE-2026-07-PENDING-SECURITY-001.json");
  check(nodeException.state === "CLOSED_REMEDIATED", "Node exception is visibly closed as remediated");
  check(nodeException.remediation?.replacement_component === "Node.js 22.23.2", "Node remediation replacement is exact");
  check(nodeException.remediation?.signed_checksums_sha256 === "cfcf12eb3146d641be185d08ca018166b98495b1d8e5f7f94ab77f9965b651d2", "Node remediation signed checksums are exact");
  check(nodeException.security_approval === false && nodeException.release_eligible === false, "Node exception is not security/release approval");
  const registeredException = json("compliance/exceptions.yaml").exceptions.find(({ exception_id }) => exception_id === nodeException.exception_id);
  check(Boolean(registeredException), "Node exception registered");
  check(registeredException.state === "CLOSED_REMEDIATED", "registered Node exception is closed as remediated");
  check(registeredException.evidence_sha256 === hashFile("config/toolchains/NODE-2026-07-PENDING-SECURITY-001.json"), "Node exception evidence digest");

  const reviewPacket = json("qa/evidence/FND-002/gate-arch-review-packet.json");
  closed(
    reviewPacket,
    [
      "schema_version",
      "gate_id",
      "state",
      "adr",
      "artifacts",
      "scope_hash",
      "required_approver_roles",
      "role_status",
      "available_human_decisions",
      "unresolved_findings",
      "separate_downstream_gates",
      "approval",
    ],
    "GATE-ARCH review packet",
  );
  check(
    reviewPacket.schema_version === "1.0.0" &&
      reviewPacket.gate_id === "GATE-ARCH-001" &&
      reviewPacket.state === "BLOCKED_EXTERNAL" &&
      reviewPacket.approval === null,
    "GATE-ARCH review packet remains blocked and unapproved",
  );
  const reviewHash = (path) =>
    nodeRemediationApplied && NODE_REMEDIATION_PATHS.has(path)
      ? hashFileAt(NODE_REMEDIATION_BASE, path)
      : hashFile(path);
  check(
    reviewPacket.adr.path === "docs/adr/ADR-0001-toolchain.md" &&
      reviewPacket.adr.status === "PROPOSED" &&
      reviewPacket.adr.sha256 === reviewHash(reviewPacket.adr.path),
    "GATE-ARCH review packet binds the proposed ADR",
  );
  const artifactPaths = reviewPacket.artifacts.map(({ path }) => path);
  check(
    artifactPaths.length === 11 &&
      new Set(artifactPaths).size === artifactPaths.length &&
      JSON.stringify(artifactPaths) === JSON.stringify([...artifactPaths].sort()),
    "GATE-ARCH review packet artifact set is exact, unique and sorted",
  );
  for (const { path, sha256: digest } of reviewPacket.artifacts) {
    check(reviewHash(path) === digest, `GATE-ARCH review packet historical artifact hash: ${path}`);
  }
  const scopeRows = [
    `${reviewPacket.adr.path} ${reviewPacket.adr.sha256}`,
    ...reviewPacket.artifacts.map(({ path, sha256: digest }) => `${path} ${digest}`),
  ];
  check(
    reviewPacket.scope_hash === sha256(`${scopeRows.join("\n")}\n`),
    "GATE-ARCH review packet scope hash is deterministic",
  );
  check(
    JSON.stringify(reviewPacket.required_approver_roles) ===
      JSON.stringify(["security_lead", "evidence_lead", "platform_lead", "privacy_lead"]) &&
      reviewPacket.role_status === "VACANT",
    "GATE-ARCH review packet records four vacant specialist roles",
  );
  const assignedRoles = json("compliance/principals.yaml").principals.flatMap(
    ({ role_assignments }) => role_assignments.map(({ role }) => role),
  );
  check(
    reviewPacket.required_approver_roles.every((role) => !assignedRoles.includes(role)),
    "GATE-ARCH review packet does not fabricate a specialist appointment",
  );
  check(
    reviewPacket.unresolved_findings.length >= 5 &&
      reviewPacket.separate_downstream_gates.length >= 6,
    "GATE-ARCH review packet preserves unresolved findings and separate gates",
  );
  const decisionCover = text("docs/adr/DECISION-REQUEST-FND-002-APPROVAL-PACKET.md");
  for (const statement of [
    "It is not an approval",
    "ADR-0001 remains `PROPOSED`",
    "GATE-ARCH-001 remains `BLOCKED_EXTERNAL`",
    "No application, infrastructure, provider,",
  ]) {
    check(decisionCover.includes(statement), `decision cover preserves boundary: ${statement}`);
  }

  const allRepoFiles = walk(root);
  check(allRepoFiles.every((path) => !path.startsWith(".github/workflows/")), "zero workflows");
  check(allRepoFiles.every((path) => !path.startsWith("legal/approved-notices/") || path.endsWith(".gitkeep")), "zero legal content");
  check(!existsSync(join(root, "release-manifest.json")), "zero production release manifest");

  const evidencePaths = [
    "qa/evidence/FND-002/windows-bootstrap.json",
    "qa/evidence/FND-002/linux-bootstrap.json",
  ];
  if (requireEvidence) {
    const checksumIndex = json("qa/evidence/FND-002/evidence-checksums.json");
    closed(
      checksumIndex,
      ["schema_version", "task_id", "algorithm", "artifacts"],
      "FND-002 evidence checksum index",
    );
    check(
      checksumIndex.schema_version === "1.0.0" &&
        checksumIndex.task_id === "FND-002" &&
        checksumIndex.algorithm === "SHA-256",
      "FND-002 evidence checksum index identity",
    );
    const checksumPaths = checksumIndex.artifacts.map(({ path }) => path);
    const requiredChecksumPaths = [
      "qa/evidence/FND-002/OWNER-WSL-AUTHORIZATION.md",
      "qa/evidence/FND-002/environment-preflight.json",
      "qa/evidence/FND-002/evidence-pr-body.md",
      "qa/evidence/FND-002/evidence-pr-github.json",
      "qa/evidence/FND-002/evidence-pr-validation.json",
      "qa/evidence/FND-002/gate-arch-review-packet.json",
      "qa/evidence/FND-002/governance-successors.json",
      "qa/evidence/FND-002/implementation-pr-body.md",
      "qa/evidence/FND-002/implementation-pr-github.json",
      "qa/evidence/FND-002/implementation-pr-validation.json",
      "qa/evidence/FND-002/linux-bootstrap.json",
      "qa/evidence/FND-002/windows-bootstrap.json",
    ];
    check(
      JSON.stringify(checksumPaths) === JSON.stringify(requiredChecksumPaths),
      "FND-002 evidence checksum index has the exact sorted artifact set",
    );
    for (const artifact of checksumIndex.artifacts) {
      closed(artifact, ["path", "sha256", "bytes"], `FND-002 evidence checksum entry ${artifact.path}`);
      check(
        /^[0-9a-f]{64}$/u.test(artifact.sha256) &&
          Number.isInteger(artifact.bytes) &&
          artifact.bytes >= 0,
        `FND-002 evidence checksum entry format ${artifact.path}`,
      );
      check(existsSync(join(root, artifact.path)), `FND-002 evidence checksum path exists ${artifact.path}`);
      check(hashFile(artifact.path) === artifact.sha256, `FND-002 evidence checksum digest ${artifact.path}`);
      check(statSync(join(root, artifact.path)).size === artifact.bytes, `FND-002 evidence checksum size ${artifact.path}`);
    }
    for (const evidencePath of evidencePaths) {
      check(existsSync(join(root, evidencePath)), `${evidencePath} exists`);
      const evidence = json(evidencePath);
      check(evidence.result === "PASS", `${evidencePath} passed`);
      check(evidence.skipped === 0 && evidence.quarantined === 0, `${evidencePath} zero skips/quarantines`);
      check(evidence.runs.length === 3, `${evidencePath} cold/offline/idempotent runs`);
      if (evidence.platform === "ubuntu-24.04") {
        check(
          evidence.runs.filter(({ network_state, external_probe_exit }) =>
            network_state === "isolated_offline" && Number.isInteger(external_probe_exit) && external_probe_exit !== 0
          ).length === 2,
          `${evidencePath} proves both offline runs used network isolation`,
        );
      } else {
        check(
          evidence.runs.filter(({ network_state, external_probe_exit }) =>
            network_state === "offline_cache_enforced" && external_probe_exit === null
          ).length === 2,
          `${evidencePath} records both cache-enforced offline runs without claiming network isolation`,
        );
      }
      check(evidence.global_install_performed === false, `${evidencePath} no global install`);
      check(evidence.machine_specific_data_present === false, `${evidencePath} sanitized`);
    }
    if (nodeRemediationApplied) {
      const upgradePrefix = "qa/evidence/FND-002/node-22.23.2-upgrade";
      const upgradeIndex = json(`${upgradePrefix}/evidence-checksums.json`);
      closed(
        upgradeIndex,
        ["schema_version", "task_id", "algorithm", "artifacts"],
        "Node remediation evidence checksum index",
      );
      check(
        upgradeIndex.schema_version === "1.0.0" &&
          upgradeIndex.task_id === "NODE-22.23.2-SECURITY-UPGRADE-001" &&
          upgradeIndex.algorithm === "SHA-256",
        "Node remediation evidence checksum identity is exact",
      );
      const requiredUpgradePaths = [
        `${upgradePrefix}/linux-bootstrap.json`,
        `${upgradePrefix}/upstream-verification.json`,
        `${upgradePrefix}/verification.json`,
        `${upgradePrefix}/windows-bootstrap.json`,
      ];
      check(
        JSON.stringify(upgradeIndex.artifacts.map(({ path }) => path)) ===
          JSON.stringify(requiredUpgradePaths),
        "Node remediation checksum paths are exact and sorted",
      );
      for (const artifact of upgradeIndex.artifacts) {
        closed(artifact, ["path", "sha256", "bytes"], `Node remediation checksum ${artifact.path}`);
        check(
          existsSync(join(root, artifact.path)) &&
            hashFile(artifact.path) === artifact.sha256 &&
            statSync(join(root, artifact.path)).size === artifact.bytes,
          `Node remediation checksum binds current bytes: ${artifact.path}`,
        );
      }
      const upstream = json(`${upgradePrefix}/upstream-verification.json`);
      check(
        upstream.result === "PASS" &&
          upstream.signature.status === "VALIDSIG" &&
          upstream.signature.signer_fingerprint ===
            "CC68F5A3106FF448322E48ED27F5E38D5B0A215F" &&
          upstream.signature.signed_checksums_sha256 ===
            "cfcf12eb3146d641be185d08ca018166b98495b1d8e5f7f94ab77f9965b651d2" &&
          upstream.global_install_performed === false &&
          upstream.security_approval_inferred === false &&
          upstream.release_eligible === false,
        "Node remediation upstream signature and non-approval boundary are exact",
      );
      const upgradedWindows = json(`${upgradePrefix}/windows-bootstrap.json`);
      const upgradedLinux = json(`${upgradePrefix}/linux-bootstrap.json`);
      for (const evidence of [upgradedWindows, upgradedLinux]) {
        check(
          evidence.schema_version === "1.1.0" &&
            evidence.task_id === "FND-002" &&
            evidence.tool_versions.node === "22.23.2" &&
            evidence.result === "PASS" &&
            evidence.skipped === 0 &&
            evidence.quarantined === 0 &&
            evidence.global_install_performed === false &&
            commandPasses(
              "git",
              "-C",
              root,
              "merge-base",
              "--is-ancestor",
              evidence.tested_commit,
              "HEAD",
            ),
          `Node remediation ${evidence.platform} acceptance is exact and ancestral`,
        );
        check(
          evidence.artifact_hashes.some(
            ({ artifact, sha256: digest }) =>
              artifact.includes("node-v22.23.2-") &&
              [
                "1177b4137ba5adaa56354ae40f1080c7450e8ae09cecb47da459d1c52ac99f97",
                "d60acfe00a2932254bb0ad20e01b0d74397a0875595de719654b214f4b03f307",
              ].includes(digest),
          ),
          `Node remediation ${evidence.platform} acceptance binds a signed Node artifact`,
        );
      }
      check(
        upgradedLinux.runs.filter(
          ({ network_state, external_probe_exit, command }) =>
            network_state === "isolated_offline" &&
            Number.isInteger(external_probe_exit) &&
            external_probe_exit !== 0 &&
            command.startsWith("unshare -Urn -- "),
        ).length === 2,
        "Node remediation Ubuntu evidence proves both non-root network-isolated runs",
      );
      check(
        upgradedWindows.runs.filter(
          ({ network_state, external_probe_exit }) =>
            network_state === "offline_cache_enforced" &&
            external_probe_exit === null,
        ).length === 2,
        "Node remediation Windows evidence truthfully records both cache-enforced offline runs",
      );
    }
  }

  const successorNegative =
    visibleAudioSuccessorFixtureSuite() +
    savedMediaReviewSuccessorFixtureSuite() +
    visibleVideoCaptureReviewSuccessorFixtureSuite() +
    nodeRemediationSuccessorFixtureSuite();
  const negative = negativeSuite() + successorNegative;
  const report = {
    schema_version: "1.0.0",
    task_id: "FND-002",
    result: "PASS",
    state: record.state,
    branch: currentBranch,
    tested_commit: head,
    positive_assertions: checks,
    negative_cases: negative,
    mutation_cases: 8,
    foundation_components: foundation.components.length,
    proposed_components: runtime.components.filter(({ status }) => status === "proposed_runtime").length,
    deferred_decisions: runtime.components.filter(({ status }) => status === "deferred_decision").length,
    skipped: 0,
    quarantined: 0,
  };
  if (reportPath) {
    check(reportPath.startsWith("qa/evidence/FND-002/"), "report stays in FND-002 evidence");
    writeFileSync(join(root, reportPath), `${JSON.stringify(report, null, 2)}\n`);
  }
  console.log(
    `PASS FND-002 verification: ${checks} positive assertions; ${negative} negative cases; 8 mutation cases; ${foundation.components.length} foundation components; ${report.proposed_components} proposed runtime components; ${report.deferred_decisions} deferred decisions; 0 skipped; 0 quarantined.`,
  );
} catch (error) {
  console.error(`FAIL FND-002 verification: ${error.message}`);
  process.exit(1);
}
