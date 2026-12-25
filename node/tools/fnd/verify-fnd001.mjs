import { execFileSync, spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import {
  existsSync,
  readFileSync,
  readdirSync,
  statSync,
} from "node:fs";
import { dirname, join, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "../..");
const ownerPrincipal = "019f9991-70b7-73d9-9473-1a5ae36dc4cd";
const primaryBranch = "fnd/FND-001-repository-foundation";
const evidenceBranch = "fnd/FND-001-evidence";
const exactBranches = new Set([primaryBranch, evidenceBranch]);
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
  "prototype/PROTO-ACT-001-implementation",
  "prototype/PROTO-ACT-001-evidence",
  "prototype/PROTO-ACT-001-final-state",
  "prototype/PROTO-ACT-001-post-merge-repair",
  "simulated/PROTO-ACT-001-main",
  "governance/PROTO-ACT-001-EXECUTION-ENABLEMENT-001-repair",
  "governance/SOLO-D1-PRIVATE-DEMO-AMENDMENT-001-implementation",
  "governance/SOLO-D1-PRIVATE-DEMO-AMENDMENT-001-evidence",
  "governance/SOLO-D1-PRIVATE-DEMO-AMENDMENT-001-final-state",
  "demo/DEMO-ACT-001-implementation",
  "demo/DEMO-ACT-001-evidence",
  "demo/DEMO-ACT-001-final-state",
  "demo/DEMO-ACT-001-post-merge-repair",
  "simulated/DEMO-ACT-001-main",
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
const manifestHash =
  "c9606fb3d0b413d1ff9c256a56725244ba2471ab87e88b05e21d70e3fd466e53";
const exceptionId = "EXC-019f99a5-9682-7935-a996-270e4be79b7a";

const requiredDirectories = [
  "apps/android",
  "apps/pwa",
  "apps/admin",
  "services/core-api",
  "services/admin-api",
  "services/evidence-worker",
  "services/notification-worker",
  "services/privacy-worker",
  "services/content-publisher",
  "services/realtime-bootstrap",
  "config/realtime",
  "packages/api-contracts",
  "packages/content-schema",
  "packages/crypto-test-vectors",
  "packages/design-tokens",
  "packages/test-fixtures",
  "infra/terraform",
  "infra/terraform/admin-plane",
  "infra/terraform/realtime",
  "ops/runbooks",
  "security/threat-models",
  "docs/spec",
  "legal/approved-notices",
  "compliance",
  "qa",
  "docs/adr",
];

const markerPaths = [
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
];

const markerSet = new Set(markerPaths);
const androidStructuralMarker = "apps/android/.gitkeep";
const fnd002FoundationSet = new Set([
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
const skeletonRoots = [
  "apps",
  "services",
  "config",
  "packages",
  "infra",
  "ops",
  "security",
  "legal",
];

const allowedExactPaths = new Set([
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
  ...markerPaths,
]);

let checks = 0;
let negativeCases = 0;
let positiveCases = 0;
let mutationCases = 0;

function check(condition, message) {
  checks += 1;
  if (!condition) {
    throw new Error(`check ${checks} failed: ${message}`);
  }
}

function rejectUnless(condition, message) {
  if (!condition) throw new Error(message);
}

function expectReject(name, action) {
  let rejected = false;
  try {
    action();
  } catch {
    rejected = true;
  }
  check(rejected, `negative case is rejected: ${name}`);
  negativeCases += 1;
}

function expectMutationReject(name, action) {
  let rejected = false;
  try {
    action();
  } catch {
    rejected = true;
  }
  check(rejected, `mutation case is rejected: ${name}`);
  mutationCases += 1;
}

function text(path) {
  return readFileSync(join(root, path), "utf8");
}

function json(path) {
  return JSON.parse(text(path));
}

function sha256(value) {
  return createHash("sha256").update(value).digest("hex");
}

function git(args, encoding = "utf8") {
  return execFileSync("git", ["-C", root, ...args], {
    encoding,
    stdio: ["ignore", "pipe", "pipe"],
  });
}

function gitSucceeds(args) {
  const result = spawnSync("git", ["-C", root, ...args], {
    encoding: "utf8",
    stdio: ["ignore", "pipe", "pipe"],
  });
  return result.status === 0;
}

function normalizedLines(value) {
  return value
    .trim()
    .split(/\r?\n/)
    .filter(Boolean)
    .map((path) => path.replaceAll("\\", "/"));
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

function hasMergeEvidence(evidence) {
  return (
    evidence.some((value) =>
      /^https:\/\/github\.com\/mohsinfd\/nyaya-saathi\/pull\/[0-9]+$/.test(
        value,
      ),
    ) &&
    evidence.some((value) => /^git:[0-9a-f]{40}#main$/.test(value)) &&
    evidence.some((value) =>
      /^sha256:[0-9a-f]{64}#qa\/evidence\/FND-001\/verification\.json$/.test(
        value,
      ),
    )
  );
}

function validateLifecycle(context) {
  const {
    state,
    owner,
    recordedBranch,
    currentBranch,
    clean,
    mainSynchronized,
    originMainAncestor,
    evidence,
    downstreamTask,
  } = context;

  if (state === "READY") {
    rejectUnless(owner === null, "READY owner must be null");
    rejectUnless(recordedBranch === null, "READY branch must be null");
    rejectUnless(currentBranch === "main", "READY must be on main");
    rejectUnless(mainSynchronized, "READY main must be synchronized");
    rejectUnless(clean, "READY worktree must be clean");
    return;
  }

  if (state === "IN_PROGRESS") {
    rejectUnless(owner === ownerPrincipal, "IN_PROGRESS owner is exact");
    rejectUnless(
      exactBranches.has(recordedBranch),
      "IN_PROGRESS branch is one of the two exact FND-001 branches",
    );
    rejectUnless(
      currentBranch === recordedBranch,
      "current branch matches the recorded FND-001 branch",
    );
    rejectUnless(clean, "IN_PROGRESS worktree must be clean");
    rejectUnless(
      originMainAncestor,
      "origin/main is an ancestor of the task branch",
    );
    return;
  }

  if (state === "DONE_EVIDENCED") {
    rejectUnless(owner === ownerPrincipal, "DONE_EVIDENCED owner is exact");
    rejectUnless(recordedBranch === null, "DONE_EVIDENCED branch is null");
    if (downstreamTask) {
      const exactPrototypeLifecycle =
        downstreamTask.executionClass === "solo_d0_prototype" &&
        prototypeGovernanceBranches.has(downstreamTask.branch);
      const stagedFnd006Finalization =
        downstreamTask.finalizing === true &&
        downstreamTask.state === "DONE_EVIDENCED" &&
        downstreamTask.owner === ownerPrincipal &&
        downstreamTask.branch === null;
      const stagedNodeRemediation =
        downstreamTask.remediating === true &&
        downstreamTask.state === "DONE_EVIDENCED" &&
        downstreamTask.owner === ownerPrincipal &&
        downstreamTask.branch === null &&
        downstreamTask.finalBranch === "fnd/FND-002-toolchain-bom";
      rejectUnless(
        stagedFnd006Finalization ||
          stagedNodeRemediation ||
          exactPrototypeLifecycle ||
          (downstreamTask.state === "IN_PROGRESS" &&
            downstreamTask.owner === ownerPrincipal &&
            new Set([
              "fnd/FND-005-requirements-traceability",
              "fnd/FND-005-evidence",
              "fnd/FND-002-toolchain-bom",
              "fnd/FND-002-evidence",
              "fnd/FND-002-final-state",
              "fnd/FND-006-compliance-registers",
              "fnd/FND-006-evidence",
              "fnd/FND-009-adr-governance",
              "fnd/FND-009-evidence",
              "fnd/FND-009-final-state",
              "fnd/FND-011-release-manifest",
              "fnd/FND-011-evidence",
              "fnd/FND-011-final-state",
              "governance/solo-d0-prototype-exception",
              "governance/solo-d0-prototype-evidence",
              "governance/solo-d0-prototype-final",
            ]).has(downstreamTask.branch)),
        "downstream context is an exact active foundation or prototype-governance task",
      );
      rejectUnless(
        currentBranch ===
          (stagedFnd006Finalization || stagedNodeRemediation
            ? downstreamTask.finalBranch
            : downstreamTask.branch),
        "current branch matches the exact downstream foundation branch",
      );
      rejectUnless(
        originMainAncestor,
        "origin/main is an ancestor of the downstream foundation branch",
      );
    } else {
      rejectUnless(currentBranch === "main", "DONE_EVIDENCED is on main");
      rejectUnless(mainSynchronized, "DONE_EVIDENCED main is synchronized");
    }
    rejectUnless(clean, "DONE_EVIDENCED worktree is clean");
    rejectUnless(hasMergeEvidence(evidence), "merge evidence is complete");
    return;
  }

  throw new Error(`unsupported FND-001 lifecycle state: ${state}`);
}

function pathIsAllowed(path) {
  return (
    allowedExactPaths.has(path) ||
    path.startsWith(".github/ISSUE_TEMPLATE/") ||
    path.startsWith("qa/evidence/FND-001/") ||
    path.startsWith("docs/adr/")
  );
}

function validateChangedPaths(paths) {
  for (const path of paths) {
    rejectUnless(!path.startsWith("docs/spec/"), "docs/spec is immutable");
    rejectUnless(
      !path.startsWith(".github/workflows/"),
      "GitHub Actions are outside FND-001",
    );
    rejectUnless(
      !/(^|\/)(package\.json|pnpm-lock\.yaml)$/.test(path),
      "dependency manifests are outside FND-001",
    );
    rejectUnless(
      !/(^|\/)gradle(\/|$)/.test(path),
      "Gradle files are outside FND-001",
    );
    rejectUnless(
      !/\.(kt|tsx|ts)$/i.test(path),
      "application source extensions are outside FND-001",
    );
    rejectUnless(pathIsAllowed(path), `path is outside FND-001: ${path}`);
  }
}

function validateSkeletonEntries(
  entries,
  lane = json("compliance/prototype-lane.yaml"),
  policy = json("qa/governance/prototype-policy.json"),
  coverageScaleActive = false,
) {
  const activityAuthorization = policy.activity_authorizations?.find(
    ({ prototype_activity_id: id }) => id === "PROTO-ACT-001",
  );
  const privateDemoAuthorization =
    policy.private_demo_activity_authorizations?.find(
      ({ activity_id: id }) => id === "DEMO-ACT-001",
    );
  const prototypeIsRegistered =
    lane.activity_count === 1 &&
    lane.activities?.length === 1 &&
    lane.activities[0]?.prototype_activity_id === "PROTO-ACT-001";
  const privateDemoIsRegistered =
    lane.private_demo?.activity_count === 1 &&
    lane.private_demo?.activities?.length === 1 &&
    lane.private_demo.activities[0]?.activity_id === "DEMO-ACT-001";
  const patternMatches = (path, pattern) =>
    pattern.endsWith("/**")
      ? path.startsWith(pattern.slice(0, -2))
      : path === pattern;
  const paths = entries.map(({ path }) => path);
  rejectUnless(
    new Set(paths).size === paths.length,
    "skeleton paths must be unique",
  );
  rejectUnless(
    lane.activity_count === lane.activities?.length,
    "prototype activity count must match its activity records",
  );
  rejectUnless(
    lane.activity_count === 0 || lane.activity_count === 1,
    "prototype lane permits at most one activity",
  );
  rejectUnless(
    activityAuthorization.capacity.max_total_activities === 1 &&
      activityAuthorization.capacity.max_concurrent_activities === 1 &&
      activityAuthorization.capacity.max_features === 0,
    "prototype capacity remains one activity and zero features",
  );
  rejectUnless(
    lane.production_eligible === false &&
      lane.pilot_eligible === false &&
      lane.release_eligible === false,
    "prototype lane remains ineligible for pilot, production, and release",
  );
  const activity = lane.activities?.[0];
  if (prototypeIsRegistered) {
    rejectUnless(
      ["in_progress", "done_evidenced"].includes(activity.status),
      "PROTO-ACT-001 must be in progress or done evidenced",
    );
    rejectUnless(
      JSON.stringify(activity.data_classes) === JSON.stringify(["D0"]),
      "PROTO-ACT-001 remains D0-only",
    );
    rejectUnless(
      Array.isArray(activity.permissions) && activity.permissions.length === 0,
      "PROTO-ACT-001 retains zero permissions",
    );
    rejectUnless(
      activity.runtime_egress === "deny_all",
      "PROTO-ACT-001 retains deny-all runtime networking",
    );
    rejectUnless(
      activity.canonical_packets_completed.length === 0 &&
        activity.gates_satisfied.length === 0,
      "PROTO-ACT-001 claims no canonical completion or gate",
    );
  } else {
    rejectUnless(
      lane.activity_count === 0 && lane.activities?.length === 0,
      "only exact PROTO-ACT-001 registration may consume activity capacity",
    );
  }
  if (privateDemoIsRegistered) {
    const demoActivity = lane.private_demo.activities[0];
    rejectUnless(
      lane.private_demo.amendment_state === "DONE_EVIDENCED" &&
        privateDemoAuthorization?.execution_class ===
          "solo_d1_private_demo" &&
        privateDemoAuthorization.permissions.length === 0 &&
        privateDemoAuthorization.runtime_egress === "deny_all" &&
        privateDemoAuthorization.persistence === "deny_all" &&
        ["IN_PROGRESS", "DONE_EVIDENCED"].includes(demoActivity.status) &&
        demoActivity.permissions.length === 0 &&
        demoActivity.runtime_egress === "deny_all" &&
        demoActivity.persistence === "deny_all" &&
        demoActivity.release_eligible === false,
      "only exact deny-all DEMO-ACT-001 may extend the Android skeleton",
    );
  } else {
    rejectUnless(
      (lane.private_demo?.activity_count ?? 0) === 0 &&
        (lane.private_demo?.activities?.length ?? 0) === 0,
      "private-demo skeleton overlay permits at most one exact activity",
    );
  }
  for (const { path, size } of entries) {
    rejectUnless(
      markerSet.has(path) ||
        fnd002FoundationSet.has(path) ||
        (prototypeIsRegistered &&
          [
            ...activityAuthorization.allowed_paths,
            ...(privateDemoIsRegistered
              ? privateDemoAuthorization.allowed_paths
              : []),
            ...(coverageScaleActive
              ? ["apps/android/src/main/assets/coverage-scale-cards.json"]
              : []),
          ].some((pattern) => patternMatches(path, pattern))),
      `unexpected skeleton file: ${path}`,
    );
    if (markerSet.has(path)) {
      rejectUnless(size === 0, `structural marker must be zero bytes: ${path}`);
    } else if (fnd002FoundationSet.has(path)) {
      rejectUnless(size > 0, `FND-002 inventory must be non-empty: ${path}`);
    } else {
      rejectUnless(
        path.startsWith("apps/android/"),
        `prototype skeleton file must remain under apps/android: ${path}`,
      );
    }
  }
  const requiredMarkers = prototypeIsRegistered
    ? markerPaths.filter((path) => path !== androidStructuralMarker)
    : markerPaths;
  for (const marker of requiredMarkers) {
    rejectUnless(paths.includes(marker), `required structural marker: ${marker}`);
  }
  if (prototypeIsRegistered) {
    rejectUnless(
      !paths.includes(androidStructuralMarker),
      "active PROTO-ACT-001 must remove the Android structural marker",
    );
  } else {
    rejectUnless(
      paths.includes(androidStructuralMarker),
      "pre-start state must retain the Android structural marker",
    );
    rejectUnless(
      paths.filter(
        (path) =>
          path.startsWith("apps/android/") &&
          path !== androidStructuralMarker,
      ).length === 0,
      "Android source must be absent before PROTO-ACT-001 starts",
    );
  }
  rejectUnless(
    paths.includes("legal/approved-notices/.gitkeep"),
    "legal approved-notices structural marker is present",
  );
  rejectUnless(
    paths.filter((path) => path.startsWith("legal/approved-notices/")).length ===
      1,
    "legal approved-notices contains no sibling file",
  );
}

function validateException({
  state,
  expiresAt,
  fnd004Started,
  productionBoundaryViolated,
}) {
  rejectUnless(state === "APPROVED", "exception must remain APPROVED");
  rejectUnless(Date.now() < Date.parse(expiresAt), "exception is not expired");
  rejectUnless(!fnd004Started, "FND-004 has not started");
  rejectUnless(
    !productionBoundaryViolated,
    "no production credential, provider, or deployment exists",
  );
}

const livePrototypePolicy = json("qa/governance/prototype-policy.json");
const activityAuthorizationFixture =
  livePrototypePolicy.activity_authorizations.find(
    ({ prototype_activity_id: id }) => id === "PROTO-ACT-001",
  );
const preStartLaneFixture = {
  activity_count: 0,
  activities: [],
  pilot_eligible: false,
  production_eligible: false,
  release_eligible: false,
};
const activityFixture = (status) => ({
  prototype_activity_id: "PROTO-ACT-001",
  status,
  data_classes: ["D0"],
  permissions: [],
  runtime_egress: "deny_all",
  canonical_packets_completed: [],
  gates_satisfied: [],
});
const activeLaneFixture = (status) => ({
  ...preStartLaneFixture,
  activity_count: 1,
  activities: [activityFixture(status)],
});
const markerEntriesFixture = (includeAndroid = true) =>
  markerPaths
    .filter((path) => includeAndroid || path !== androidStructuralMarker)
    .map((path) => ({ path, size: 0 }));
const activeEntriesFixture = () => [
  ...markerEntriesFixture(false),
  { path: "apps/android/src/main/AndroidManifest.xml", size: 1 },
];
for (const [name, lane, entries] of [
  ["pre-start", preStartLaneFixture, markerEntriesFixture()],
  ["IN_PROGRESS", activeLaneFixture("in_progress"), activeEntriesFixture()],
  [
    "DONE_EVIDENCED",
    activeLaneFixture("done_evidenced"),
    activeEntriesFixture(),
  ],
]) {
  validateSkeletonEntries(entries, lane, livePrototypePolicy);
  check(true, `structural-marker positive case passes: ${name}`);
  positiveCases += 1;
}
const privateDemoLaneFixture = {
  ...activeLaneFixture("done_evidenced"),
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
validateSkeletonEntries(
  [
    ...activeEntriesFixture(),
    {
      path: "apps/android/src/main/assets/private-demo-content.json",
      size: 1,
    },
  ],
  privateDemoLaneFixture,
  livePrototypePolicy,
);
check(true, "structural-marker positive case passes: D1 demo overlay");
positiveCases += 1;

expectReject("Android marker deleted without an activity", () =>
  validateSkeletonEntries(
    markerEntriesFixture(false),
    preStartLaneFixture,
    livePrototypePolicy,
  ),
);
expectReject("Android marker retained alongside Android source", () =>
  validateSkeletonEntries(
    [
      ...markerEntriesFixture(),
      { path: "apps/android/src/main/AndroidManifest.xml", size: 1 },
    ],
    activeLaneFixture("in_progress"),
    livePrototypePolicy,
  ),
);
expectReject("another FND-001 marker deleted", () =>
  validateSkeletonEntries(
    activeEntriesFixture().filter(
      ({ path }) => path !== "apps/pwa/.gitkeep",
    ),
    activeLaneFixture("in_progress"),
    livePrototypePolicy,
  ),
);
expectReject("unauthorized Android file in active activity", () =>
  validateSkeletonEntries(
    [
      ...markerEntriesFixture(false),
      { path: "apps/android/Unauthorized.java", size: 1 },
    ],
    activeLaneFixture("in_progress"),
    livePrototypePolicy,
  ),
);
expectReject("D1 asset without active private-demo activity", () =>
  validateSkeletonEntries(
    [
      ...activeEntriesFixture(),
      {
        path: "apps/android/src/main/assets/private-demo-content.json",
        size: 1,
      },
    ],
    activeLaneFixture("done_evidenced"),
    livePrototypePolicy,
  ),
);
expectReject("second prototype activity", () =>
  validateSkeletonEntries(
    activeEntriesFixture(),
    {
      ...activeLaneFixture("in_progress"),
      activity_count: 2,
      activities: [
        activityFixture("in_progress"),
        activityFixture("in_progress"),
      ],
    },
    livePrototypePolicy,
  ),
);
expectReject("production eligibility", () =>
  validateSkeletonEntries(
    activeEntriesFixture(),
    { ...activeLaneFixture("in_progress"), production_eligible: true },
    livePrototypePolicy,
  ),
);
expectReject("release eligibility", () =>
  validateSkeletonEntries(
    activeEntriesFixture(),
    { ...activeLaneFixture("in_progress"), release_eligible: true },
    livePrototypePolicy,
  ),
);
expectReject("non-D0 prototype data", () =>
  validateSkeletonEntries(
    activeEntriesFixture(),
    {
      ...activeLaneFixture("in_progress"),
      activities: [
        { ...activityFixture("in_progress"), data_classes: ["D1"] },
      ],
    },
    livePrototypePolicy,
  ),
);
expectReject("prototype permission", () =>
  validateSkeletonEntries(
    activeEntriesFixture(),
    {
      ...activeLaneFixture("in_progress"),
      activities: [
        {
          ...activityFixture("in_progress"),
          permissions: ["android.permission.INTERNET"],
        },
      ],
    },
    livePrototypePolicy,
  ),
);
expectReject("prototype runtime networking", () =>
  validateSkeletonEntries(
    activeEntriesFixture(),
    {
      ...activeLaneFixture("in_progress"),
      activities: [
        { ...activityFixture("in_progress"), runtime_egress: "internet" },
      ],
    },
    livePrototypePolicy,
  ),
);
expectMutationReject("one-byte retained-marker mutation", () =>
  validateSkeletonEntries(
    activeEntriesFixture().map((entry) =>
      entry.path === "apps/pwa/.gitkeep" ? { ...entry, size: 1 } : entry,
    ),
    activeLaneFixture("in_progress"),
    livePrototypePolicy,
  ),
);
expectMutationReject("one-byte feature-capacity mutation", () =>
  validateSkeletonEntries(
    activeEntriesFixture(),
    activeLaneFixture("in_progress"),
    {
      ...livePrototypePolicy,
      activity_authorizations: [
        {
          ...activityAuthorizationFixture,
          capacity: {
            ...activityAuthorizationFixture.capacity,
            max_features: 1,
          },
        },
      ],
    },
  ),
);
expectMutationReject("one-byte activity-count mutation", () =>
  validateSkeletonEntries(
    activeEntriesFixture(),
    { ...activeLaneFixture("in_progress"), activity_count: 2 },
    livePrototypePolicy,
  ),
);
expectMutationReject("one-byte Android path mutation", () =>
  validateSkeletonEntries(
    [
      ...markerEntriesFixture(false),
      { path: "xpps/android/src/main/AndroidManifest.xml", size: 1 },
    ],
    activeLaneFixture("in_progress"),
    livePrototypePolicy,
  ),
);
expectMutationReject("one-byte D1 permission mutation", () => {
  const mutated = structuredClone(privateDemoLaneFixture);
  mutated.private_demo.activities[0].permissions = [
    "android.permission.INTERNET",
  ];
  validateSkeletonEntries(
    [
      ...activeEntriesFixture(),
      {
        path: "apps/android/src/main/assets/private-demo-content.json",
        size: 1,
      },
    ],
    mutated,
    livePrototypePolicy,
  );
});

const validInProgress = {
  state: "IN_PROGRESS",
  owner: ownerPrincipal,
  recordedBranch: primaryBranch,
  currentBranch: primaryBranch,
  clean: true,
  mainSynchronized: false,
  originMainAncestor: true,
  evidence: [exceptionId],
};
const validReady = {
  state: "READY",
  owner: null,
  recordedBranch: null,
  currentBranch: "main",
  clean: true,
  mainSynchronized: true,
  originMainAncestor: true,
  evidence: [exceptionId],
};
const validDone = {
  state: "DONE_EVIDENCED",
  owner: ownerPrincipal,
  recordedBranch: null,
  currentBranch: "main",
  clean: true,
  mainSynchronized: true,
  originMainAncestor: true,
  evidence: [
    exceptionId,
    "https://github.com/mohsinfd/nyaya-saathi/pull/5",
    "git:0000000000000000000000000000000000000000#main",
    `sha256:${"0".repeat(64)}#qa/evidence/FND-001/verification.json`,
  ],
};

expectReject("arbitrary task branch", () =>
  validateLifecycle({
    ...validInProgress,
    recordedBranch: "fnd/FND-001-arbitrary",
    currentBranch: "fnd/FND-001-arbitrary",
  }),
);
expectReject("task branch not descending from origin/main", () =>
  validateLifecycle({ ...validInProgress, originMainAncestor: false }),
);
expectReject("arbitrary downstream FND-009 branch", () =>
  validateLifecycle({
    ...validDone,
    currentBranch: "fnd/FND-009-arbitrary",
    mainSynchronized: false,
    downstreamTask: {
      state: "IN_PROGRESS",
      owner: ownerPrincipal,
      branch: "fnd/FND-009-arbitrary",
    },
  }),
);
expectReject("READY with an owner", () =>
  validateLifecycle({ ...validReady, owner: ownerPrincipal }),
);
expectReject("READY with a branch", () =>
  validateLifecycle({ ...validReady, recordedBranch: primaryBranch }),
);
expectReject("IN_PROGRESS without the exact owner", () =>
  validateLifecycle({ ...validInProgress, owner: "wrong-principal" }),
);
expectReject("IN_PROGRESS without the exact recorded branch", () =>
  validateLifecycle({ ...validInProgress, recordedBranch: evidenceBranch }),
);
expectReject("DONE_EVIDENCED without merge evidence", () =>
  validateLifecycle({ ...validDone, evidence: [exceptionId] }),
);
expectReject("dirty worktree", () =>
  validateLifecycle({ ...validInProgress, clean: false }),
);
expectReject("non-empty .gitkeep", () =>
  validateSkeletonEntries(
    markerPaths.map((path) => ({
      path,
      size: path === "apps/android/.gitkeep" ? 1 : 0,
    })),
  ),
);
expectReject("sibling under legal/approved-notices", () =>
  validateSkeletonEntries([
    ...markerPaths.map((path) => ({ path, size: 0 })),
    { path: "legal/approved-notices/notice.md", size: 0 },
  ]),
);
expectReject("source code in a skeleton directory", () =>
  validateChangedPaths(["apps/android/Main.kt"]),
);
expectReject("docs/spec modification", () =>
  validateChangedPaths(["docs/spec/00_README_AND_GOVERNING_DECISIONS.md"]),
);
expectReject("expired solo-private exception", () =>
  validateException({
    state: "APPROVED",
    expiresAt: "2000-01-01T00:00:00Z",
    fnd004Started: false,
    productionBoundaryViolated: false,
  }),
);
expectReject("terminated solo-private exception", () =>
  validateException({
    state: "SUPERSEDED",
    expiresAt: "2999-01-01T00:00:00Z",
    fnd004Started: false,
    productionBoundaryViolated: false,
  }),
);

const missingSwitch = spawnSync(
  "powershell",
  [
    "-NoProfile",
    "-ExecutionPolicy",
    "Bypass",
    "-File",
    join(root, "tools/github/verify-wave0-hosted.ps1"),
  ],
  {
    cwd: root,
    encoding: "utf8",
    stdio: ["ignore", "pipe", "pipe"],
  },
);
check(
  missingSwitch.status !== 0 &&
    `${missingSwitch.stdout}${missingSwitch.stderr}`.includes(
      "explicit solo-private exception switch is required",
    ),
  "hosted verification rejects a missing -SoloPrivateException",
);
negativeCases += 1;

const hostedSelfTest = spawnSync(
  "powershell",
  [
    "-NoProfile",
    "-ExecutionPolicy",
    "Bypass",
    "-File",
    join(root, "tools/github/verify-wave0-hosted.ps1"),
    "-SoloPrivateException",
    "-ContractSelfTest",
  ],
  {
    cwd: root,
    encoding: "utf8",
    stdio: ["ignore", "pipe", "pipe"],
  },
);
check(
  hostedSelfTest.status === 0 &&
    hostedSelfTest.stdout.includes(
      "PASS Hosted Wave 0 FND-001 contract self-test",
    ),
  `hosted verifier contract self-test passes: ${hostedSelfTest.stderr.trim()}`,
);

const buildState = json("compliance/build-state.yaml");
const fnd = buildState.work_packets["FND-001"];
const fnd002 = buildState.work_packets["FND-002"];
const fnd005 = buildState.work_packets["FND-005"];
const fnd006 = buildState.work_packets["FND-006"];
const fnd009 = buildState.work_packets["FND-009"];
const fnd011 = buildState.work_packets["FND-011"];
check(fnd !== undefined, "FND-001 exists in build state");
check(
  buildState.spec.manifest_sha256 === manifestHash,
  "build state retains the immutable specification manifest",
);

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
validateLifecycle({
  state: fnd.state,
  owner: fnd.owner,
  recordedBranch: fnd.branch,
  currentBranch,
  clean,
  mainSynchronized,
  originMainAncestor,
  evidence: fnd.evidence,
  downstreamTask:
    prototypeGovernanceBranches.has(currentBranch)
      ? {
          executionClass: "solo_d0_prototype",
          state: "IN_PROGRESS",
          owner: ownerPrincipal,
          branch: currentBranch,
        }
      : fnd002?.state === "DONE_EVIDENCED" &&
        fnd002.owner === ownerPrincipal &&
        fnd002.branch === null &&
        currentBranch === "fnd/FND-002-toolchain-bom" &&
        json("compliance/exceptions.yaml").exceptions.some(
          ({ exception_id, state }) =>
            exception_id === "NODE-2026-07-PENDING-SECURITY-001" &&
            state === "CLOSED_REMEDIATED",
        ) &&
        json("package.json").engines.node === "22.23.2"
      ? {
          state: fnd002.state,
          owner: fnd002.owner,
          branch: fnd002.branch,
          remediating: true,
          finalBranch: "fnd/FND-002-toolchain-bom",
        }
      : fnd002?.state === "IN_PROGRESS" ||
    (fnd002?.state === "DONE_EVIDENCED" &&
      currentBranch === "fnd/FND-002-final-state")
      ? {
          state: fnd002.state,
          owner: fnd002.owner,
          branch: fnd002.branch,
          finalizing: fnd002.state === "DONE_EVIDENCED",
          finalBranch: "fnd/FND-002-final-state",
        }
      : fnd011?.state === "IN_PROGRESS" ||
    (fnd011?.state === "DONE_EVIDENCED" &&
      currentBranch === "fnd/FND-011-final-state")
      ? {
          state: fnd011.state,
          owner: fnd011.owner,
          branch: fnd011.branch,
          finalizing: fnd011.state === "DONE_EVIDENCED",
          finalBranch: "fnd/FND-011-final-state",
        }
      : fnd009?.state === "IN_PROGRESS" ||
    (fnd009?.state === "DONE_EVIDENCED" &&
      currentBranch === "fnd/FND-009-final-state")
      ? {
          state: fnd009.state,
          owner: fnd009.owner,
          branch: fnd009.branch,
          finalizing: fnd009.state === "DONE_EVIDENCED",
          finalBranch: "fnd/FND-009-final-state",
        }
      : fnd006?.state === "IN_PROGRESS" ||
    (fnd006?.state === "DONE_EVIDENCED" &&
      currentBranch === "fnd/FND-006-evidence")
      ? {
          state: fnd006.state,
          owner: fnd006.owner,
          branch: fnd006.branch,
          finalizing: fnd006.state === "DONE_EVIDENCED",
          finalBranch: "fnd/FND-006-evidence",
        }
      : fnd005?.state === "IN_PROGRESS"
      ? {
          state: fnd005.state,
          owner: fnd005.owner,
          branch: fnd005.branch,
        }
      : null,
});
check(true, `FND-001 lifecycle is valid: ${fnd.state}`);

const verificationEvidence = json("qa/evidence/FND-001/verification.json");
check(verificationEvidence.task_id === "FND-001", "evidence targets FND-001");
check(
  verificationEvidence.spec_manifest_sha256 === manifestHash,
  "evidence pins the adopted manifest",
);
check(
  verificationEvidence.issue_url ===
    "https://github.com/mohsinfd/nyaya-saathi/issues/4",
  "evidence cites the bounded issue",
);
check(
  /^[0-9a-f]{40}$/.test(verificationEvidence.base_commit),
  "evidence records a full base commit",
);
check(
  gitSucceeds(["merge-base", "--is-ancestor", verificationEvidence.base_commit, "HEAD"]),
  "recorded FND-001 base is an ancestor of HEAD",
);

const resolutionPath = verificationEvidence.resolution.path;
check(
  resolutionPath === "qa/evidence/FND-001/BLOCKED-SPEC-RESOLUTION.md",
  "evidence cites the task-scoped resolution",
);
check(existsSync(join(root, resolutionPath)), "resolution artifact exists");
check(
  verificationEvidence.resolution.sha256 === sha256(readFileSync(join(root, resolutionPath))),
  "resolution artifact digest is exact",
);

if (fnd.state === "IN_PROGRESS" && currentBranch === primaryBranch) {
  check(
    verificationEvidence.implementation_merge_commit === null,
    "primary branch does not invent a future merge commit",
  );
}
if (currentBranch === evidenceBranch || fnd.state === "DONE_EVIDENCED") {
  check(
    /^https:\/\/github\.com\/mohsinfd\/nyaya-saathi\/pull\/[0-9]+$/.test(
      verificationEvidence.implementation_pr_url,
    ),
    "post-merge evidence records the implementation PR",
  );
  check(
    /^[0-9a-f]{40}$/.test(
      verificationEvidence.implementation_merge_commit,
    ),
    "post-merge evidence records the implementation merge commit",
  );
  check(
    gitSucceeds([
      "merge-base",
      "--is-ancestor",
      verificationEvidence.implementation_merge_commit,
      "HEAD",
    ]),
    "implementation merge commit is in the current history",
  );
}

let implementationTarget = "HEAD";
if (verificationEvidence.implementation_merge_commit) {
  implementationTarget = verificationEvidence.implementation_merge_commit;
}
const implementationPaths = normalizedLines(
  git([
    "diff",
    "--name-only",
    `${verificationEvidence.base_commit}..${implementationTarget}`,
  ]),
);
validateChangedPaths(implementationPaths);
check(
  implementationPaths.length > 0,
  "FND-001 implementation diff is non-empty",
);
check(
  !implementationPaths.some((path) => path.startsWith("docs/spec/")),
  "FND-001 did not modify docs/spec",
);

if (currentBranch === evidenceBranch) {
  const evidenceBranchPaths = normalizedLines(
    git(["diff", "--name-only", "origin/main..HEAD"]),
  );
  validateChangedPaths(evidenceBranchPaths);
  check(
    evidenceBranchPaths.every(
      (path) =>
        path === "compliance/build-state.yaml" ||
        path === "compliance/external-effects.yaml" ||
        path.startsWith("qa/evidence/FND-001/"),
    ),
    "post-merge evidence branch is governance-only",
  );
}

for (const directory of requiredDirectories) {
  check(
    existsSync(join(root, directory)) && statSync(join(root, directory)).isDirectory(),
    `required document-08 directory exists: ${directory}`,
  );
}

const currentPrototypeLane = json("compliance/prototype-lane.yaml");
const nodeRemediationActive =
  currentBranch === "fnd/FND-002-toolchain-bom" &&
  clean &&
  originMainAncestor &&
  fnd002?.state === "DONE_EVIDENCED" &&
  fnd002.owner === ownerPrincipal &&
  fnd002.branch === null &&
  json("package.json").engines.node === "22.23.2" &&
  json("compliance/exceptions.yaml").exceptions.some(
    ({ exception_id, state }) =>
      exception_id === "NODE-2026-07-PENDING-SECURITY-001" &&
      state === "CLOSED_REMEDIATED",
  );
const requiredLiveMarkers =
  currentPrototypeLane.activity_count === 1
    ? markerPaths.filter((path) => path !== androidStructuralMarker)
    : markerPaths;
for (const marker of requiredLiveMarkers) {
  check(existsSync(join(root, marker)), `structural marker exists: ${marker}`);
  check(statSync(join(root, marker)).size === 0, `marker is zero bytes: ${marker}`);
}
if (currentPrototypeLane.activity_count === 1) {
  check(
    !existsSync(join(root, androidStructuralMarker)),
    "active PROTO-ACT-001 removed the Android structural marker",
  );
}

const skeletonEntries = skeletonRoots.flatMap((directory) =>
  walk(directory).map((path) => ({ path, size: statSync(join(root, path)).size })),
);
validateSkeletonEntries(
  skeletonEntries,
  currentPrototypeLane,
  json("qa/governance/prototype-policy.json"),
  [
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
 ].includes(currentBranch) || coverageAssetOnMain || nodeRemediationActive,
);
const exactFoundationFilesPresent =
  [...fnd002FoundationSet].every((path) =>
    skeletonEntries.some((entry) => entry.path === path),
  ) &&
  requiredLiveMarkers.every((path) =>
    skeletonEntries.some((entry) => entry.path === path),
  );
check(
  exactFoundationFilesPresent &&
    (currentPrototypeLane.activity_count === 1 ||
      skeletonEntries.length === markerPaths.length + fnd002FoundationSet.size),
  "skeleton contains exact FND-001 markers, FND-002 D0 inventories, and only activity-authorized prototype files",
);

const codeowners = text(".github/CODEOWNERS");
for (const ownerPattern of [
  "* @mohsinfd",
  "/README.md @mohsinfd",
  "/CONTRIBUTING.md @mohsinfd",
  "/AGENTS.md @mohsinfd",
  "/.github/ @mohsinfd",
  "/apps/ @mohsinfd",
  "/services/ @mohsinfd",
  "/config/ @mohsinfd",
  "/packages/ @mohsinfd",
  "/infra/ @mohsinfd",
  "/ops/ @mohsinfd",
  "/security/ @mohsinfd",
  "/docs/spec/ @mohsinfd",
  "/docs/adr/ @mohsinfd",
  "/legal/ @mohsinfd",
  "/compliance/ @mohsinfd",
  "/qa/ @mohsinfd",
  "/release/ @mohsinfd",
  "/tools/ @mohsinfd",
]) {
  check(codeowners.includes(ownerPattern), `CODEOWNERS maps ${ownerPattern}`);
}
for (const vacantRole of [
  "legal",
  "security",
  "privacy",
  "evidence",
  "safety",
  "accessibility",
  "platform",
  "QA",
  "operations",
  "advocate-operations",
]) {
  check(
    codeowners.toLowerCase().includes(vacantRole.toLowerCase()),
    `CODEOWNERS records vacant specialist role: ${vacantRole}`,
  );
}
check(
  !/@mohsinfd\s+#.*(legal|security|privacy|evidence)/i.test(codeowners),
  "CODEOWNERS does not assign specialist roles to @mohsinfd",
);

const readme = text("README.md");
for (const safeguard of [
  "permanently free",
  "public-interest",
  "does not provide individual legal advice",
  "Current implementation status",
  "Repository map",
  "Immutable specification",
  "Control and gate model",
  "Verification available now",
  "real personal data",
  "invent legal propositions",
  "production",
]) {
  check(readme.includes(safeguard), `README safeguard exists: ${safeguard}`);
}

const contributing = text("CONTRIBUTING.md");
for (const safeguard of [
  "One work packet per issue and pull request",
  "exact task ID",
  "allowed paths as a closed allowlist",
  "stop",
  "Never commit",
  "real names",
  "realistic personal-data fixtures",
  "NOT LEGAL CONTENT",
  "Do not write, translate, correct, approve, or publish a legal proposition",
  "Testing and evidence",
  "Exception termination",
  "second collaborator",
  "FND-004",
  "production credential",
  "2026-10-25T00:00:00Z",
  "Never force-push",
  "rewrite history",
]) {
  check(
    contributing.includes(safeguard),
    `contribution safeguard exists: ${safeguard}`,
  );
}

for (const requiredControl of [
  ".github/ISSUE_TEMPLATE/config.yml",
  ".github/ISSUE_TEMPLATE/work-packet.yml",
  ".github/pull_request_template.md",
  "tools/fnd/verify-fnd001.mjs",
  "qa/evidence/FND-001/verification.json",
]) {
  check(existsSync(join(root, requiredControl)), `FND-001 control exists: ${requiredControl}`);
}

const exceptionRegister = json("compliance/exceptions.yaml");
const exception = exceptionRegister.exceptions.find(
  ({ exception_id }) => exception_id === exceptionId,
);
check(exception !== undefined, "solo-private exception exists");
const fnd004 = buildState.work_packets["FND-004"];
const providers = json("compliance/providers.yaml");
const productionBoundaryViolated =
  providers.entries.length > 0 ||
  walk(".github/workflows").length > 0 ||
  walk("release").some(
    (path) =>
      ![
        "release/README.md",
        "release/release-manifest.schema.json",
        "release/release-policy.json",
      ].includes(path),
  ) ||
  git(["ls-files"])
    .split(/\r?\n/)
    .some(
      (path) =>
        path &&
        !path.startsWith("docs/spec/") &&
        /(^|\/)(\.env($|\.)|credentials?|production-secrets?)(\/|$)/i.test(path),
    );
validateException({
  state: exception.state,
  expiresAt: exception.expires_at,
  fnd004Started:
    fnd004 !== undefined &&
    !["READY", "BLOCKED_EXTERNAL", "BLOCKED_SPEC"].includes(fnd004.state),
  productionBoundaryViolated,
});
check(true, "solo-private exception remains active and unterminated locally");
check(
  exception.allowed_work_packets.includes("FND-001") &&
    !exception.allowed_work_packets.includes("FND-004"),
  "exception permits FND-001 and forbids FND-004",
);

console.log(
  `PASS FND-001 verification: ${checks} checks; ${positiveCases} structural-marker positive cases; ${negativeCases} negative cases; ${mutationCases} mutation cases; ${requiredDirectories.length}/${requiredDirectories.length} directories; ${requiredLiveMarkers.length}/${requiredLiveMarkers.length} required zero-byte markers; 0 production-eligible feature files.`,
);
