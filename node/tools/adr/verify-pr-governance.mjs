import { execFileSync, spawnSync } from "node:child_process";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import {
  BASELINE_ID,
  GovernanceError,
  SPEC_MANIFEST_SHA256,
  assertSchema,
  canonicalJson,
  decisionScopePayload,
  extractMarkedJson,
  normalizeRepoPath,
  readJson,
  repositoryContext,
  runAdrFixtureSuite,
  sha256,
  validateAdrRecord,
  validatePolicy,
} from "./verify-adrs.mjs";

const PR_BEGIN = "<!-- BEGIN NYAYA-SAATHI-PR-GOVERNANCE -->";
const PR_END = "<!-- END NYAYA-SAATHI-PR-GOVERNANCE -->";
const DR_BEGIN = "<!-- BEGIN NYAYA-SAATHI-DECISION-REQUEST -->";
const DR_END = "<!-- END NYAYA-SAATHI-DECISION-REQUEST -->";
const defaultRoot = resolve(dirname(fileURLToPath(import.meta.url)), "../..");
const shaPattern = /^[0-9a-f]{40}$/u;
const placeholderPattern =
  /(?:<[^>]+>|TASK-ID|TBD|TODO|CHANGEME|PLACEHOLDER)/iu;
const STRUCTURAL_MARKER_REPAIR_BRANCH =
  "governance/PROTO-ACT-001-EXECUTION-ENABLEMENT-001-repair";
const STRUCTURAL_MARKER_REPAIR_APPROVAL_PATH =
  "compliance/approvals/PROTO-ACT-001-STRUCTURAL-MARKER-REPAIR-001.md";
const STRUCTURAL_MARKER_REPAIR_APPROVAL_SHA256 =
  "ce0d4556fb01521f58b77277a8019902f76cfe88ab7d17ca30143006ac67ef83";
const STRUCTURAL_MARKER_REPAIR_ADR =
  "ADR-PROTO-ACT-001-EXECUTION-ENABLEMENT-001";
const STRUCTURAL_MARKER_REPAIR_PATHS = Object.freeze([
  STRUCTURAL_MARKER_REPAIR_APPROVAL_PATH,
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
const STRUCTURAL_MARKER_REPAIR_EXTERNAL_EFFECT =
  "Bounded GitHub issue, governance branches, pull requests and merge commits only.";
const ADR_MAIN_STATE_REPAIR_BRANCH =
  "governance/PROTO-ACT-001-ADR-MAIN-STATE-COMPATIBILITY-001";
const ADR_MAIN_STATE_REPAIR_APPROVAL_PATH =
  "compliance/approvals/PROTO-ACT-001-ADR-MAIN-STATE-COMPATIBILITY-001.md";
const ADR_MAIN_STATE_REPAIR_APPROVAL_SHA256 =
  "e391787c0a69f683e763cef1192607c128373f624ea0208f6b30e29cfd1cf85a";
const ADR_MAIN_STATE_REPAIR_ADR =
  "ADR-PROTO-ACT-001-EXECUTION-ENABLEMENT-001";
const ADR_MAIN_STATE_REPAIR_PATHS = Object.freeze([
  ADR_MAIN_STATE_REPAIR_APPROVAL_PATH,
  "qa/manifest.yaml",
  "tools/adr/verify-adrs.mjs",
  "tools/adr/verify-pr-governance.mjs",
  "tools/github/verify-wave0-hosted.ps1",
  "tools/prototype/verify-proto-act-001.mjs",
  "tools/prototype/verify-solo-d0-lane.mjs",
  "tools/wave0/verify-wave0.mjs",
]);
const ADR_MAIN_STATE_REPAIR_EXTERNAL_EFFECT =
  "Bounded GitHub issue, governance branches, pull requests and merge commits only.";
const DEMO_VERIFIER_REPAIR_BRANCH =
  "governance/DEMO-ACT-001-PRE-MERGE-VERIFIER-COMPATIBILITY-001";
const DEMO_VERIFIER_REPAIR_APPROVAL_PATH =
  "compliance/approvals/DEMO-ACT-001-PRE-MERGE-VERIFIER-COMPATIBILITY-001.md";
const DEMO_VERIFIER_REPAIR_APPROVAL_SHA256 =
  "84835261d70d6e27417c213e04a26214e6861fedaa26819f196c2ca248b6e3e3";
const DEMO_VERIFIER_REPAIR_ADR = "ADR-SOLO-D1-PRIVATE-DEMO-001";
const DEMO_VERIFIER_REPAIR_PATHS = Object.freeze([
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
const DEMO_VERIFIER_REPAIR_EXTERNAL_EFFECT =
  "Bounded GitHub issue, governance branch, pull request and merge commit only.";
const PRIVATE_DEMO_EXTERNAL_EFFECTS = Object.freeze([
  "Build and run the offline private demo on owner-controlled Android test targets.",
  "Open only user-confirmed ACTION_DIAL handoffs to the system dialer for 112 and 15100.",
  "Bounded GitHub issue, demo branches, pull requests and merge commits only.",
]);

function assert(condition, message, exitCode = 1, code) {
  if (!condition) throw new GovernanceError(message, exitCode, code);
}

function unique(values) {
  return new Set(values).size === values.length;
}

function git(root, args, encoding = "utf8") {
  return execFileSync("git", ["-C", root, ...args], {
    encoding,
    stdio: ["ignore", "pipe", "pipe"],
  });
}

function gitSucceeds(root, args) {
  return (
    spawnSync("git", ["-C", root, ...args], {
      encoding: "utf8",
      stdio: ["ignore", "pipe", "pipe"],
    }).status === 0
  );
}

function globRegex(pattern) {
  const escaped = pattern.replace(/[.+^${}()|[\]\\]/gu, "\\$&");
  return new RegExp(
    `^${escaped.replaceAll("**", "\0").replaceAll("*", "[^/]*").replaceAll("\0", ".*")}$`,
    "u",
  );
}

function matches(path, pattern) {
  return globRegex(pattern).test(path);
}

function classifyPath(path, policy) {
  normalizeRepoPath(path);
  const rule = policy.governed_path_rules.find(({ pattern }) =>
    matches(path, pattern),
  );
  assert(Boolean(rule), `path is not governed: ${path}`);
  assert(
    rule.default_disposition !== "reject",
    `unclassified path rejected: ${path}`,
  );
  return rule;
}

function isHardTrigger(path, policy) {
  return policy.hard_trigger_paths.some((pattern) => matches(path, pattern));
}

function isImmutable(path, policy) {
  return policy.immutable_paths.some((pattern) => matches(path, pattern));
}

function parseNameStatus(buffer) {
  const tokens = buffer
    .toString("utf8")
    .split("\0")
    .filter((token) => token.length > 0);
  const entries = [];
  for (let index = 0; index < tokens.length; ) {
    let statusToken = tokens[index++];
    let firstPath;
    if (statusToken.includes("\t")) {
      const split = statusToken.split("\t");
      statusToken = split.shift();
      firstPath = split.join("\t");
    }
    const kind = statusToken[0];
    assert(
      ["A", "M", "D", "R", "C", "T"].includes(kind),
      `unsupported git diff status: ${statusToken}`,
      2,
    );
    const pathCount = kind === "R" || kind === "C" ? 2 : 1;
    const paths = [];
    if (firstPath) paths.push(firstPath);
    while (paths.length < pathCount) {
      assert(index < tokens.length, "incomplete rename/copy diff", 1);
      paths.push(tokens[index++]);
    }
    paths.forEach(normalizeRepoPath);
    entries.push({
      status: kind,
      score:
        kind === "R" || kind === "C"
          ? Number.parseInt(statusToken.slice(1), 10)
          : null,
      paths,
    });
  }
  return entries;
}

function gitDiffEntries(root, base, head) {
  const buffer = execFileSync(
    "git",
    [
      "-C",
      root,
      "diff",
      "--name-status",
      "-z",
      "--find-renames",
      "--find-copies",
      base,
      head,
      "--",
    ],
    { encoding: "buffer", stdio: ["ignore", "pipe", "pipe"] },
  );
  return parseNameStatus(buffer);
}

function changedPaths(entries) {
  return [...new Set(entries.flatMap(({ paths }) => paths))].sort();
}

function validateDiff(
  entries,
  policy,
  repositoryPaths = [],
  completedPackets = new Set(),
  finalizingPacket = null,
  ownedImmutablePaths = new Set(),
) {
  assert(entries.length > 0, "pull request diff is empty");
  const paths = changedPaths(entries);
  const lower = new Map();
  for (const path of [...repositoryPaths, ...paths]) {
    const key = path.toLowerCase();
    const previous = lower.get(key);
    assert(
      !previous || previous === path,
      `case-colliding paths rejected: ${previous}/${path}`,
    );
    lower.set(key, path);
  }
  for (const entry of entries) {
    if (entry.status === "R" || entry.status === "C") {
      assert(entry.paths.length === 2, "rename/copy must include source and destination");
      assert(
        Number.isInteger(entry.score),
        "rename/copy score is missing",
      );
    }
    for (const path of entry.paths) {
      classifyPath(path, policy);
      const evidenceMatch = /^qa\/evidence\/([A-Z]+-[0-9]{3})\//u.exec(path);
      if (
        evidenceMatch &&
        completedPackets.has(evidenceMatch[1]) &&
        evidenceMatch[1] !== finalizingPacket
      ) {
        throw new GovernanceError(
          `evidence for DONE_EVIDENCED packet is immutable: ${path}`,
        );
      }
      if (path.startsWith("docs/spec/")) {
        throw new GovernanceError(`docs/spec is immutable: ${path}`);
      }
      if (isImmutable(path, policy) && !ownedImmutablePaths.has(path)) {
        throw new GovernanceError(`immutable governed path changed: ${path}`);
      }
    }
  }
  return paths;
}

function knownWorkPackets(root) {
  const bytes = readFileSync(
    join(root, "docs/spec/08_IMPLEMENTATION_PLAN_AND_BACKLOG.md"),
    "utf8",
  );
  return new Set(
    [...bytes.matchAll(/^\| ([A-Z]+-[0-9]{3}) \|/gmu)].map(
      (match) => match[1],
    ),
  );
}

function specificRationale(value) {
  return (
    typeof value === "string" &&
    value.length >= 24 &&
    !placeholderPattern.test(value) &&
    !/^(?:none|n\/a|not applicable|no adr(?: needed)?)\.?$/iu.test(value)
  );
}

function validateGithubRecord(record, inputs, entries, bodyBytes) {
  const required = [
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
  assert(
    Object.keys(record).every((key) => required.includes(key)) &&
      required.every((key) => Object.hasOwn(record, key)),
    "GitHub evidence record fields are not exact",
  );
  assert(
    record.schema_version === 1 &&
      record.record_kind === "bounded_github_pr_metadata" &&
      record.repository === "mohsinfd/nyaya-saathi",
    "GitHub evidence record identity mismatch",
  );
  assert(
    Number.isInteger(record.number) &&
      record.url ===
        `https://github.com/mohsinfd/nyaya-saathi/pull/${record.number}`,
    "GitHub evidence PR number/URL mismatch",
  );
  assert(record.base_ref === "main", "GitHub evidence base ref must be main");
  assert(
    record.base_sha === inputs.base && record.head_sha === inputs.head,
    "GitHub evidence base/head mismatch",
  );
  const inlineSyntheticBody =
    typeof record.body === "string" &&
    record.number === 999 &&
    record.body === bodyBytes.toString("utf8");
  const capturedBody =
    record.body !== null &&
    typeof record.body === "object" &&
    !Array.isArray(record.body) &&
    Object.keys(record.body).length === 2 &&
    Object.hasOwn(record.body, "path") &&
    Object.hasOwn(record.body, "sha256") &&
    typeof record.body.path === "string" &&
    /^(?:qa\/evidence\/FND-(?:002|009|011)\/|qa\/evidence\/SOLO-D0-(?:PROTOTYPE-EXCEPTION-001|POLICY-AMENDMENT-001)\/|qa\/evidence\/SOLO-D1-PRIVATE-DEMO-AMENDMENT-001\/|qa\/evidence\/DEMO-ACT-001-PRE-MERGE-VERIFIER-COMPATIBILITY-001\/|qa\/evidence\/PROTO-ACT-001(?:-EXECUTION-ENABLEMENT-001)?\/)/u.test(
      record.body.path,
    ) &&
    existsSync(join(inputs.root, record.body.path)) &&
    readFileSync(join(inputs.root, record.body.path)).equals(bodyBytes) &&
    record.body.sha256 === sha256(bodyBytes);
  assert(
    (inlineSyntheticBody || capturedBody) &&
      record.body_sha256 === sha256(bodyBytes),
    "GitHub evidence PR-body capture/digest is stale",
  );
  assert(
    ["OPEN", "MERGED"].includes(record.state) &&
      (record.merge_commit === null || shaPattern.test(record.merge_commit)),
    "GitHub evidence state/merge commit is invalid",
  );
  const normalized = entries.map(({ status, score, paths }) => ({
    status,
    score,
    paths,
  }));
  assert(
    canonicalJson(record.changed_files) === canonicalJson(normalized),
    "GitHub evidence changed-file set is stale",
  );
}

function loadAdrById(root, adrId, context, fixtureRecords = new Map()) {
  if (fixtureRecords.has(adrId)) return fixtureRecords.get(adrId);
  const legacy = context.policy.legacy_adrs.find(
    ({ adr_id }) => adr_id === adrId,
  );
  if (legacy) {
    throw new GovernanceError(
      `${adrId} cannot authorize a later material change: ${legacy.scope_boundary}`,
    );
  }
  const candidates = [];
  const directory = join(root, "docs/adr");
  for (const name of existsSync(directory)
    ? readFileNames(directory)
    : []) {
    if (!name.startsWith("ADR-") || !name.endsWith(".md")) continue;
    const path = `docs/adr/${name}`;
    if (
      ["ADR-TEMPLATE.md", "ADR-BASELINE-001.md", "ADR-WAVE0-SOLO-PRIVATE-001.md"].includes(
        name,
      )
    ) {
      continue;
    }
    const text = readFileSync(join(root, path), "utf8");
    const metadata = extractMarkedJson(
      text,
      "<!-- BEGIN NYAYA-SAATHI-ADR-METADATA -->",
      "<!-- END NYAYA-SAATHI-ADR-METADATA -->",
      { fenced: true },
    );
    if (metadata.adr_id === adrId) {
      candidates.push({
        path,
        metadata,
        digest: sha256(Buffer.from(text)),
      });
    }
  }
  assert(candidates.length === 1, `ADR reference is missing or duplicate: ${adrId}`);
  validateAdrRecord(candidates[0], context);
  return candidates[0];
}

function readFileNames(directory) {
  return execFileSync(
    process.execPath,
    [
      "-e",
      "const fs=require('fs');for(const n of fs.readdirSync(process.argv[1]).sort())console.log(n)",
      directory,
    ],
    { encoding: "utf8" },
  )
    .trim()
    .split(/\r?\n/u)
    .filter(Boolean);
}

function validateDecisionRequest(
  root,
  path,
  fixtureDecisionRequests = new Map(),
  expectedTask,
) {
  normalizeRepoPath(path);
  assert(
    /^docs\/adr\/DR-[0-9a-f]{8}-[0-9a-f]{4}-7[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}\.md$/u.test(
      path,
    ),
    `malformed decision-request reference: ${path}`,
  );
  assert(
    fixtureDecisionRequests.has(path) || existsSync(join(root, path)),
    `decision request is not durable: ${path}`,
  );
  const text = fixtureDecisionRequests.has(path)
    ? fixtureDecisionRequests.get(path)
    : readFileSync(join(root, path), "utf8");
  for (const field of [
    /^# DR-[0-9a-f-]+: .+/mu,
    /^Task: [A-Z]+-[0-9]{3}$/mu,
    /^State requested: BLOCKED_(?:SPEC|EXTERNAL|TECHNICAL)$/mu,
    /^Conflicting\/missing sources: .+/mu,
    /^User\/safety consequence: .+/mu,
    /^Legal\/privacy\/security consequence: .+/mu,
    /^Options:/mu,
    /^Recommended option: .+/mu,
    /^Affected contracts\/tests: .+/mu,
    /^Who must decide: .+/mu,
    /^Work that can safely continue: .+/mu,
  ]) {
    assert(field.test(text), `decision request is incomplete: ${path}`);
  }
  const metadata = extractMarkedJson(text, DR_BEGIN, DR_END, { fenced: true });
  assertSchema(
    metadata,
    readJson(root, "qa/contracts/decision-request.schema.json"),
    `decision request ${path}`,
  );
  assert(
    !placeholderPattern.test(canonicalJson(metadata)),
    `decision request contains untouched placeholders: ${path}`,
  );
  const expectedId = path.split("/").at(-1).slice(0, -3);
  assert(
    metadata.dr_id === expectedId &&
      metadata.durable_path === path &&
      metadata.task_id === expectedTask,
    `decision request identity/task binding mismatch: ${path}`,
  );
}

function pathsCovered(paths, affectedPaths) {
  return paths.every((path) =>
    affectedPaths.some((pattern) => matches(path, pattern)),
  );
}

function isBootstrap(inputs, declaration, paths, record, context) {
  const bootstrap = context.policy.bootstrap_allowance;
  if (
    declaration.work_packet_id !== bootstrap.task_id ||
    inputs.base !== bootstrap.base_commit ||
    record?.head_ref !== bootstrap.branch
  ) {
    return false;
  }
  assert(
    declaration.adr_disposition === bootstrap.adr_disposition &&
      declaration.no_adr_rationale === bootstrap.required_rationale,
    "FND-009 bootstrap declaration is not exact",
  );
  assert(
    declaration.adr_refs.length === 0 &&
      declaration.decision_request_refs.length === 0 &&
      declaration.data_classes.length === 0 &&
      declaration.permissions_changed.length === 0 &&
      declaration.providers_changed.length === 0 &&
      declaration.external_effects.length === 0 &&
      declaration.conflicts_detected === false &&
      declaration.change_classes.includes("governance") &&
      declaration.change_classes.every((value) =>
        ["governance", "documentation", "contract"].includes(value),
      ),
    "FND-009 bootstrap must remain governance-only with zero material deltas",
  );
  assert(
    paths.every((path) =>
      bootstrap.allowed_paths.some((pattern) => matches(path, pattern)),
    ),
    "FND-009 bootstrap changed a path outside its exact allowance",
  );
  assert(
    sha256(
      readFileSync(join(inputs.root, bootstrap.task_authorization_path)),
    ) === bootstrap.task_authorization_sha256,
    "FND-009 bootstrap authorization digest mismatch",
  );
  return true;
}

const fnd011Rationale =
  "Implements the already-approved FND-011 release-manifest schema contract. It creates no release, architecture selection, dependency, permission, provider, legal content, data field, production effect or approval.";
const fnd011Branches = new Set([
  "fnd/FND-011-release-manifest",
  "fnd/FND-011-evidence",
  "fnd/FND-011-final-state",
]);
const fnd011AllowedPaths = [
  "release/release-manifest.schema.json",
  "release/release-policy.json",
  "release/README.md",
  "tools/release/verify-release-manifest.mjs",
  "qa/evidence/FND-011/**",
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
];

function isFnd011Allowance(inputs, declaration, paths, record) {
  if (
    declaration.work_packet_id !== "FND-011" ||
    !fnd011Branches.has(record?.head_ref)
  ) {
    return false;
  }
  assert(
    declaration.adr_disposition === "none" &&
      declaration.no_adr_rationale === fnd011Rationale,
    "FND-011 declaration/rationale is not exact",
  );
  assert(
    declaration.adr_refs.length === 0 &&
      declaration.decision_request_refs.length === 0 &&
      declaration.data_classes.length === 0 &&
      declaration.permissions_changed.length === 0 &&
      declaration.providers_changed.length === 0 &&
      declaration.conflicts_detected === false &&
      Object.values(declaration.material_change_answers).every(
        (value) => value === false,
      ),
    "FND-011 must retain zero material, data, permission, provider or conflict deltas",
  );
  assert(
    declaration.change_classes.length > 0 &&
      declaration.change_classes.every((value) =>
        ["governance", "documentation", "contract"].includes(value),
      ),
    "FND-011 change classes must remain governance/documentation/contract only",
  );
  assert(
    paths.every((path) =>
      fnd011AllowedPaths.some((pattern) => matches(path, pattern)),
    ),
    "FND-011 changed a path outside its exact task allowance",
  );
  const authorizationPath = join(
    inputs.root,
    "qa/evidence/FND-011/TASK-AUTHORIZATION.md",
  );
  assert(existsSync(authorizationPath), "FND-011 task authorization is missing");
  const buildState = readJson(inputs.root, "compliance/build-state.yaml");
  const recordState = buildState.work_packets["FND-011"];
  const authorizationDigest = sha256(readFileSync(authorizationPath));
  assert(
    recordState?.owner === "019f9991-70b7-73d9-9473-1a5ae36dc4cd" &&
      recordState.evidence.includes(
        `sha256:${authorizationDigest}#qa/evidence/FND-011/TASK-AUTHORIZATION.md`,
      ),
    "FND-011 lifecycle does not bind the exact task authorization",
  );
  return true;
}

const fnd002ExternalEffects = [
  "Bounded GitHub issue, FND-002 branches, pull requests and merge commits.",
  "Read-only HTTPS retrieval of public toolchain and dependency metadata or artifacts into repository-local disposable caches.",
];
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

function isApprovalPacketAllowance(
  inputs,
  declaration,
  paths,
  record,
  context,
) {
  if (
    declaration.work_packet_id !== "FND-002" ||
    declaration.adr_disposition !== "approval_packet"
  ) {
    return false;
  }
  const allowance = context.policy.approval_packet_allowance;
  assert(
    declaration.execution_class === "canonical_work_packet" &&
      declaration.prototype_activity_id === null &&
      declaration.exception_id === null,
    "FND-002 approval packet must remain a canonical work packet",
  );
  assert(
    allowance.branches.includes(record?.head_ref),
    "FND-002 approval packet uses an arbitrary branch",
  );
  const buildState = readJson(inputs.root, "compliance/build-state.yaml");
  const task = buildState.work_packets["FND-002"];
  const active =
    task?.state === "IN_PROGRESS" &&
    task.owner === allowance.owner_principal_id &&
    task.branch === record.head_ref;
  const stagedFinal =
    record.head_ref === "fnd/FND-002-final-state" &&
    task?.state === "DONE_EVIDENCED" &&
    task.owner === allowance.owner_principal_id &&
    task.branch === null;
  const nodeRemediation =
    record.head_ref === NODE_REMEDIATION_BRANCH &&
    task?.state === "DONE_EVIDENCED" &&
    task.owner === allowance.owner_principal_id &&
    task.branch === null &&
    readJson(inputs.root, "package.json").engines.node === "22.23.2" &&
    readJson(inputs.root, "compliance/exceptions.yaml").exceptions.some(
      ({ exception_id, state }) =>
        exception_id === "NODE-2026-07-PENDING-SECURITY-001" &&
        state === "CLOSED_REMEDIATED",
    ) &&
    sameSet(paths, NODE_REMEDIATION_PATHS);
  assert(
    active || stagedFinal || nodeRemediation,
    "FND-002 approval packet is not the exact recorded lifecycle branch",
  );
  assert(
    buildState.gates[allowance.gate_id]?.state === "BLOCKED_EXTERNAL",
    "FND-002 approval packet cannot satisfy GATE-ARCH-001",
  );
  assert(
    canonicalJson(declaration.adr_refs) ===
      canonicalJson([allowance.adr_id]) &&
      declaration.no_adr_rationale === null &&
      declaration.decision_request_refs.length === 0 &&
      declaration.conflicts_detected === false,
    "FND-002 approval packet must cite only ADR-0001 without claiming approval or conflict",
  );
  assert(
    canonicalJson(declaration.data_classes) === canonicalJson(["D0"]) &&
      declaration.canonical_packets_completed.length === 0 &&
      declaration.gates_satisfied.length === 0 &&
      declaration.permissions_changed.length === 0 &&
      declaration.providers_changed.length === 0 &&
      declaration.termination_conditions.length === 0 &&
      declaration.scope_hash === null &&
      declaration.approval_evidence === null,
    "FND-002 approval packet cannot complete canonical work, satisfy gates, add real data, or claim approval evidence",
  );
  const trueAnswers = Object.entries(declaration.material_change_answers)
    .filter(([, value]) => value)
    .map(([key]) => key)
    .sort();
  assert(
    canonicalJson(trueAnswers) ===
      canonicalJson([
        "new_third_party_dependency",
        "security_crypto_media_auth_or_provider_choice",
      ]),
    "FND-002 approval packet material answers are not exact",
  );
  assert(
    declaration.change_classes.length > 0 &&
      declaration.change_classes.every((value) =>
        [
          "contract",
          "dependency",
          "documentation",
          "evidence",
          "governance",
          "security",
        ].includes(value),
      ),
    "FND-002 approval packet has an unauthorized change class",
  );
  assert(
    canonicalJson(declaration.external_effects) ===
      canonicalJson(fnd002ExternalEffects),
    "FND-002 approval packet external effects are not exact",
  );
  assert(
    paths.every((path) =>
      allowance.allowed_paths.some((pattern) => matches(path, pattern)),
    ) || nodeRemediation,
    "FND-002 approval packet changed a path outside its exact allowance",
  );
  const packageRecord = readJson(inputs.root, "package.json");
  assert(
    packageRecord.private === true &&
      !Object.hasOwn(packageRecord, "dependencies") &&
      !Object.hasOwn(packageRecord, "devDependencies"),
    "FND-002 approval packet consumed a proposed product dependency",
  );
  return true;
}

function sameSet(actual, expected) {
  return (
    actual.length === expected.length &&
    canonicalJson([...actual].sort()) === canonicalJson([...expected].sort())
  );
}

function isGovernanceExceptionAllowance(
  inputs,
  declaration,
  paths,
  record,
  context,
) {
  if (declaration.execution_class !== "governance_exception") return false;
  const allowance = context.policy.governance_exception_allowance;
  const prototypePolicy = readJson(
    inputs.root,
    allowance.policy_path,
  );
  const amendment = prototypePolicy.policy_amendment;
  const amendmentBranch = amendment?.branches.includes(record?.head_ref);
  const enablement = prototypePolicy.execution_enablement;
  const enablementBranch = enablement?.branches.includes(record?.head_ref);
  const privateDemoAmendment = prototypePolicy.private_demo_amendment;
  const privateDemoBranch =
    privateDemoAmendment?.governance_branches?.includes(record?.head_ref);
  const structuralMarkerRepairBranch =
    record?.head_ref === STRUCTURAL_MARKER_REPAIR_BRANCH;
  const adrMainStateRepairBranch =
    record?.head_ref === ADR_MAIN_STATE_REPAIR_BRANCH;
  const demoVerifierRepairBranch =
    record?.head_ref === DEMO_VERIFIER_REPAIR_BRANCH;
  const expectedAdrId = privateDemoBranch
    ? "ADR-SOLO-D1-PRIVATE-DEMO-001"
    : structuralMarkerRepairBranch
    ? STRUCTURAL_MARKER_REPAIR_ADR
    : adrMainStateRepairBranch
      ? ADR_MAIN_STATE_REPAIR_ADR
    : demoVerifierRepairBranch
      ? DEMO_VERIFIER_REPAIR_ADR
    : amendmentBranch
      ? "ADR-SOLO-D0-POLICY-AMENDMENT-001"
      : enablementBranch
        ? "ADR-PROTO-ACT-001-EXECUTION-ENABLEMENT-001"
        : allowance.adr_id;
  const expectedApprovalPath = privateDemoBranch
    ? privateDemoAmendment.approval_artifact_path
    : structuralMarkerRepairBranch
    ? STRUCTURAL_MARKER_REPAIR_APPROVAL_PATH
    : adrMainStateRepairBranch
      ? ADR_MAIN_STATE_REPAIR_APPROVAL_PATH
    : demoVerifierRepairBranch
      ? DEMO_VERIFIER_REPAIR_APPROVAL_PATH
    : amendmentBranch
      ? amendment.approval_artifact_path
      : enablementBranch
        ? enablement.approval_artifact_path
        : allowance.approval_path;
  const expectedApprovalSha256 = privateDemoBranch
    ? privateDemoAmendment.approval_artifact_sha256
    : structuralMarkerRepairBranch
    ? STRUCTURAL_MARKER_REPAIR_APPROVAL_SHA256
    : adrMainStateRepairBranch
      ? ADR_MAIN_STATE_REPAIR_APPROVAL_SHA256
    : demoVerifierRepairBranch
      ? DEMO_VERIFIER_REPAIR_APPROVAL_SHA256
    : amendmentBranch
      ? amendment.approval_artifact_sha256
      : enablementBranch
        ? enablement.approval_artifact_sha256
        : allowance.approval_sha256;
  assert(
    allowance.branches.includes(record?.head_ref) ||
      amendmentBranch ||
      enablementBranch ||
      privateDemoBranch ||
      structuralMarkerRepairBranch ||
      adrMainStateRepairBranch ||
      demoVerifierRepairBranch,
    "governance exception uses an arbitrary branch",
  );
  assert(
    declaration.work_packet_id === null &&
      declaration.prototype_activity_id === null &&
      declaration.exception_id ===
        (privateDemoBranch || demoVerifierRepairBranch
          ? "SOLO-D1-PRIVATE-DEMO-EXCEPTION-001"
          : allowance.exception_id),
    "governance exception declaration identity is not exact",
  );
  assert(
    declaration.adr_disposition === "required" &&
      canonicalJson(declaration.adr_refs) ===
        canonicalJson([expectedAdrId]) &&
      declaration.no_adr_rationale === null &&
      declaration.decision_request_refs.length === 0 &&
      declaration.conflicts_detected === false,
    "governance exception must cite its exact controlling ADR without conflict",
  );
  assert(
    declaration.canonical_packets_completed.length === 0 &&
      declaration.gates_satisfied.length === 0 &&
      canonicalJson(declaration.data_classes) ===
        canonicalJson(privateDemoBranch ? [] : ["D0"]) &&
      declaration.permissions_changed.length === 0 &&
      declaration.providers_changed.length === 0 &&
      declaration.prototype_activity_id === null,
    "governance exception cannot complete canonical work, satisfy gates, enable permissions/providers, or register an activity",
  );
  if (privateDemoBranch) {
    const expectedState = record.head_ref.endsWith("-final-state")
      ? "DONE_EVIDENCED"
      : "IN_PROGRESS";
    assert(
      privateDemoAmendment.amendment_id ===
        "SOLO-D1-PRIVATE-DEMO-AMENDMENT-001" &&
        privateDemoAmendment.state === expectedState,
      "private-demo amendment lifecycle does not match its exact branch",
    );
    assert(
      sameSet(declaration.change_classes, [
        "contract",
        "documentation",
        "evidence",
        "external_effect",
        "governance",
        "legal_content",
        "privacy",
        "security",
      ]),
      "private-demo amendment change classes are not exact",
    );
    const trueAnswers = Object.entries(declaration.material_change_answers)
      .filter(([, value]) => value)
      .map(([key]) => key);
    assert(
      sameSet(trueAnswers, [
        "evidence_integrity_contract_change",
        "legal_language_outside_cms",
        "provider_or_external_effect",
      ]),
      "private-demo amendment material answers are not exact",
    );
    assert(
      sameSet(declaration.external_effects, [
        "Authorize only user-confirmed ACTION_DIAL handoff to the system dialer for 112 and 15100 during DEMO-ACT-001.",
        "Bounded GitHub issue, governance branches, pull requests and merge commits only.",
      ]),
      "private-demo amendment external effects are not exact",
    );
  } else if (amendmentBranch) {
    const expectedState =
      record.head_ref === "governance/SOLO-D0-POLICY-AMENDMENT-001"
        ? "IMPLEMENTED_PENDING_EVIDENCE"
        : record.head_ref ===
            "governance/SOLO-D0-POLICY-AMENDMENT-001-evidence"
          ? "EVIDENCED_PENDING_FINAL"
          : "DONE_EVIDENCED";
    assert(
      amendment.amendment_id === "SOLO-D0-POLICY-AMENDMENT-001" &&
        amendment.state === expectedState,
      "policy amendment lifecycle does not match its exact branch",
    );
    assert(
      sameSet(declaration.change_classes, [
        "contract",
        "dependency",
        "documentation",
        "evidence",
        "governance",
        "security",
      ]),
      "policy amendment change classes are not exact",
    );
    const trueAnswers = Object.entries(declaration.material_change_answers)
      .filter(([, value]) => value)
      .map(([key]) => key);
    assert(
      sameSet(trueAnswers, [
        "new_third_party_dependency",
        "security_crypto_media_auth_or_provider_choice",
      ]),
      "policy amendment material answers are not exact",
    );
    assert(
      sameSet(declaration.external_effects, [
        "Bounded GitHub issue, governance branches, pull requests and merge commits only.",
        "Read-only HTTPS retrieval of the exact owner-locked official Android SDK and AGP build artifacts into disposable local caches.",
      ]),
      "policy amendment external effects are not exact",
    );
  } else if (enablementBranch) {
    const expectedState =
      record.head_ref ===
      "governance/PROTO-ACT-001-EXECUTION-ENABLEMENT-001"
        ? "IMPLEMENTED_PENDING_EVIDENCE"
        : record.head_ref ===
            "governance/PROTO-ACT-001-EXECUTION-ENABLEMENT-001-evidence"
          ? "EVIDENCED_PENDING_FINAL"
          : "DONE_EVIDENCED";
    assert(
      enablement.amendment_id ===
        "PROTO-ACT-001-EXECUTION-ENABLEMENT-001" &&
        enablement.state === expectedState,
      "execution-enablement lifecycle does not match its exact branch",
    );
    assert(
      sameSet(declaration.change_classes, [
        "contract",
        "documentation",
        "evidence",
        "governance",
        "security",
      ]),
      "execution-enablement change classes are not exact",
    );
    const trueAnswers = Object.entries(declaration.material_change_answers)
      .filter(([, value]) => value)
      .map(([key]) => key);
    assert(
      sameSet(trueAnswers, [
        "evidence_integrity_contract_change",
        "security_crypto_media_auth_or_provider_choice",
      ]),
      "execution-enablement material answers are not exact",
    );
    assert(
      sameSet(declaration.external_effects, [
        "Bounded GitHub issue, governance branches, pull requests and merge commits only.",
      ]),
      "execution-enablement external effects are not exact",
    );
  } else if (structuralMarkerRepairBranch) {
    assert(
      sameSet(declaration.change_classes, [
        "contract",
        "documentation",
        "evidence",
        "governance",
        "security",
      ]),
      "structural-marker repair change classes are not exact",
    );
    const trueAnswers = Object.entries(declaration.material_change_answers)
      .filter(([, value]) => value)
      .map(([key]) => key);
    assert(
      sameSet(trueAnswers, ["evidence_integrity_contract_change"]),
      "structural-marker repair material answers are not exact",
    );
    assert(
      sameSet(declaration.external_effects, [
        STRUCTURAL_MARKER_REPAIR_EXTERNAL_EFFECT,
      ]),
      "structural-marker repair external effect is not exact",
    );
  } else if (adrMainStateRepairBranch) {
    assert(
      sameSet(declaration.change_classes, [
        "contract",
        "documentation",
        "evidence",
        "governance",
        "security",
      ]),
      "ADR main-state repair change classes are not exact",
    );
    const trueAnswers = Object.entries(declaration.material_change_answers)
      .filter(([, value]) => value)
      .map(([key]) => key);
    assert(
      sameSet(trueAnswers, ["evidence_integrity_contract_change"]),
      "ADR main-state repair material answers are not exact",
    );
    assert(
      sameSet(declaration.external_effects, [
        ADR_MAIN_STATE_REPAIR_EXTERNAL_EFFECT,
      ]),
      "ADR main-state repair external effect is not exact",
    );
  } else if (demoVerifierRepairBranch) {
    assert(
      sameSet(declaration.change_classes, [
        "contract",
        "documentation",
        "evidence",
        "governance",
        "security",
      ]),
      "DEMO verifier repair change classes are not exact",
    );
    const trueAnswers = Object.entries(declaration.material_change_answers)
      .filter(([, value]) => value)
      .map(([key]) => key);
    assert(
      sameSet(trueAnswers, ["evidence_integrity_contract_change"]),
      "DEMO verifier repair material answers are not exact",
    );
    assert(
      sameSet(declaration.external_effects, [
        DEMO_VERIFIER_REPAIR_EXTERNAL_EFFECT,
      ]),
      "DEMO verifier repair external effect is not exact",
    );
  } else {
    assert(
      declaration.change_classes.length > 0 &&
        declaration.change_classes.every((value) =>
          ["governance", "documentation", "contract", "evidence"].includes(
            value,
          ),
        ) &&
        Object.values(declaration.material_change_answers).every(
          (value) => value === false,
        ),
      "governance exception has an unauthorized material change class or answer",
    );
    assert(
      declaration.external_effects.length === 1 &&
        declaration.external_effects[0] ===
          "Bounded GitHub issue, governance branches, pull requests and merge commits only.",
      "governance exception external effect is not exact",
    );
  }
  const terminationIds = privateDemoBranch || demoVerifierRepairBranch
    ? readJson(inputs.root, "compliance/exceptions.yaml").exceptions.find(
        ({ exception_id: id }) =>
          id === "SOLO-D1-PRIVATE-DEMO-EXCEPTION-001",
      ).termination_conditions
    : prototypePolicy.termination_conditions.map(
        ({ condition_id }) => condition_id,
      );
  assert(
    sameSet(declaration.termination_conditions, terminationIds),
    "governance exception termination conditions are not exact",
  );
  assert(
    declaration.scope_hash === expectedApprovalSha256 &&
      declaration.approval_evidence ===
        `sha256:${expectedApprovalSha256}#${expectedApprovalPath}` &&
      sha256(
        enablementBranch
          ? Buffer.from(
              readFileSync(
                join(inputs.root, expectedApprovalPath),
                "utf8",
              ).replaceAll("\r\n", "\n"),
            )
          : readFileSync(join(inputs.root, expectedApprovalPath)),
      ) ===
        expectedApprovalSha256,
    "governance exception scope or approval evidence is not digest-bound",
  );
  assert(
    paths.every((path) => {
      const allowedPatterns = privateDemoBranch
        ? privateDemoAmendment.amendment_allowed_paths
        : amendmentBranch
        ? [
            ...amendment.amendment_allowed_paths,
            ...amendment.conditionally_allowed_verifier_paths,
          ]
        : structuralMarkerRepairBranch
          ? STRUCTURAL_MARKER_REPAIR_PATHS
          : adrMainStateRepairBranch
            ? ADR_MAIN_STATE_REPAIR_PATHS
          : demoVerifierRepairBranch
            ? DEMO_VERIFIER_REPAIR_PATHS
          : enablementBranch
            ? enablement.amendment_allowed_paths
            : prototypePolicy.governance_allowed_paths;
      return allowedPatterns.some((pattern) => matches(path, pattern));
    }),
    "governance exception changed a path outside its exact allowance",
  );
  return true;
}

function validatePrototypeExecution(inputs, declaration, paths, record) {
  if (declaration.execution_class !== "solo_d0_prototype") return false;
  assert(
    declaration.work_packet_id === null &&
      /^PROTO-ACT-[0-9]{3}$/u.test(declaration.prototype_activity_id ?? "") &&
      declaration.exception_id === "SOLO-D0-PROTOTYPE-EXCEPTION-001",
    "prototype declaration identity is malformed",
  );
  const lane = readJson(inputs.root, "compliance/prototype-lane.yaml");
  const policy = readJson(inputs.root, "qa/governance/prototype-policy.json");
  const authorization = policy.activity_authorizations.find(
    ({ prototype_activity_id: id }) => id === declaration.prototype_activity_id,
  );
  const activity = lane.activities.find(
    ({ prototype_activity_id: id }) => id === declaration.prototype_activity_id,
  );
  assert(Boolean(activity), `unknown prototype activity: ${declaration.prototype_activity_id}`);
  assert(Boolean(authorization), "prototype activity has an exact policy authorization");
  const branchMap = authorization.branches;
  const inProgressBranch =
    [branchMap.implementation, branchMap.evidence].includes(record?.head_ref) &&
    activity.status === "in_progress" &&
    record.head_ref === activity.branch;
  const completedBranch =
    [branchMap.final_state, branchMap.post_merge_repair].includes(
      record?.head_ref,
    ) &&
    activity.status === "done_evidenced" &&
    activity.branch === null;
  assert(
    inProgressBranch || completedBranch,
    "prototype activity is not individually authorized on its recorded branch",
  );
  assert(
    declaration.canonical_packets_completed.length === 0 &&
      declaration.gates_satisfied.length === 0 &&
      canonicalJson(declaration.data_classes) === canonicalJson(["D0"]),
    "prototype activity cannot imply canonical completion, gate satisfaction, or real data",
  );
  assert(
    declaration.permissions_changed.length === 0 &&
      declaration.providers_changed.length === 0,
    "prototype activity cannot enable permissions or providers",
  );
  assert(
    declaration.scope_hash ===
      policy.execution_enablement.approval_artifact_sha256 &&
      declaration.approval_evidence ===
        `sha256:${policy.execution_enablement.approval_artifact_sha256}#${policy.execution_enablement.approval_artifact_path}`,
    "prototype activity is digest-bound to its exact execution authorization",
  );
  assert(
    sameSet(
      declaration.termination_conditions,
      policy.termination_conditions.map(({ condition_id }) => condition_id),
    ),
    "prototype activity termination conditions are exact",
  );
  assert(
    sameSet(declaration.external_effects, [
      "Accept the exact locked Android SDK licence in the owner-controlled local environment.",
      "Build and run the D0-only Android shell in the owner-controlled emulator.",
      "Bounded GitHub issue, prototype branches, pull requests and merge commits only.",
    ]),
    "prototype activity external effects are exact",
  );
  if (paths.length > 0) {
    assert(
      paths.every((path) => {
        if (record.head_ref === branchMap.post_merge_repair) {
          return (
            path.startsWith("tools/") ||
            path.startsWith("qa/evidence/PROTO-ACT-001/")
          );
        }
        return authorization.allowed_paths.some((pattern) =>
          matches(path, pattern),
        );
      }),
      "prototype activity changed a path outside its exact allowance",
    );
  }
  return true;
}

function validatePrivateDemoExecution(
  inputs,
  declaration,
  paths,
  record,
  fixtureState = null,
) {
  if (declaration.execution_class !== "solo_d1_private_demo") return false;
  assert(
    declaration.work_packet_id === null &&
      declaration.prototype_activity_id === "DEMO-ACT-001" &&
      declaration.exception_id === "SOLO-D1-PRIVATE-DEMO-EXCEPTION-001",
    "private-demo declaration identity is not exact",
  );
  const policy =
    fixtureState?.policy ??
    readJson(inputs.root, "qa/governance/prototype-policy.json");
  const lane =
    fixtureState?.lane ??
    readJson(inputs.root, "compliance/prototype-lane.yaml");
  const exceptions =
    fixtureState?.exceptions ??
    readJson(inputs.root, "compliance/exceptions.yaml");
  const amendment = policy.private_demo_amendment;
  const authorization = policy.private_demo_activity_authorizations?.find(
    ({ activity_id: id }) => id === declaration.prototype_activity_id,
  );
  const demo = lane.private_demo;
  const activity = demo?.activities?.find(
    ({ activity_id: id }) => id === declaration.prototype_activity_id,
  );
  const exception = exceptions.exceptions.find(
    ({ exception_id: id }) => id === declaration.exception_id,
  );
  assert(
    amendment?.state === "DONE_EVIDENCED" &&
      demo?.amendment_state === "DONE_EVIDENCED" &&
      exception?.state === "ACTIVE_EVIDENCED",
    "private-demo execution requires the completed, evidenced amendment and active exception",
  );
  assert(
    policy.private_demo_activity_authorizations.length === 1 &&
      Boolean(authorization) &&
      demo.activity_count === 1 &&
      demo.activities.length === 1 &&
      Boolean(activity) &&
      demo.capacity.maximum === 1 &&
      demo.capacity.used === 1 &&
      demo.capacity.remaining === 0,
    "private-demo execution must consume exactly one activity capacity",
  );
  const branchMap = authorization.branches;
  const inProgressBranch =
    [branchMap.implementation, branchMap.evidence].includes(record?.head_ref) &&
    authorization.state === "IN_PROGRESS" &&
    demo.activity_state === "IN_PROGRESS" &&
    activity.status === "IN_PROGRESS" &&
    activity.branch === record.head_ref;
  const completedBranch =
    [branchMap.final_state, branchMap.post_merge_repair].includes(
      record?.head_ref,
    ) &&
    authorization.state === "DONE_EVIDENCED" &&
    demo.activity_state === "DONE_EVIDENCED" &&
    activity.status === "DONE_EVIDENCED" &&
    activity.branch === null;
  assert(
    inProgressBranch || completedBranch,
    "private-demo activity is not on its exact recorded lifecycle branch",
  );
  assert(
    authorization.execution_class === "solo_d1_private_demo" &&
      authorization.exception_id === declaration.exception_id &&
      authorization.content_status ===
        "DRAFT_SOURCE_BACKED_NOT_LEGALLY_APPROVED" &&
      canonicalJson(authorization.data_classes) === canonicalJson(["D1"]) &&
      canonicalJson(authorization.permissions) === canonicalJson([]) &&
      canonicalJson(authorization.dependencies_added) === canonicalJson([]) &&
      authorization.runtime_egress === "deny_all" &&
      authorization.persistence === "deny_all" &&
      canonicalJson(authorization.external_effects) ===
        canonicalJson([
          "EXT-DEMO-ACT-001-DIAL-112",
          "EXT-DEMO-ACT-001-DIAL-15100",
        ]) &&
      authorization.dialer_contract.intent_action ===
        "android.intent.action.DIAL" &&
      authorization.dialer_contract.confirmation_required === true &&
      authorization.dialer_contract.action_call_forbidden === true &&
      authorization.dialer_contract.call_phone_permission_forbidden === true &&
      authorization.maximum_private_installations === 10 &&
      authorization.pilot_eligible === false &&
      authorization.production_eligible === false &&
      authorization.release_eligible === false,
    "private-demo authorization boundaries changed",
  );
  assert(
    activity.execution_class === "solo_d1_private_demo" &&
      activity.exception_id === declaration.exception_id &&
      activity.content_status ===
        "DRAFT_SOURCE_BACKED_NOT_LEGALLY_APPROVED" &&
      canonicalJson(activity.permissions) === canonicalJson([]) &&
      activity.runtime_egress === "deny_all" &&
      activity.persistence === "deny_all" &&
      canonicalJson(activity.external_effects) ===
        canonicalJson([
          "EXT-DEMO-ACT-001-DIAL-112",
          "EXT-DEMO-ACT-001-DIAL-15100",
        ]) &&
      canonicalJson(activity.canonical_packets_completed) ===
        canonicalJson([]) &&
      canonicalJson(activity.gates_satisfied) === canonicalJson([]) &&
      activity.release_eligible === false,
    "private-demo activity record exceeds its authorization",
  );
  assert(
    amendment.expires_at === "2026-10-25T00:00:00Z" &&
      authorization.expires_at === amendment.expires_at &&
      exception.expires_at === amendment.expires_at &&
      demo.expires_at === amendment.expires_at,
    "private-demo expiry is not exact",
  );
  assert(
    declaration.canonical_packets_completed.length === 0 &&
      declaration.gates_satisfied.length === 0 &&
      canonicalJson(declaration.data_classes) === canonicalJson(["D1"]) &&
      declaration.permissions_changed.length === 0 &&
      declaration.providers_changed.length === 0,
    "private-demo activity cannot complete canonical work, satisfy gates, add permissions, or add providers",
  );
  assert(
    sameSet(declaration.change_classes, [
      "application",
      "documentation",
      "evidence",
      "external_effect",
      "legal_content",
      "privacy",
      "security",
    ]),
    "private-demo activity change classes are not exact",
  );
  const trueAnswers = Object.entries(declaration.material_change_answers)
    .filter(([, value]) => value)
    .map(([key]) => key);
  assert(
    sameSet(trueAnswers, [
      "legal_language_outside_cms",
      "new_personal_data_field_or_purpose",
      "provider_or_external_effect",
    ]),
    "private-demo activity material answers are not exact",
  );
  assert(
    sameSet(declaration.external_effects, PRIVATE_DEMO_EXTERNAL_EFFECTS),
    "private-demo activity external effects are not exact",
  );
  assert(
    sameSet(declaration.termination_conditions, exception.termination_conditions),
    "private-demo activity termination conditions are not exact",
  );
  assert(
    declaration.scope_hash === amendment.approval_artifact_sha256 &&
      declaration.approval_evidence ===
        `sha256:${amendment.approval_artifact_sha256}#${amendment.approval_artifact_path}` &&
      sha256(readFileSync(join(inputs.root, amendment.approval_artifact_path))) ===
        amendment.approval_artifact_sha256,
    "private-demo activity is not digest-bound to the exact amendment approval",
  );
  if (paths.length > 0) {
    assert(
      paths.every((path) => {
        if (record.head_ref === branchMap.post_merge_repair) {
          return [
            "tools/prototype/verify-private-demo-lane.mjs",
            "tools/prototype/verify-demo-act-001.mjs",
            "qa/evidence/DEMO-ACT-001/**",
            "qa/manifest.yaml",
          ].some((pattern) => matches(path, pattern));
        }
        return authorization.allowed_paths.some((pattern) =>
          matches(path, pattern),
        );
      }),
      "private-demo activity changed a path outside its exact allowance",
    );
  }
  return true;
}

export function validateGovernance({
  root,
  base,
  head,
  bodyBytes,
  entries,
  record = null,
  fixtureRecords = new Map(),
  fixtureDecisionRequests = new Map(),
  fixturePrivateDemoState = null,
  repositoryPaths = [],
}) {
  const context = repositoryContext(root);
  validatePolicy(context.policy, root);
  const declarationSchema = readJson(
    root,
    "qa/contracts/pr-governance-declaration.schema.json",
  );
  const body = bodyBytes.toString("utf8");
  const declaration = extractMarkedJson(body, PR_BEGIN, PR_END);
  assertSchema(declaration, declarationSchema, "PR governance declaration");
  assert(
    !placeholderPattern.test(canonicalJson(declaration)),
    "PR governance declaration contains untouched placeholders",
  );
  if (declaration.execution_class === "canonical_work_packet") {
    assert(
      knownWorkPackets(root).has(declaration.work_packet_id),
      `unknown work packet: ${declaration.work_packet_id}`,
    );
    assert(
      declaration.prototype_activity_id === null &&
        declaration.exception_id === null &&
        declaration.canonical_packets_completed.length === 0 &&
        declaration.gates_satisfied.length === 0 &&
        declaration.termination_conditions.length === 0 &&
        declaration.scope_hash === null &&
        declaration.approval_evidence === null,
      "canonical work-packet declaration contains exception or prototype fields",
    );
  }
  const completedPackets = new Set(
    Object.entries(readJson(root, "compliance/build-state.yaml").work_packets)
      .filter(([, value]) => value.state === "DONE_EVIDENCED")
      .map(([key]) => key),
  );
  const finalizingPacket =
    record?.head_ref === "fnd/FND-002-final-state" &&
    declaration.work_packet_id === "FND-002"
      ? "FND-002"
      : record?.head_ref === "fnd/FND-009-final-state" &&
    declaration.work_packet_id === "FND-009"
      ? "FND-009"
      : record?.head_ref === "fnd/FND-011-final-state" &&
          declaration.work_packet_id === "FND-011"
        ? "FND-011"
        : null;
  const prototypePolicy = readJson(
    root,
    context.policy.governance_exception_allowance.policy_path,
  );
  const policyAmendmentBranch =
    declaration.execution_class === "governance_exception" &&
    prototypePolicy.policy_amendment?.branches.includes(record?.head_ref);
  const executionEnablementBranch =
    declaration.execution_class === "governance_exception" &&
    prototypePolicy.execution_enablement?.branches.includes(record?.head_ref);
  const privateDemoAmendmentBranch =
    declaration.execution_class === "governance_exception" &&
    prototypePolicy.private_demo_amendment?.governance_branches?.includes(
      record?.head_ref,
    );
  const structuralMarkerRepairBranch =
    declaration.execution_class === "governance_exception" &&
    record?.head_ref === STRUCTURAL_MARKER_REPAIR_BRANCH;
  const adrMainStateRepairBranch =
    declaration.execution_class === "governance_exception" &&
    record?.head_ref === ADR_MAIN_STATE_REPAIR_BRANCH;
  const demoVerifierRepairBranch =
    declaration.execution_class === "governance_exception" &&
    record?.head_ref === DEMO_VERIFIER_REPAIR_BRANCH;
  const ownedImmutablePaths =
    declaration.execution_class === "governance_exception" &&
    context.policy.governance_exception_allowance.branches.includes(
      record?.head_ref,
    )
      ? new Set([
          context.policy.governance_exception_allowance.approval_path,
          "compliance/human-approvals.yaml",
        ])
      : privateDemoAmendmentBranch
        ? new Set([
            prototypePolicy.private_demo_amendment.approval_artifact_path,
          ])
      : policyAmendmentBranch
        ? new Set([
            prototypePolicy.policy_amendment.approval_artifact_path,
            "compliance/approvals/NODE-2026-07-PENDING-SECURITY-001-A1.md",
          ])
        : structuralMarkerRepairBranch
          ? new Set([STRUCTURAL_MARKER_REPAIR_APPROVAL_PATH])
          : adrMainStateRepairBranch
            ? new Set([ADR_MAIN_STATE_REPAIR_APPROVAL_PATH])
          : demoVerifierRepairBranch
            ? new Set([DEMO_VERIFIER_REPAIR_APPROVAL_PATH])
          : executionEnablementBranch
          ? new Set([
              prototypePolicy.execution_enablement.approval_artifact_path,
            ])
        : new Set();
  const paths = validateDiff(
    entries,
    context.policy,
    repositoryPaths,
    completedPackets,
    finalizingPacket,
    ownedImmutablePaths,
  );
  const inputs = { root, base, head };
  if (record) validateGithubRecord(record, inputs, entries, bodyBytes);
  const bootstrap = isBootstrap(inputs, declaration, paths, record, context);
  const fnd011Allowance = isFnd011Allowance(
    inputs,
    declaration,
    paths,
    record,
  );
  const approvalPacketAllowance = isApprovalPacketAllowance(
    inputs,
    declaration,
    paths,
    record,
    context,
  );
  const governanceExceptionAllowance = isGovernanceExceptionAllowance(
    inputs,
    declaration,
    paths,
    record,
    context,
  );
  const prototypeExecution = validatePrototypeExecution(
    inputs,
    declaration,
    paths,
    record,
  );
  const privateDemoExecution = validatePrivateDemoExecution(
    inputs,
    declaration,
    paths,
    record,
    fixturePrivateDemoState,
  );
  const trueAnswers = Object.entries(declaration.material_change_answers)
    .filter(([, value]) => value)
    .map(([key]) => key);
  const pathRules = paths.map((path) => classifyPath(path, context.policy));
  const hardTriggerPaths = paths.filter((path) =>
    isHardTrigger(path, context.policy),
  );
  const requiresAdr =
    trueAnswers.length > 0 ||
    hardTriggerPaths.length > 0 ||
    pathRules.some(({ default_disposition }) =>
      ["required"].includes(default_disposition),
    );
  const adrDigests = {};
  if (declaration.adr_disposition === "none") {
    assert(declaration.adr_refs.length === 0, "none disposition cannot link an ADR");
    assert(
      specificRationale(declaration.no_adr_rationale),
      "none disposition needs a specific non-placeholder rationale",
    );
    assert(
      trueAnswers.length === 0,
      `none disposition has true material answers: ${trueAnswers.join(", ")}`,
    );
    assert(
      bootstrap ||
        fnd011Allowance ||
        prototypeExecution ||
        !requiresAdr,
      "none disposition is invalid for a material/hard-trigger change",
    );
  } else if (declaration.adr_disposition === "approval_packet") {
    assert(
      approvalPacketAllowance,
      "approval_packet is available only to the exact FND-002 lifecycle",
    );
    assert(
      declaration.adr_refs.length === 1 &&
        declaration.adr_refs[0] ===
          context.policy.approval_packet_allowance.adr_id,
      "approval_packet must cite only ADR-0001",
    );
    const recordForAdr = loadAdrById(
      root,
      declaration.adr_refs[0],
      context,
      fixtureRecords,
    );
    assert(
      recordForAdr.metadata.status === "proposed" &&
        recordForAdr.metadata.approval_refs.length === 0,
      "approval_packet requires a proposed, unapproved ADR",
    );
    adrDigests[declaration.adr_refs[0]] =
      recordForAdr.digest ?? sha256(canonicalJson(recordForAdr.metadata));
  } else {
    assert(declaration.adr_refs.length > 0, "required disposition needs an ADR");
    assert(
      declaration.no_adr_rationale === null,
      "required disposition cannot include a no-ADR rationale",
    );
    for (const adrId of declaration.adr_refs) {
      assert(
        !adrId.includes("/") && !adrId.includes(".."),
        `path traversal ADR reference rejected: ${adrId}`,
      );
      const recordForAdr = loadAdrById(
        root,
        adrId,
        context,
        fixtureRecords,
      );
      const authorizedPolicyAmendmentAdr =
        governanceExceptionAllowance &&
        policyAmendmentBranch &&
        adrId === "ADR-SOLO-D0-POLICY-AMENDMENT-001" &&
        recordForAdr.metadata.status === "proposed";
      const authorizedExecutionEnablementAdr =
        governanceExceptionAllowance &&
        (executionEnablementBranch ||
          structuralMarkerRepairBranch ||
          adrMainStateRepairBranch) &&
        adrId === "ADR-PROTO-ACT-001-EXECUTION-ENABLEMENT-001" &&
        recordForAdr.metadata.status === "proposed";
      const authorizedPrototypeExecutionAdr =
        prototypeExecution &&
        adrId === "ADR-PROTO-ACT-001-EXECUTION-ENABLEMENT-001" &&
        recordForAdr.metadata.status === "proposed";
      const authorizedPrivateDemoAmendmentAdr =
        governanceExceptionAllowance &&
        (privateDemoAmendmentBranch || demoVerifierRepairBranch) &&
        adrId === "ADR-SOLO-D1-PRIVATE-DEMO-001" &&
        recordForAdr.metadata.status === "proposed";
      const authorizedPrivateDemoExecutionAdr =
        privateDemoExecution &&
        adrId === "ADR-SOLO-D1-PRIVATE-DEMO-001" &&
        recordForAdr.metadata.status === "proposed";
      assert(
        recordForAdr.metadata.status === "approved" ||
          authorizedPolicyAmendmentAdr ||
          authorizedExecutionEnablementAdr ||
          authorizedPrototypeExecutionAdr ||
          authorizedPrivateDemoAmendmentAdr ||
          authorizedPrivateDemoExecutionAdr,
        `material implementation cannot use ${recordForAdr.metadata.status} ADR: ${adrId}`,
      );
      assert(
        authorizedPolicyAmendmentAdr ||
          authorizedExecutionEnablementAdr ||
          authorizedPrototypeExecutionAdr ||
          authorizedPrivateDemoAmendmentAdr ||
          authorizedPrivateDemoExecutionAdr ||
          pathsCovered(paths, recordForAdr.metadata.affected_paths),
        `ADR scope does not cover the changed paths: ${adrId}`,
      );
      adrDigests[adrId] =
        recordForAdr.digest ??
        sha256(canonicalJson(recordForAdr.metadata));
    }
  }
  if (declaration.conflicts_detected) {
    assert(
      declaration.decision_request_refs.length > 0,
      "conflict requires a durable decision-request reference",
      3,
      "BLOCKED_SPEC",
    );
    declaration.decision_request_refs.forEach((path) =>
      validateDecisionRequest(
        root,
        path,
        fixtureDecisionRequests,
        declaration.work_packet_id,
      ),
    );
    throw new GovernanceError(
      "material conflict requires a human decision",
      3,
      "BLOCKED_SPEC",
    );
  }
  assert(
    declaration.decision_request_refs.length === 0,
    "decision request cannot exist only as an assertion when conflicts are false",
  );
  const policyBytes = readFileSync(
    join(root, "qa/governance/adr-policy.json"),
  );
  const changedSet = entries
    .map(({ status, score, paths: entryPaths }) => ({
      status,
      score,
      paths: entryPaths,
    }))
    .sort((left, right) =>
      canonicalJson(left).localeCompare(canonicalJson(right)),
    );
  return {
    schema_version: 1,
    result: "VALID",
    merge_eligible: true,
    repository: "mohsinfd/nyaya-saathi",
    work_packet_id: declaration.work_packet_id,
    execution_class: declaration.execution_class,
    exception_id: declaration.exception_id,
    prototype_activity_id: declaration.prototype_activity_id,
    base_commit: base,
    head_commit: head,
    changed_paths: paths,
    changed_path_set_sha256: sha256(canonicalJson(changedSet)),
    declaration_sha256: sha256(canonicalJson(declaration)),
    adr_digests: adrDigests,
    policy_sha256: sha256(policyBytes),
    spec_manifest_sha256: SPEC_MANIFEST_SHA256,
    bootstrap_allowance_used: bootstrap,
    approval_packet_allowance_used: approvalPacketAllowance,
    governance_exception_allowance_used: governanceExceptionAllowance,
    prototype_execution_used: prototypeExecution,
    private_demo_execution_used: privateDemoExecution,
    material_true_count: trueAnswers.length,
    hard_trigger_path_count: hardTriggerPaths.length,
    skipped: 0,
    quarantined: 0,
  };
}

function falseAnswers(context) {
  return Object.fromEntries(
    context.policy.material_change_triggers.map((key) => [key, false]),
  );
}

function declarationBlock(declaration) {
  return `${PR_BEGIN}\n${JSON.stringify(declaration, null, 2)}\n${PR_END}\n`;
}

function baseDeclaration(context) {
  return {
    schema_version: 3,
    execution_class: "canonical_work_packet",
    work_packet_id: "FND-009",
    prototype_activity_id: null,
    exception_id: null,
    spec_manifest_sha256: SPEC_MANIFEST_SHA256,
    adr_disposition: "none",
    adr_refs: [],
    no_adr_rationale:
      "Faithful synthetic governance fixture with no material decision.",
    decision_request_refs: [],
    change_classes: ["governance"],
    material_change_answers: falseAnswers(context),
    data_classes: [],
    canonical_packets_completed: [],
    gates_satisfied: [],
    permissions_changed: [],
    providers_changed: [],
    external_effects: [],
    termination_conditions: [],
    scope_hash: null,
    approval_evidence: null,
    conflicts_detected: false,
  };
}

function syntheticApprovedRecord(context) {
  const metadata = {
    schema_version: 1,
    adr_id: "ADR-SYNTHETIC-PR-001",
    title: "Synthetic approved PR fixture",
    status: "approved",
    created_at: "2026-07-25T17:20:24Z",
    decision_at: "2026-07-25T17:20:24Z",
    decision_owner_principal_ids: [
      "00000000-0000-7000-8000-000000000009",
    ],
    required_approver_roles: ["synthetic-reviewer"],
    approval_refs: ["APR-00000000-0000-7000-8000-000000000009"],
    decision_scope_sha256: "0".repeat(64),
    spec_baseline: BASELINE_ID,
    spec_manifest_sha256: SPEC_MANIFEST_SHA256,
    source_sections: ["00 §10.2"],
    user_problem: "Exercise scoped approved synthetic ADR validation.",
    affected_paths: ["packages/synthetic/**"],
    affected_requirement_ids: ["G-11"],
    affected_control_ids: [],
    affected_gate_ids: ["GATE-BASELINE-001"],
    affected_work_packets: ["FND-009"],
    conflicts: [],
    alternatives: [
      {
        option: "Synthetic fixture only.",
        benefits: ["Deterministic test"],
        failure_modes: ["Fixture failure"],
        migration: "Remove fixture.",
      },
    ],
    decision: "Authorize only the synthetic fixture path.",
    rationale: "SYNTHETIC / NOT AN APPROVAL.",
    safety_impact: "None; fixture.",
    legal_content_impact: "None; NOT LEGAL CONTENT.",
    privacy_impact: "None; D0.",
    evidence_impact: "None; fixture.",
    security_impact: "None; fixture.",
    play_policy_impact: "None; fixture.",
    permissions_impact: "None; fixture.",
    data_retention_impact: "None; fixture.",
    provider_external_effect_impact: "None; fixture.",
    contracts_migrations: ["Synthetic fixture"],
    tests: ["Synthetic fixture"],
    rollout: "None; fixture.",
    rollback: "Remove fixture.",
    supersedes: [],
    residual_risks: ["None; fixture."],
    unresolved_questions: [],
  };
  metadata.decision_scope_sha256 = sha256(
    canonicalJson(decisionScopePayload(metadata)),
  );
  const principals = {
    principals: [
      {
        principal_id: metadata.decision_owner_principal_ids[0],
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
          "sha256:bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb#SYNTHETIC-NOT-AN-APPROVAL",
        evidence_sha256: "b".repeat(64),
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
  validateAdrRecord(
    {
      path: "docs/adr/ADR-SYNTHETIC-PR-001.md",
      metadata,
    },
    { ...context, approvals, principals },
  );
  return {
    path: "docs/adr/ADR-SYNTHETIC-PR-001.md",
    metadata,
    digest: sha256(canonicalJson(metadata)),
  };
}

function expectExit(action, expected, name) {
  try {
    action();
  } catch (error) {
    assert(
      error instanceof GovernanceError && error.exitCode === expected,
      `${name}: unexpected exit/error`,
      2,
    );
    return;
  }
  throw new GovernanceError(`${name}: invalid fixture was accepted`, 2);
}

export function runPrFixtureSuite(root = defaultRoot) {
  const context = repositoryContext(root);
  validatePolicy(context.policy, root);
  let positive = 0;
  let negative = 0;
  let mutations = 0;
  const base = context.policy.bootstrap_allowance.base_commit;
  const head = "1".repeat(40);
  const run = ({
    declaration = baseDeclaration(context),
    entries = [{ status: "M", score: null, paths: ["qa/manifest.yaml"] }],
    record = null,
    fixtureRecords = new Map(),
    fixtureDecisionRequests = new Map(),
    fixturePrivateDemoState = null,
    repositoryPaths = [],
    body = null,
  } = {}) =>
    validateGovernance({
      root,
      base,
      head,
      bodyBytes: Buffer.from(body ?? declarationBlock(declaration)),
      entries,
      record,
      fixtureRecords,
      fixtureDecisionRequests,
      fixturePrivateDemoState,
      repositoryPaths,
    });
  run();
  positive += 1;
  const approved = syntheticApprovedRecord(context);
  const required = baseDeclaration(context);
  required.adr_disposition = "required";
  required.adr_refs = [approved.metadata.adr_id];
  required.no_adr_rationale = null;
  required.material_change_answers.new_third_party_dependency = true;
  required.change_classes = ["dependency"];
  run({
    declaration: required,
    entries: [
      {
        status: "A",
        score: null,
        paths: ["packages/synthetic/example.json"],
      },
    ],
    fixtureRecords: new Map([[approved.metadata.adr_id, approved]]),
  });
  positive += 1;
  run({
    entries: [
      {
        status: "R",
        score: 100,
        paths: ["qa/old.json", "qa/new.json"],
      },
    ],
  });
  positive += 1;
  run({
    entries: [
      {
        status: "C",
        score: 100,
        paths: ["qa/source.json", "qa/copy.json"],
      },
    ],
  });
  positive += 1;
  const bootstrap = baseDeclaration(context);
  bootstrap.no_adr_rationale =
    context.policy.bootstrap_allowance.required_rationale;
  const bootstrapEntries = [
    {
      status: "A",
      score: null,
      paths: ["qa/governance/adr-policy.json"],
    },
    {
      status: "A",
      score: null,
      paths: ["docs/adr/ADR-TEMPLATE.md"],
    },
  ];
  const bootstrapBody = Buffer.from(declarationBlock(bootstrap));
  const bootstrapRecord = {
    schema_version: 1,
    record_kind: "bounded_github_pr_metadata",
    repository: "mohsinfd/nyaya-saathi",
    number: 999,
    url: "https://github.com/mohsinfd/nyaya-saathi/pull/999",
    title: "[FND-009] Synthetic bootstrap fixture",
    body: bootstrapBody.toString("utf8"),
    body_sha256: sha256(bootstrapBody),
    base_ref: "main",
    base_sha: base,
    head_ref: context.policy.bootstrap_allowance.branch,
    head_sha: head,
    changed_files: bootstrapEntries,
    state: "OPEN",
    merge_commit: null,
  };
  validateGovernance({
    root,
    base,
    head,
    bodyBytes: bootstrapBody,
    entries: bootstrapEntries,
    record: bootstrapRecord,
    repositoryPaths: [],
  });
  positive += 1;
  const approvalPacket = baseDeclaration(context);
  approvalPacket.work_packet_id = "FND-002";
  approvalPacket.adr_disposition = "approval_packet";
  approvalPacket.adr_refs = ["ADR-0001"];
  approvalPacket.no_adr_rationale = null;
  approvalPacket.change_classes = [
    "contract",
    "dependency",
    "documentation",
    "evidence",
    "governance",
    "security",
  ];
  approvalPacket.material_change_answers.new_third_party_dependency = true;
  approvalPacket.material_change_answers.security_crypto_media_auth_or_provider_choice = true;
  approvalPacket.data_classes = ["D0"];
  approvalPacket.external_effects = [...fnd002ExternalEffects];
  const fnd002Task = readJson(root, "compliance/build-state.yaml").work_packets[
    "FND-002"
  ];
  const currentBranch = execFileSync(
    "git",
    ["-C", root, "branch", "--show-current"],
    { encoding: "utf8" },
  ).trim();
  const approvalPacketFixtureBranch =
    fnd002Task.branch ??
    (context.policy.approval_packet_allowance.branches.includes(currentBranch)
      ? currentBranch
      : "fnd/FND-002-final-state");
  const approvalPacketEntries = [
    { status: "A", score: null, paths: ["package.json"] },
    {
      status: "A",
      score: null,
      paths: ["qa/evidence/FND-002/environment-preflight.json"],
    },
  ];
  const approvalPacketBody = Buffer.from(declarationBlock(approvalPacket));
  const approvalPacketRecord = {
    schema_version: 1,
    record_kind: "bounded_github_pr_metadata",
    repository: "mohsinfd/nyaya-saathi",
    number: 999,
    url: "https://github.com/mohsinfd/nyaya-saathi/pull/999",
    title: "[FND-002] Synthetic approval-packet fixture",
    body: approvalPacketBody.toString("utf8"),
    body_sha256: sha256(approvalPacketBody),
    base_ref: "main",
    base_sha: context.policy.approval_packet_allowance.base_commit,
    head_ref: approvalPacketFixtureBranch,
    head_sha: head,
    changed_files: approvalPacketEntries,
    state: "OPEN",
    merge_commit: null,
  };
  validateGovernance({
    root,
    base: context.policy.approval_packet_allowance.base_commit,
    head,
    bodyBytes: approvalPacketBody,
    entries: approvalPacketEntries,
    record: approvalPacketRecord,
    repositoryPaths: [],
  });
  positive += 1;
  const prototypePolicy = readJson(
    root,
    context.policy.governance_exception_allowance.policy_path,
  );
  const structuralMarkerRepair = baseDeclaration(context);
  structuralMarkerRepair.execution_class = "governance_exception";
  structuralMarkerRepair.work_packet_id = null;
  structuralMarkerRepair.exception_id = "SOLO-D0-PROTOTYPE-EXCEPTION-001";
  structuralMarkerRepair.adr_disposition = "required";
  structuralMarkerRepair.adr_refs = [STRUCTURAL_MARKER_REPAIR_ADR];
  structuralMarkerRepair.no_adr_rationale = null;
  structuralMarkerRepair.change_classes = [
    "contract",
    "documentation",
    "evidence",
    "governance",
    "security",
  ];
  structuralMarkerRepair.material_change_answers.evidence_integrity_contract_change =
    true;
  structuralMarkerRepair.data_classes = ["D0"];
  structuralMarkerRepair.external_effects = [
    STRUCTURAL_MARKER_REPAIR_EXTERNAL_EFFECT,
  ];
  structuralMarkerRepair.termination_conditions =
    prototypePolicy.termination_conditions.map(({ condition_id }) => condition_id);
  structuralMarkerRepair.scope_hash =
    STRUCTURAL_MARKER_REPAIR_APPROVAL_SHA256;
  structuralMarkerRepair.approval_evidence =
    `sha256:${STRUCTURAL_MARKER_REPAIR_APPROVAL_SHA256}#${STRUCTURAL_MARKER_REPAIR_APPROVAL_PATH}`;
  const structuralMarkerRepairEntries = [
    {
      status: "A",
      score: null,
      paths: [STRUCTURAL_MARKER_REPAIR_APPROVAL_PATH],
    },
    { status: "M", score: null, paths: ["qa/manifest.yaml"] },
    {
      status: "M",
      score: null,
      paths: ["tools/adr/verify-pr-governance.mjs"],
    },
    {
      status: "M",
      score: null,
      paths: ["tools/fnd/verify-fnd001.mjs"],
    },
    {
      status: "M",
      score: null,
      paths: ["tools/github/verify-wave0-hosted.ps1"],
    },
    {
      status: "M",
      score: null,
      paths: ["tools/prototype/verify-proto-act-001.mjs"],
    },
    {
      status: "M",
      score: null,
      paths: ["tools/prototype/verify-solo-d0-lane.mjs"],
    },
    {
      status: "M",
      score: null,
      paths: ["tools/wave0/verify-wave0.mjs"],
    },
  ];
  const runStructuralMarkerRepairCase = (
    declaration,
    headRef = STRUCTURAL_MARKER_REPAIR_BRANCH,
    entries = structuralMarkerRepairEntries,
  ) => {
    const bodyBytes = Buffer.from(declarationBlock(declaration));
    const record = {
      schema_version: 1,
      record_kind: "bounded_github_pr_metadata",
      repository: "mohsinfd/nyaya-saathi",
      number: 999,
      url: "https://github.com/mohsinfd/nyaya-saathi/pull/999",
      title: "[PROTO-ACT-001] Synthetic structural-marker repair fixture",
      body: bodyBytes.toString("utf8"),
      body_sha256: sha256(bodyBytes),
      base_ref: "main",
      base_sha: base,
      head_ref: headRef,
      head_sha: head,
      changed_files: entries,
      state: "OPEN",
      merge_commit: null,
    };
    return validateGovernance({
      root,
      base,
      head,
      bodyBytes,
      entries,
      record,
      repositoryPaths: [],
    });
  };
  runStructuralMarkerRepairCase(structuralMarkerRepair);
  positive += 1;
  for (const [name, action] of [
    [
      "structural-marker repair arbitrary branch",
      () =>
        runStructuralMarkerRepairCase(
          structuredClone(structuralMarkerRepair),
          "governance/PROTO-ACT-001-arbitrary",
        ),
    ],
    [
      "structural-marker repair incorrect approval evidence",
      () => {
        const declaration = structuredClone(structuralMarkerRepair);
        declaration.approval_evidence =
          `sha256:${"0".repeat(64)}#${STRUCTURAL_MARKER_REPAIR_APPROVAL_PATH}`;
        return runStructuralMarkerRepairCase(declaration);
      },
    ],
    [
      "structural-marker repair Android path",
      () =>
        runStructuralMarkerRepairCase(
          structuredClone(structuralMarkerRepair),
          STRUCTURAL_MARKER_REPAIR_BRANCH,
          [
            ...structuredClone(structuralMarkerRepairEntries),
            {
              status: "A",
              score: null,
              paths: ["apps/android/src/main/AndroidManifest.xml"],
            },
          ],
        ),
    ],
    [
      "structural-marker repair broadened effect",
      () => {
        const declaration = structuredClone(structuralMarkerRepair);
        declaration.external_effects.push("Public deployment.");
        return runStructuralMarkerRepairCase(declaration);
      },
    ],
  ]) {
    expectExit(action, 1, name);
    negative += 1;
  }
  const demoVerifierRepair = baseDeclaration(context);
  demoVerifierRepair.execution_class = "governance_exception";
  demoVerifierRepair.work_packet_id = null;
  demoVerifierRepair.exception_id = "SOLO-D1-PRIVATE-DEMO-EXCEPTION-001";
  demoVerifierRepair.adr_disposition = "required";
  demoVerifierRepair.adr_refs = [DEMO_VERIFIER_REPAIR_ADR];
  demoVerifierRepair.no_adr_rationale = null;
  demoVerifierRepair.change_classes = [
    "contract",
    "documentation",
    "evidence",
    "governance",
    "security",
  ];
  demoVerifierRepair.material_change_answers.evidence_integrity_contract_change =
    true;
  demoVerifierRepair.data_classes = ["D0"];
  demoVerifierRepair.external_effects = [
    DEMO_VERIFIER_REPAIR_EXTERNAL_EFFECT,
  ];
  demoVerifierRepair.termination_conditions =
    readJson(root, "compliance/exceptions.yaml").exceptions.find(
      ({ exception_id: id }) =>
        id === "SOLO-D1-PRIVATE-DEMO-EXCEPTION-001",
    ).termination_conditions;
  demoVerifierRepair.scope_hash = DEMO_VERIFIER_REPAIR_APPROVAL_SHA256;
  demoVerifierRepair.approval_evidence =
    `sha256:${DEMO_VERIFIER_REPAIR_APPROVAL_SHA256}#${DEMO_VERIFIER_REPAIR_APPROVAL_PATH}`;
  const demoVerifierRepairEntries = [
    {
      status: "A",
      score: null,
      paths: [DEMO_VERIFIER_REPAIR_APPROVAL_PATH],
    },
    {
      status: "M",
      score: null,
      paths: ["tools/adr/verify-adrs.mjs"],
    },
    {
      status: "M",
      score: null,
      paths: ["tools/adr/verify-pr-governance.mjs"],
    },
    {
      status: "M",
      score: null,
      paths: ["tools/prototype/verify-proto-act-001.mjs"],
    },
  ];
  const runDemoVerifierRepairCase = (
    declaration,
    headRef = DEMO_VERIFIER_REPAIR_BRANCH,
    entries = demoVerifierRepairEntries,
  ) => {
    const bodyBytes = Buffer.from(declarationBlock(declaration));
    const record = {
      schema_version: 1,
      record_kind: "bounded_github_pr_metadata",
      repository: "mohsinfd/nyaya-saathi",
      number: 999,
      url: "https://github.com/mohsinfd/nyaya-saathi/pull/999",
      title: "[DEMO-ACT-001] Synthetic verifier repair fixture",
      body: bodyBytes.toString("utf8"),
      body_sha256: sha256(bodyBytes),
      base_ref: "main",
      base_sha: base,
      head_ref: headRef,
      head_sha: head,
      changed_files: entries,
      state: "OPEN",
      merge_commit: null,
    };
    return validateGovernance({
      root,
      base,
      head,
      bodyBytes,
      entries,
      record,
      repositoryPaths: [],
    });
  };
  runDemoVerifierRepairCase(demoVerifierRepair);
  positive += 1;
  for (const [name, action] of [
    [
      "DEMO verifier repair arbitrary branch",
      () =>
        runDemoVerifierRepairCase(
          structuredClone(demoVerifierRepair),
          "governance/DEMO-ACT-001-arbitrary",
        ),
    ],
    [
      "DEMO verifier repair incorrect approval evidence",
      () => {
        const declaration = structuredClone(demoVerifierRepair);
        declaration.approval_evidence =
          `sha256:${"0".repeat(64)}#${DEMO_VERIFIER_REPAIR_APPROVAL_PATH}`;
        return runDemoVerifierRepairCase(declaration);
      },
    ],
    [
      "DEMO verifier repair Android path",
      () =>
        runDemoVerifierRepairCase(
          structuredClone(demoVerifierRepair),
          DEMO_VERIFIER_REPAIR_BRANCH,
          [
            ...structuredClone(demoVerifierRepairEntries),
            {
              status: "M",
              score: null,
              paths: ["apps/android/src/main/AndroidManifest.xml"],
            },
          ],
        ),
    ],
    [
      "DEMO verifier repair broadened effect",
      () => {
        const declaration = structuredClone(demoVerifierRepair);
        declaration.external_effects.push("Public deployment.");
        return runDemoVerifierRepairCase(declaration);
      },
    ],
  ]) {
    expectExit(action, 1, name);
    negative += 1;
  }
  const adrMainStateRepair = baseDeclaration(context);
  adrMainStateRepair.execution_class = "governance_exception";
  adrMainStateRepair.work_packet_id = null;
  adrMainStateRepair.exception_id = "SOLO-D0-PROTOTYPE-EXCEPTION-001";
  adrMainStateRepair.adr_disposition = "required";
  adrMainStateRepair.adr_refs = [ADR_MAIN_STATE_REPAIR_ADR];
  adrMainStateRepair.no_adr_rationale = null;
  adrMainStateRepair.change_classes = [
    "contract",
    "documentation",
    "evidence",
    "governance",
    "security",
  ];
  adrMainStateRepair.material_change_answers.evidence_integrity_contract_change =
    true;
  adrMainStateRepair.data_classes = ["D0"];
  adrMainStateRepair.external_effects = [
    ADR_MAIN_STATE_REPAIR_EXTERNAL_EFFECT,
  ];
  adrMainStateRepair.termination_conditions =
    prototypePolicy.termination_conditions.map(({ condition_id }) => condition_id);
  adrMainStateRepair.scope_hash = ADR_MAIN_STATE_REPAIR_APPROVAL_SHA256;
  adrMainStateRepair.approval_evidence =
    `sha256:${ADR_MAIN_STATE_REPAIR_APPROVAL_SHA256}#${ADR_MAIN_STATE_REPAIR_APPROVAL_PATH}`;
  const adrMainStateRepairEntries = [
    {
      status: "A",
      score: null,
      paths: [ADR_MAIN_STATE_REPAIR_APPROVAL_PATH],
    },
    {
      status: "M",
      score: null,
      paths: ["tools/adr/verify-adrs.mjs"],
    },
    {
      status: "M",
      score: null,
      paths: ["tools/adr/verify-pr-governance.mjs"],
    },
    {
      status: "M",
      score: null,
      paths: ["tools/github/verify-wave0-hosted.ps1"],
    },
    {
      status: "M",
      score: null,
      paths: ["tools/prototype/verify-proto-act-001.mjs"],
    },
    {
      status: "M",
      score: null,
      paths: ["tools/prototype/verify-solo-d0-lane.mjs"],
    },
    {
      status: "M",
      score: null,
      paths: ["tools/wave0/verify-wave0.mjs"],
    },
  ];
  const runAdrMainStateRepairCase = (
    declaration,
    headRef = ADR_MAIN_STATE_REPAIR_BRANCH,
    entries = adrMainStateRepairEntries,
  ) => {
    const bodyBytes = Buffer.from(declarationBlock(declaration));
    const record = {
      schema_version: 1,
      record_kind: "bounded_github_pr_metadata",
      repository: "mohsinfd/nyaya-saathi",
      number: 999,
      url: "https://github.com/mohsinfd/nyaya-saathi/pull/999",
      title: "[PROTO-ACT-001] Synthetic ADR main-state repair fixture",
      body: bodyBytes.toString("utf8"),
      body_sha256: sha256(bodyBytes),
      base_ref: "main",
      base_sha: base,
      head_ref: headRef,
      head_sha: head,
      changed_files: entries,
      state: "OPEN",
      merge_commit: null,
    };
    return validateGovernance({
      root,
      base,
      head,
      bodyBytes,
      entries,
      record,
      repositoryPaths: [],
    });
  };
  runAdrMainStateRepairCase(adrMainStateRepair);
  positive += 1;
  for (const [name, action] of [
    [
      "ADR main-state repair arbitrary branch",
      () =>
        runAdrMainStateRepairCase(
          structuredClone(adrMainStateRepair),
          "governance/PROTO-ACT-001-arbitrary",
        ),
    ],
    [
      "ADR main-state repair incorrect approval evidence",
      () => {
        const declaration = structuredClone(adrMainStateRepair);
        declaration.approval_evidence =
          `sha256:${"0".repeat(64)}#${ADR_MAIN_STATE_REPAIR_APPROVAL_PATH}`;
        return runAdrMainStateRepairCase(declaration);
      },
    ],
    [
      "ADR main-state repair Android path",
      () =>
        runAdrMainStateRepairCase(
          structuredClone(adrMainStateRepair),
          ADR_MAIN_STATE_REPAIR_BRANCH,
          [
            ...structuredClone(adrMainStateRepairEntries),
            {
              status: "A",
              score: null,
              paths: ["apps/android/src/main/AndroidManifest.xml"],
            },
          ],
        ),
    ],
    [
      "ADR main-state repair broadened effect",
      () => {
        const declaration = structuredClone(adrMainStateRepair);
        declaration.external_effects.push("Public deployment.");
        return runAdrMainStateRepairCase(declaration);
      },
    ],
  ]) {
    expectExit(action, 1, name);
    negative += 1;
  }
  const privateDemoPolicy = readJson(
    root,
    "qa/governance/prototype-policy.json",
  );
  const privateDemoExceptions = readJson(root, "compliance/exceptions.yaml");
  const privateDemoDeclaration = baseDeclaration(context);
  privateDemoDeclaration.execution_class = "solo_d1_private_demo";
  privateDemoDeclaration.work_packet_id = null;
  privateDemoDeclaration.prototype_activity_id = "DEMO-ACT-001";
  privateDemoDeclaration.exception_id =
    "SOLO-D1-PRIVATE-DEMO-EXCEPTION-001";
  privateDemoDeclaration.adr_disposition = "required";
  privateDemoDeclaration.adr_refs = ["ADR-SOLO-D1-PRIVATE-DEMO-001"];
  privateDemoDeclaration.no_adr_rationale = null;
  privateDemoDeclaration.change_classes = [
    "application",
    "documentation",
    "evidence",
    "external_effect",
    "legal_content",
    "privacy",
    "security",
  ];
  privateDemoDeclaration.material_change_answers.new_personal_data_field_or_purpose =
    true;
  privateDemoDeclaration.material_change_answers.legal_language_outside_cms =
    true;
  privateDemoDeclaration.material_change_answers.provider_or_external_effect =
    true;
  privateDemoDeclaration.data_classes = ["D1"];
  privateDemoDeclaration.external_effects = [
    ...PRIVATE_DEMO_EXTERNAL_EFFECTS,
  ];
  privateDemoDeclaration.termination_conditions = [
    ...privateDemoExceptions.exceptions.find(
      ({ exception_id: id }) =>
        id === "SOLO-D1-PRIVATE-DEMO-EXCEPTION-001",
    ).termination_conditions,
  ];
  privateDemoDeclaration.scope_hash =
    privateDemoPolicy.private_demo_amendment.approval_artifact_sha256;
  privateDemoDeclaration.approval_evidence =
    `sha256:${privateDemoDeclaration.scope_hash}#${privateDemoPolicy.private_demo_amendment.approval_artifact_path}`;

  const privateDemoFixtureState = (headRef) => {
    const policy = structuredClone(privateDemoPolicy);
    const lane = readJson(root, "compliance/prototype-lane.yaml");
    const exceptions = structuredClone(privateDemoExceptions);
    const amendment = policy.private_demo_amendment;
    const authorization = policy.private_demo_activity_authorizations[0];
    const demo = lane.private_demo;
    const exception = exceptions.exceptions.find(
      ({ exception_id: id }) =>
        id === "SOLO-D1-PRIVATE-DEMO-EXCEPTION-001",
    );
    const completed = [
      authorization.branches.final_state,
      authorization.branches.post_merge_repair,
    ].includes(headRef);
    amendment.state = "DONE_EVIDENCED";
    authorization.state = completed ? "DONE_EVIDENCED" : "IN_PROGRESS";
    authorization.issue_url =
      "https://github.com/mohsinfd/nyaya-saathi/issues/999";
    exception.state = "ACTIVE_EVIDENCED";
    demo.amendment_state = "DONE_EVIDENCED";
    demo.activity_state = authorization.state;
    demo.capacity = { maximum: 1, used: 1, remaining: 0 };
    demo.activity_count = 1;
    demo.activities = [
      {
        activity_id: "DEMO-ACT-001",
        status: authorization.state,
        execution_class: "solo_d1_private_demo",
        owner_principal_id:
          "019f9991-70b7-73d9-9473-1a5ae36dc4cd",
        exception_id: "SOLO-D1-PRIVATE-DEMO-EXCEPTION-001",
        content_status: "DRAFT_SOURCE_BACKED_NOT_LEGALLY_APPROVED",
        issue_url: authorization.issue_url,
        implementation_pr_url: completed
          ? "https://github.com/mohsinfd/nyaya-saathi/pull/999"
          : null,
        evidence_pr_url: completed
          ? "https://github.com/mohsinfd/nyaya-saathi/pull/1000"
          : null,
        final_pr_url: completed
          ? "https://github.com/mohsinfd/nyaya-saathi/pull/1001"
          : null,
        allowed_paths: [...authorization.allowed_paths],
        permissions: [],
        runtime_egress: "deny_all",
        persistence: "deny_all",
        external_effects: [
          "EXT-DEMO-ACT-001-DIAL-112",
          "EXT-DEMO-ACT-001-DIAL-15100",
        ],
        canonical_packets_completed: [],
        gates_satisfied: [],
        evidence: completed
          ? [
              {
                path: "qa/evidence/DEMO-ACT-001/verification.json",
                sha256: "a".repeat(64),
              },
            ]
          : [],
        branch: completed ? null : headRef,
        merge_commit: completed ? "a".repeat(40) : null,
        release_eligible: false,
      },
    ];
    return { policy, lane, exceptions };
  };
  const privateDemoEntries = [
    {
      status: "M",
      score: null,
      paths: ["apps/android/build.gradle.kts"],
    },
    {
      status: "A",
      score: null,
      paths: ["qa/evidence/DEMO-ACT-001/synthetic.json"],
    },
  ];
  const runPrivateDemoCase = ({
    declaration = privateDemoDeclaration,
    headRef = "demo/DEMO-ACT-001-implementation",
    entries = privateDemoEntries,
    state = privateDemoFixtureState(headRef),
  } = {}) => {
    const bodyBytes = Buffer.from(declarationBlock(declaration));
    const record = {
      schema_version: 1,
      record_kind: "bounded_github_pr_metadata",
      repository: "mohsinfd/nyaya-saathi",
      number: 999,
      url: "https://github.com/mohsinfd/nyaya-saathi/pull/999",
      title: "[DEMO-ACT-001] Synthetic private-demo fixture",
      body: bodyBytes.toString("utf8"),
      body_sha256: sha256(bodyBytes),
      base_ref: "main",
      base_sha: base,
      head_ref: headRef,
      head_sha: head,
      changed_files: entries,
      state: "OPEN",
      merge_commit: null,
    };
    return run({
      declaration,
      entries,
      record,
      fixturePrivateDemoState: state,
      repositoryPaths: [],
    });
  };
  for (const headRef of [
    "demo/DEMO-ACT-001-implementation",
    "demo/DEMO-ACT-001-evidence",
    "demo/DEMO-ACT-001-final-state",
    "demo/DEMO-ACT-001-post-merge-repair",
  ]) {
    const entries =
      headRef === "demo/DEMO-ACT-001-post-merge-repair"
        ? [
            {
              status: "M",
              score: null,
              paths: ["tools/prototype/verify-demo-act-001.mjs"],
            },
          ]
        : privateDemoEntries;
    runPrivateDemoCase({
      headRef,
      entries,
      state: privateDemoFixtureState(headRef),
    });
    positive += 1;
  }
  for (const [name, action] of [
    [
      "private-demo arbitrary branch",
      () =>
        runPrivateDemoCase({
          headRef: "demo/DEMO-ACT-001-arbitrary",
          state: privateDemoFixtureState(
            "demo/DEMO-ACT-001-implementation",
          ),
        }),
    ],
    [
      "private-demo incorrect approval evidence",
      () => {
        const declaration = structuredClone(privateDemoDeclaration);
        declaration.approval_evidence =
          `sha256:${"0".repeat(64)}#${privateDemoPolicy.private_demo_amendment.approval_artifact_path}`;
        return runPrivateDemoCase({ declaration });
      },
    ],
    [
      "private-demo permission",
      () => {
        const declaration = structuredClone(privateDemoDeclaration);
        declaration.permissions_changed.push("android.permission.INTERNET");
        return runPrivateDemoCase({ declaration });
      },
    ],
    [
      "private-demo second activity",
      () => {
        const state = privateDemoFixtureState(
          "demo/DEMO-ACT-001-implementation",
        );
        state.lane.private_demo.activities.push(
          structuredClone(state.lane.private_demo.activities[0]),
        );
        state.lane.private_demo.activity_count = 2;
        return runPrivateDemoCase({ state });
      },
    ],
    [
      "private-demo unauthorized Android path",
      () =>
        runPrivateDemoCase({
          entries: [
            ...privateDemoEntries,
            {
              status: "A",
              score: null,
              paths: ["apps/android/Unauthorized.java"],
            },
          ],
        }),
    ],
    [
      "private-demo broadened effect",
      () => {
        const declaration = structuredClone(privateDemoDeclaration);
        declaration.external_effects.push("Publish a public APK.");
        return runPrivateDemoCase({ declaration });
      },
    ],
    [
      "private-demo production claim",
      () => {
        const declaration = structuredClone(privateDemoDeclaration);
        declaration.material_change_answers.production_or_release_effect =
          true;
        return runPrivateDemoCase({ declaration });
      },
    ],
    [
      "private-demo repair application path",
      () =>
        runPrivateDemoCase({
          headRef: "demo/DEMO-ACT-001-post-merge-repair",
          entries: [
            {
              status: "M",
              score: null,
              paths: ["apps/android/build.gradle.kts"],
            },
          ],
          state: privateDemoFixtureState(
            "demo/DEMO-ACT-001-post-merge-repair",
          ),
        }),
    ],
  ]) {
    expectExit(action, 1, name);
    negative += 1;
  }
  for (const [name, action] of [
    [
      "private-demo one-byte scope digest",
      () => {
        const declaration = structuredClone(privateDemoDeclaration);
        declaration.scope_hash = `0${declaration.scope_hash.slice(1)}`;
        return runPrivateDemoCase({ declaration });
      },
    ],
    [
      "private-demo one-byte expiry",
      () => {
        const state = privateDemoFixtureState(
          "demo/DEMO-ACT-001-implementation",
        );
        state.policy.private_demo_activity_authorizations[0].expires_at =
          "2026-10-25T00:00:01Z";
        return runPrivateDemoCase({ state });
      },
    ],
  ]) {
    expectExit(action, 1, name);
    mutations += 1;
  }
  const decisionRequestPath =
    "docs/adr/DR-00000000-0000-7000-8000-000000000009.md";
  const conflict = baseDeclaration(context);
  conflict.conflicts_detected = true;
  conflict.decision_request_refs = [decisionRequestPath];
  expectExit(
    () =>
      run({
        declaration: conflict,
        fixtureDecisionRequests: new Map([
          [
            decisionRequestPath,
            `# DR-00000000-0000-7000-8000-000000000009: Synthetic conflict

Task: FND-009
State requested: BLOCKED_SPEC
Conflicting/missing sources: SYNTHETIC / NOT AN APPROVAL
User/safety consequence: Synthetic fixture only.
Legal/privacy/security consequence: NOT LEGAL CONTENT; synthetic fixture only.
Options:

1. Stop; safe; no implementation; remove fixture.
2. Request review; explicit decision; delayed work; remove fixture.

Recommended option: Stop for explicit synthetic review.
Affected contracts/tests: FND-009 fixture suite.
Who must decide: synthetic-reviewer
Work that can safely continue: none

${DR_BEGIN}
\`\`\`json
{
  "schema_version": 1,
  "dr_id": "DR-00000000-0000-7000-8000-000000000009",
  "title": "Synthetic conflict",
  "task_id": "FND-009",
  "state_requested": "BLOCKED_SPEC",
  "conflicting_missing_sources": ["SYNTHETIC / NOT AN APPROVAL"],
  "user_safety_consequence": "Synthetic fixture only.",
  "legal_privacy_security_consequence": "NOT LEGAL CONTENT; synthetic fixture only.",
  "options": [
    {
      "option": "Stop.",
      "benefits": ["Safe fixture"],
      "failure_modes": ["No implementation"],
      "migration": "Remove fixture."
    },
    {
      "option": "Request review.",
      "benefits": ["Explicit decision"],
      "failure_modes": ["Delayed work"],
      "migration": "Remove fixture."
    }
  ],
  "recommended_option": "Stop for explicit synthetic review.",
  "affected_contracts_tests": ["FND-009 fixture suite"],
  "decision_roles": ["synthetic-reviewer"],
  "safe_continuation": [],
  "durable_path": "docs/adr/DR-00000000-0000-7000-8000-000000000009.md"
}
\`\`\`
${DR_END}
`,
          ],
        ]),
      }),
    3,
    "durable decision request returns BLOCKED_SPEC",
  );
  positive += 1;
  const first = canonicalJson(run());
  const second = canonicalJson(run());
  assert(first === second, "repeated PR validation output differs", 2);
  positive += 1;

  const runApprovalPacketCase = (
    declaration,
    headRef = approvalPacketFixtureBranch,
  ) => {
    const bodyBytes = Buffer.from(declarationBlock(declaration));
    const record = {
      ...structuredClone(approvalPacketRecord),
      body: bodyBytes.toString("utf8"),
      body_sha256: sha256(bodyBytes),
      head_ref: headRef,
    };
    return validateGovernance({
      root,
      base: context.policy.approval_packet_allowance.base_commit,
      head,
      bodyBytes,
      entries: approvalPacketEntries,
      record,
      repositoryPaths: [],
    });
  };
  const negativeCases = [
    [
      "governed change with no declaration",
      () => run({ body: "No declaration" }),
      1,
    ],
    [
      "missing declaration end marker",
      () =>
        run({
          body: `${PR_BEGIN}\n${JSON.stringify(baseDeclaration(context))}`,
        }),
      1,
    ],
    [
      "duplicate declaration markers",
      () => {
        const body = declarationBlock(baseDeclaration(context));
        return run({ body: `${body}${body}` });
      },
      1,
    ],
    [
      "malformed declaration JSON",
      () => run({ body: `${PR_BEGIN}\n{\n${PR_END}` }),
      1,
    ],
    [
      "untouched placeholder",
      () => {
        const d = baseDeclaration(context);
        d.no_adr_rationale = "<specific rationale>";
        return run({ declaration: d });
      },
      1,
    ],
    [
      "ambiguous disposition",
      () => {
        const d = baseDeclaration(context);
        d.adr_disposition = "maybe";
        return run({ declaration: d });
      },
      1,
    ],
    [
      "approval_packet for another task",
      () => {
        const d = structuredClone(approvalPacket);
        d.work_packet_id = "FND-003";
        return runApprovalPacketCase(d);
      },
      1,
    ],
    [
      "approval_packet on arbitrary branch",
      () =>
        runApprovalPacketCase(
          structuredClone(approvalPacket),
          "fnd/FND-002-arbitrary",
        ),
      1,
    ],
    [
      "approval_packet claims canonical completion",
      () => {
        const d = structuredClone(approvalPacket);
        d.canonical_packets_completed = ["FND-002"];
        return runApprovalPacketCase(d);
      },
      1,
    ],
    [
      "approval_packet claims gate satisfaction",
      () => {
        const d = structuredClone(approvalPacket);
        d.gates_satisfied = ["GATE-ARCH-001"];
        return runApprovalPacketCase(d);
      },
      1,
    ],
    [
      "approval_packet changes external effect",
      () => {
        const d = structuredClone(approvalPacket);
        d.external_effects = ["Public deployment."];
        return runApprovalPacketCase(d);
      },
      1,
    ],
    [
      "approval_packet omits material dependency disclosure",
      () => {
        const d = structuredClone(approvalPacket);
        d.material_change_answers.new_third_party_dependency = false;
        return runApprovalPacketCase(d);
      },
      1,
    ],
    [
      "empty none rationale",
      () => {
        const d = baseDeclaration(context);
        d.no_adr_rationale = "";
        return run({ declaration: d });
      },
      1,
    ],
    [
      "boilerplate none rationale",
      () => {
        const d = baseDeclaration(context);
        d.no_adr_rationale = "no ADR needed";
        return run({ declaration: d });
      },
      1,
    ],
    [
      "none with true material answer",
      () => {
        const d = baseDeclaration(context);
        d.material_change_answers.new_device_permission = true;
        return run({ declaration: d });
      },
      1,
    ],
    [
      "none on hard-trigger path",
      () =>
        run({
          entries: [{ status: "A", score: null, paths: ["package.json"] }],
        }),
      1,
    ],
    [
      "required without ADR",
      () => {
        const d = baseDeclaration(context);
        d.adr_disposition = "required";
        d.no_adr_rationale = null;
        return run({ declaration: d });
      },
      1,
    ],
    [
      "missing ADR",
      () => {
        const d = baseDeclaration(context);
        d.adr_disposition = "required";
        d.adr_refs = ["ADR-MISSING-001"];
        d.no_adr_rationale = null;
        return run({ declaration: d });
      },
      1,
    ],
    [
      "path traversal ADR reference",
      () => {
        const d = baseDeclaration(context);
        d.adr_disposition = "required";
        d.adr_refs = ["ADR-../BAD"];
        d.no_adr_rationale = null;
        return run({ declaration: d });
      },
      1,
    ],
    [
      "unknown change class",
      () => {
        const d = baseDeclaration(context);
        d.change_classes = ["mystery"];
        return run({ declaration: d });
      },
      1,
    ],
    [
      "unknown work packet",
      () => {
        const d = baseDeclaration(context);
        d.work_packet_id = "FND-999";
        return run({ declaration: d });
      },
      1,
    ],
    [
      "unknown schema field",
      () => {
        const d = baseDeclaration(context);
        d.unknown = true;
        return run({ declaration: d });
      },
      1,
    ],
    [
      "wrong schema version",
      () => {
        const d = baseDeclaration(context);
        d.schema_version = 1;
        return run({ declaration: d });
      },
      1,
    ],
    [
      "wrong manifest",
      () => {
        const d = baseDeclaration(context);
        d.spec_manifest_sha256 = "0".repeat(64);
        return run({ declaration: d });
      },
      1,
    ],
    [
      "proposed ADR authorizes implementation",
      () => {
        const d = baseDeclaration(context);
        d.adr_disposition = "required";
        d.adr_refs = ["ADR-SYNTHETIC-PROPOSED-001"];
        d.no_adr_rationale = null;
        const record = structuredClone(approved);
        record.metadata.adr_id = d.adr_refs[0];
        record.metadata.status = "proposed";
        record.metadata.approval_refs = [];
        record.metadata.required_approver_roles = [];
        record.metadata.decision_at = null;
        return run({
          declaration: d,
          fixtureRecords: new Map([[d.adr_refs[0], record]]),
        });
      },
      1,
    ],
    [
      "rejected ADR authorizes implementation",
      () => {
        const d = baseDeclaration(context);
        d.adr_disposition = "required";
        d.adr_refs = ["ADR-SYNTHETIC-REJECTED-001"];
        d.no_adr_rationale = null;
        const record = structuredClone(approved);
        record.metadata.adr_id = d.adr_refs[0];
        record.metadata.status = "rejected";
        record.metadata.approval_refs = [];
        record.metadata.required_approver_roles = [];
        return run({
          declaration: d,
          fixtureRecords: new Map([[d.adr_refs[0], record]]),
        });
      },
      1,
    ],
    [
      "approved ADR scope does not cover path",
      () => {
        const d = structuredClone(required);
        return run({
          declaration: d,
          entries: [
            { status: "M", score: null, paths: ["services/core-api/file.js"] },
          ],
          fixtureRecords: new Map([[approved.metadata.adr_id, approved]]),
        });
      },
      1,
    ],
    [
      "conflict without decision request",
      () => {
        const d = baseDeclaration(context);
        d.conflicts_detected = true;
        return run({ declaration: d });
      },
      3,
    ],
    [
      "asserted PR-comment decision request",
      () => {
        const d = baseDeclaration(context);
        d.conflicts_detected = true;
        d.decision_request_refs = [
          "docs/adr/DR-00000000-0000-7000-8000-000000000009.md",
        ];
        return run({ declaration: d });
      },
      1,
    ],
    [
      "docs spec addition",
      () =>
        run({
          entries: [
            { status: "A", score: null, paths: ["docs/spec/NEW.md"] },
          ],
        }),
      1,
    ],
    [
      "docs spec modification",
      () =>
        run({
          entries: [
            {
              status: "M",
              score: null,
              paths: ["docs/spec/00_README_AND_GOVERNING_DECISIONS.md"],
            },
          ],
        }),
      1,
    ],
    [
      "docs spec deletion",
      () =>
        run({
          entries: [
            {
              status: "D",
              score: null,
              paths: ["docs/spec/SHA256SUMS.txt"],
            },
          ],
        }),
      1,
    ],
    [
      "docs spec rename",
      () =>
        run({
          entries: [
            {
              status: "R",
              score: 100,
              paths: ["docs/spec/SHA256SUMS.txt", "docs/SHA256SUMS.txt"],
            },
          ],
        }),
      1,
    ],
    [
      "legacy baseline ADR mutation",
      () =>
        run({
          entries: [
            {
              status: "M",
              score: null,
              paths: ["docs/adr/ADR-BASELINE-001.md"],
            },
          ],
        }),
      1,
    ],
    [
      "solo-private ADR mutation",
      () =>
        run({
          entries: [
            {
              status: "M",
              score: null,
              paths: ["docs/adr/ADR-WAVE0-SOLO-PRIVATE-001.md"],
            },
          ],
        }),
      1,
    ],
    [
      "completed evidence mutation",
      () =>
        run({
          entries: [
            {
              status: "M",
              score: null,
              paths: ["qa/evidence/FND-006/verification.json"],
            },
          ],
        }),
      1,
    ],
    [
      "approval artifact modification",
      () =>
        run({
          entries: [
            {
              status: "M",
              score: null,
              paths: [
                "compliance/approvals/GATE-BASELINE-001-APPROVAL.md",
              ],
            },
          ],
        }),
      1,
    ],
    [
      "approval artifact deletion",
      () =>
        run({
          entries: [
            {
              status: "D",
              score: null,
              paths: [
                "compliance/approvals/GATE-BASELINE-001-APPROVAL.md",
              ],
            },
          ],
        }),
      1,
    ],
    [
      "unclassified path",
      () =>
        run({
          entries: [
            { status: "A", score: null, paths: ["mystery/file.bin"] },
          ],
        }),
      1,
    ],
    [
      "case-colliding path",
      () =>
        run({
          entries: [
            { status: "A", score: null, paths: ["QA/new.json"] },
          ],
          repositoryPaths: ["qa/new.json"],
        }),
      1,
    ],
    [
      "incomplete rename",
      () => parseNameStatus(Buffer.from("R100\0qa/old.json\0")),
      1,
    ],
    [
      "stale GitHub base",
      () => {
        const body = Buffer.from(declarationBlock(baseDeclaration(context)));
        const entries = [
          { status: "M", score: null, paths: ["qa/manifest.yaml"] },
        ];
        const record = {
          schema_version: 1,
          record_kind: "bounded_github_pr_metadata",
          repository: "mohsinfd/nyaya-saathi",
          number: 999,
          url: "https://github.com/mohsinfd/nyaya-saathi/pull/999",
          title: "Synthetic",
          body: body.toString("utf8"),
          body_sha256: sha256(body),
          base_ref: "main",
          base_sha: "2".repeat(40),
          head_ref: "fnd/FND-009-evidence",
          head_sha: head,
          changed_files: entries,
          state: "OPEN",
          merge_commit: null,
        };
        return validateGovernance({
          root,
          base,
          head,
          bodyBytes: body,
          entries,
          record,
        });
      },
      1,
    ],
    [
      "stale GitHub head",
      () => {
        const body = Buffer.from(declarationBlock(baseDeclaration(context)));
        const entries = [
          { status: "M", score: null, paths: ["qa/manifest.yaml"] },
        ];
        const record = {
          schema_version: 1,
          record_kind: "bounded_github_pr_metadata",
          repository: "mohsinfd/nyaya-saathi",
          number: 999,
          url: "https://github.com/mohsinfd/nyaya-saathi/pull/999",
          title: "Synthetic",
          body: body.toString("utf8"),
          body_sha256: sha256(body),
          base_ref: "main",
          base_sha: base,
          head_ref: "fnd/FND-009-evidence",
          head_sha: "2".repeat(40),
          changed_files: entries,
          state: "OPEN",
          merge_commit: null,
        };
        return validateGovernance({
          root,
          base,
          head,
          bodyBytes: body,
          entries,
          record,
        });
      },
      1,
    ],
    [
      "stale changed-path digest",
      () => {
        const body = Buffer.from(declarationBlock(baseDeclaration(context)));
        const entries = [
          { status: "M", score: null, paths: ["qa/manifest.yaml"] },
        ];
        const record = {
          schema_version: 1,
          record_kind: "bounded_github_pr_metadata",
          repository: "mohsinfd/nyaya-saathi",
          number: 999,
          url: "https://github.com/mohsinfd/nyaya-saathi/pull/999",
          title: "Synthetic",
          body: body.toString("utf8"),
          body_sha256: sha256(body),
          base_ref: "main",
          base_sha: base,
          head_ref: "fnd/FND-009-evidence",
          head_sha: head,
          changed_files: [
            { status: "M", score: null, paths: ["qa/other.json"] },
          ],
          state: "OPEN",
          merge_commit: null,
        };
        return validateGovernance({
          root,
          base,
          head,
          bodyBytes: body,
          entries,
          record,
        });
      },
      1,
    ],
  ];
  for (const [name, action, exit] of negativeCases) {
    expectExit(action, exit, name);
    negative += 1;
  }

  for (const [name, mutate] of [
    [
      "one-byte PR body mutation",
      (value) => {
        const index = Buffer.from(value).indexOf("Faithful");
        assert(index >= 0, "PR mutation target is absent", 2);
        value[index] = "X".charCodeAt(0);
      },
    ],
    [
      "one-byte diff mutation",
      (value) => {
        value[0].paths[0] = "qa/manifest-mutated.yaml";
      },
    ],
    [
      "one-byte policy digest mutation",
      () => {
        const bytes = Buffer.from(
          readFileSync(join(root, "qa/governance/adr-policy.json")),
        );
        bytes[Math.floor(bytes.length / 2)] ^= 1;
        assert(
          sha256(bytes) ===
            sha256(
              readFileSync(join(root, "qa/governance/adr-policy.json")),
            ),
          "mutated policy unexpectedly matched",
        );
      },
    ],
    [
      "one-byte declaration digest mutation",
      () => {
        const declaration = baseDeclaration(context);
        const original = sha256(canonicalJson(declaration));
        declaration.no_adr_rationale += "x";
        assert(
          sha256(canonicalJson(declaration)) === original,
          "mutated declaration unexpectedly matched",
        );
      },
    ],
  ]) {
    expectExit(() => {
      if (name === "one-byte PR body mutation") {
        const bytes = [
          ...Buffer.from(declarationBlock(baseDeclaration(context))),
        ];
        const original = sha256(Buffer.from(bytes));
        mutate(bytes);
        assert(sha256(Buffer.from(bytes)) === original, name);
      } else if (name === "one-byte diff mutation") {
        const entries = [
          { status: "M", score: null, paths: ["qa/manifest.yaml"] },
        ];
        const original = sha256(canonicalJson(entries));
        mutate(entries);
        assert(sha256(canonicalJson(entries)) === original, name);
      } else {
        mutate();
      }
    }, 1, name);
    mutations += 1;
  }
  const adrFixtures = runAdrFixtureSuite(root);
  const output = { positive, negative, mutations, adr_fixture_dependency: adrFixtures };
  assert(
    canonicalJson(output) === canonicalJson(structuredClone(output)),
    "fixture summary is not deterministic",
    2,
  );
  return output;
}

function parseArgs(args) {
  const options = {
    root: defaultRoot,
    base: null,
    head: null,
    body: null,
    record: null,
    report: null,
    fixtureSuite: false,
    determinism: false,
  };
  for (let index = 0; index < args.length; index += 1) {
    const value = args[index];
    if (value === "--repo-root") options.root = resolve(args[++index] ?? "");
    else if (value === "--base") options.base = args[++index] ?? null;
    else if (value === "--head") options.head = args[++index] ?? null;
    else if (value === "--pr-body-file") options.body = args[++index] ?? null;
    else if (value === "--github-record") options.record = args[++index] ?? null;
    else if (value === "--write-report") options.report = args[++index] ?? null;
    else if (value === "--fixture-suite") options.fixtureSuite = true;
    else if (value === "--determinism-check") options.determinism = true;
    else throw new GovernanceError(`unknown argument: ${value}`, 2);
  }
  return options;
}

function main() {
  try {
    const options = parseArgs(process.argv.slice(2));
    let result;
    if (options.fixtureSuite) {
      result = { mode: "fixtures", ...runPrFixtureSuite(options.root) };
    } else {
      assert(
        shaPattern.test(options.base ?? "") &&
          shaPattern.test(options.head ?? "") &&
          options.body &&
          options.record,
        "actual validation requires explicit 40-char --base/--head, --pr-body-file and --github-record",
        2,
      );
      assert(
        gitSucceeds(options.root, ["cat-file", "-e", `${options.base}^{commit}`]) &&
          gitSucceeds(options.root, ["cat-file", "-e", `${options.head}^{commit}`]),
        "base/head commit does not exist",
        2,
      );
      const bodyPath = resolve(options.root, options.body);
      const recordPath = resolve(options.root, options.record);
      assert(
        /^qa[\\/]evidence[\\/](?:FND-(?:002|009|011)|SOLO-D0-(?:PROTOTYPE-EXCEPTION-001|POLICY-AMENDMENT-001)|SOLO-D1-PRIVATE-DEMO-AMENDMENT-001|DEMO-ACT-001-PRE-MERGE-VERIFIER-COMPATIBILITY-001|PROTO-ACT-001(?:-EXECUTION-ENABLEMENT-001)?)(?:[\\/]|$)/u.test(
          relative(options.root, bodyPath),
        ) &&
          /^qa[\\/]evidence[\\/](?:FND-(?:002|009|011)|SOLO-D0-(?:PROTOTYPE-EXCEPTION-001|POLICY-AMENDMENT-001)|SOLO-D1-PRIVATE-DEMO-AMENDMENT-001|DEMO-ACT-001-PRE-MERGE-VERIFIER-COMPATIBILITY-001|PROTO-ACT-001(?:-EXECUTION-ENABLEMENT-001)?)(?:[\\/]|$)/u.test(
            relative(options.root, recordPath),
          ),
        "PR inputs must be bounded approved governance evidence files",
        2,
      );
      const entries = gitDiffEntries(options.root, options.base, options.head);
      const bodyBytes = readFileSync(bodyPath);
      const record = JSON.parse(readFileSync(recordPath, "utf8"));
      const repositoryPaths = git(
        options.root,
        ["ls-tree", "-r", "--name-only", options.head],
      )
        .trim()
        .split(/\r?\n/u)
        .filter(Boolean);
      result = validateGovernance({
        root: options.root,
        base: options.base,
        head: options.head,
        bodyBytes,
        entries,
        record,
        repositoryPaths,
      });
      if (options.determinism) {
        const repeat = validateGovernance({
          root: options.root,
          base: options.base,
          head: options.head,
          bodyBytes,
          entries,
          record,
          repositoryPaths,
        });
        assert(
          canonicalJson(result) === canonicalJson(repeat),
          "repeated actual validation output differs",
          2,
        );
        result.determinism_check = "PASS";
      }
    }
    if (options.report) {
      const reportPath = resolve(options.root, options.report);
      assert(
        /^qa[\\/]evidence[\\/](?:FND-(?:002|009|011)|SOLO-D0-(?:PROTOTYPE-EXCEPTION-001|POLICY-AMENDMENT-001)|PROTO-ACT-001(?:-EXECUTION-ENABLEMENT-001)?)(?:[\\/]|$)/u.test(
          relative(options.root, reportPath),
        ),
        "report must stay under an authorized governance evidence directory",
        2,
      );
      writeFileSync(reportPath, canonicalJson(result), "utf8");
    }
    if (options.fixtureSuite) {
      console.log(
        `PASS FND-009 PR governance fixtures: ${result.positive} positive; ${result.negative} negative; ${result.mutations} mutation cases; ADR dependency ${result.adr_fixture_dependency.positive}/${result.adr_fixture_dependency.negative}/${result.adr_fixture_dependency.mutations}; deterministic output; 0 skipped.`,
      );
    } else {
      console.log(
        `PASS FND-009 PR governance: ${result.changed_paths.length} governed paths; changed-set ${result.changed_path_set_sha256}; declaration ${result.declaration_sha256}; bootstrap=${result.bootstrap_allowance_used}; merge_eligible=true; 0 skipped.`,
      );
    }
  } catch (error) {
    const exitCode =
      error instanceof GovernanceError ? error.exitCode : 2;
    console.error(
      `${exitCode === 3 ? "BLOCKED_SPEC" : "FAIL"} FND-009 PR governance: ${error.message}`,
    );
    process.exitCode = exitCode;
  }
}

main();
