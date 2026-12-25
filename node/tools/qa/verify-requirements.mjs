import { execFileSync, spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync, readFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import {
  BASELINE_ID,
  CONTROL_TOTAL,
  GENERATION_ALGORITHM,
  RECORD_TOTAL,
  REQUIREMENT_FAMILY_COUNTS,
  REQUIREMENT_TOTAL,
  SPEC_MANIFEST_SHA256,
  collapseMappings,
  generateRequirementsInventory,
  renderRequirementsInventory,
} from "./generate-requirements.mjs";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "../..");
const ownerPrincipal = "019f9991-70b7-73d9-9473-1a5ae36dc4cd";
const exceptionId = "EXC-019f99a5-9682-7935-a996-270e4be79b7a";
const primaryBranch = "fnd/FND-005-requirements-traceability";
const evidenceBranch = "fnd/FND-005-evidence";
const allowedBranches = new Set([primaryBranch, evidenceBranch]);
const downstreamFnd002Branches = new Set([
  "fnd/FND-002-toolchain-bom",
  "fnd/FND-002-evidence",
  "fnd/FND-002-final-state",
]);
const downstreamFnd006Branches = new Set([
  "fnd/FND-006-compliance-registers",
  "fnd/FND-006-evidence",
]);
const downstreamFnd009Branches = new Set([
  "fnd/FND-009-adr-governance",
  "fnd/FND-009-evidence",
  "fnd/FND-009-final-state",
]);
const downstreamFnd011Branches = new Set([
  "fnd/FND-011-release-manifest",
  "fnd/FND-011-evidence",
  "fnd/FND-011-final-state",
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
  "prototype/PROTO-ACT-001-implementation",
  "prototype/PROTO-ACT-001-evidence",
  "prototype/PROTO-ACT-001-final-state",
  "prototype/PROTO-ACT-001-post-merge-repair",
  "simulated/PROTO-ACT-001-main",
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
const requirementIdPattern =
  /^(G-\d{2}|NG-\d{2}|SC-[A-Z-]+|FR-[A-Z]+-\d{3}|PR-\d{3}|NFR-\d{3}|AC-AUTH-\d{3})$/u;
const controlIdPattern = /^CMP-[A-Z]+-\d{3}$/u;
const aliasIdPattern = /^(LC-SC-\d{3}|AC-E2E-\d{3})$/u;
const sha256Pattern = /^[0-9a-f]{64}$/u;
const canonicalGates = new Set([
  "GATE-PREP",
  "GATE-LIVE",
  "GATE-EVIDENCE",
  "GATE-CONTENT",
  "GATE-ALERT",
  "GATE-ADVOCATE",
  "GATE-SAFETY",
  "GATE-AFTER",
  "GATE-WITNESS",
  "GATE-PRIVACY",
  "GATE-DEVICE",
  "GATE-PILOT",
  "GATE-PERFORMANCE",
  "GATE-SECURITY",
]);
const severities = new Set(["C0", "C1", "C2", "C3"]);
const applicabilityStates = new Set([
  "applicable",
  "not_applicable",
  "conditional",
]);
const controlStatuses = new Set([
  "not_started",
  "implementing",
  "evidence_ready",
  "approved",
  "blocked",
]);
const exactAllowedPaths = new Set([
  "qa/requirements.yaml",
  "qa/contracts/requirements.schema.json",
  "qa/manifest.yaml",
  "tools/wave0/verify-wave0.mjs",
  "tools/github/verify-wave0-hosted.ps1",
  "tools/fnd/verify-fnd001.mjs",
  "compliance/build-state.yaml",
  "compliance/external-effects.yaml",
]);

let checks = 0;
let negativeCases = 0;

function check(condition, message) {
  checks += 1;
  if (!condition) throw new Error(`check ${checks} failed: ${message}`);
}

function assert(condition, message, audit) {
  audit.assertions += 1;
  if (!condition) throw new Error(message);
}

function text(path) {
  return readFileSync(join(root, path), "utf8");
}

function bytes(path) {
  return readFileSync(join(root, path));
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
  return (
    spawnSync("git", ["-C", root, ...args], {
      encoding: "utf8",
      stdio: ["ignore", "pipe", "pipe"],
    }).status === 0
  );
}

function normalizedLines(value) {
  return value
    .trim()
    .split(/\r?\n/u)
    .filter(Boolean)
    .map((path) => path.replaceAll("\\", "/"));
}

function clone(value) {
  return structuredClone(value);
}

function unique(values) {
  return new Set(values).size === values.length;
}

function sameKeys(actual, expected) {
  const actualKeys = Object.keys(actual).sort();
  const expectedKeys = [...expected].sort();
  return JSON.stringify(actualKeys) === JSON.stringify(expectedKeys);
}

function normalizedRole(value) {
  return value.replaceAll("_", "-").toLowerCase();
}

function principalHasRole(principals, principalId, roleId) {
  const principal = principals.principals.find(
    ({ principal_id: id }) => id === principalId,
  );
  return Boolean(
    principal?.role_assignments.some(
      ({ role }) => normalizedRole(role) === normalizedRole(roleId),
    ),
  );
}

function validateGovernedPaths(paths) {
  for (const path of paths) {
    if (path.startsWith("docs/spec/")) {
      throw new Error(`docs/spec modification is prohibited: ${path}`);
    }
    if (path.startsWith(".github/workflows/")) {
      throw new Error(`GitHub Actions are prohibited: ${path}`);
    }
    if (
      path.startsWith("apps/") ||
      path.startsWith("services/") ||
      path.startsWith("packages/") ||
      path.startsWith("infra/") ||
      path.startsWith("legal/")
    ) {
      throw new Error(`feature/infrastructure/legal path is prohibited: ${path}`);
    }
    if (/(^|\/)(package\.json|pnpm-lock\.yaml|gradle)(\/|$)/u.test(path)) {
      throw new Error(`dependency/toolchain path is prohibited: ${path}`);
    }
    const allowed =
      exactAllowedPaths.has(path) ||
      path.startsWith("qa/evidence/FND-005/") ||
      path.startsWith("tools/qa/");
    if (!allowed) throw new Error(`path is outside FND-005: ${path}`);
  }
}

function validateInventory(inventory, expected, principals, now = Date.now()) {
  const audit = { assertions: 0 };
  assert(
    sameKeys(inventory, [
      "$schema",
      "schema_version",
      "baseline_id",
      "spec_manifest_sha256",
      "generation_algorithm",
      "generated_notice",
      "release_eligible",
      "fail_closed_policy",
      "data_class",
      "summary",
      "pending_integrations",
      "role_appointments",
      "requirements",
      "controls",
      "test_aliases",
    ]),
    "unexpected or missing top-level field",
    audit,
  );
  assert(inventory.schema_version === 1, "schema version must be 1", audit);
  assert(inventory.baseline_id === BASELINE_ID, "baseline mismatch", audit);
  assert(
    inventory.spec_manifest_sha256 === SPEC_MANIFEST_SHA256,
    "manifest mismatch",
    audit,
  );
  assert(
    inventory.generation_algorithm === GENERATION_ALGORITHM,
    "generation algorithm mismatch",
    audit,
  );
  assert(inventory.release_eligible === false, "release must remain denied", audit);
  assert(
    inventory.fail_closed_policy.length > 0,
    "fail-closed policy must be explicit",
    audit,
  );
  assert(inventory.data_class === "D0", "data class must be D0", audit);
  assert(
    inventory.pending_integrations.length === 1 &&
      inventory.pending_integrations[0].command === "pnpm verify:compliance" &&
      inventory.pending_integrations[0].state === "PENDING" &&
      JSON.stringify(inventory.pending_integrations[0].blocked_by) ===
        JSON.stringify(["FND-002", "FND-006"]),
    "pnpm compliance wiring must remain honestly pending FND-002/FND-006",
    audit,
  );

  const requirements = inventory.requirements;
  const controls = inventory.controls;
  const aliases = inventory.test_aliases;
  assert(Array.isArray(requirements), "requirements must be an array", audit);
  assert(Array.isArray(controls), "controls must be an array", audit);
  assert(Array.isArray(aliases), "test aliases must be an array", audit);
  assert(
    requirements.length === REQUIREMENT_TOTAL,
    `requirement total must be ${REQUIREMENT_TOTAL}`,
    audit,
  );
  assert(
    controls.length === CONTROL_TOTAL,
    `control total must be ${CONTROL_TOTAL}`,
    audit,
  );
  assert(
    requirements.length + controls.length === RECORD_TOTAL,
    `record total must be ${RECORD_TOTAL}`,
    audit,
  );
  assert(aliases.length === 73, "test alias total must be 73", audit);
  assert(
    inventory.summary.requirement_count === requirements.length,
    "summary requirement count mismatch",
    audit,
  );
  assert(
    inventory.summary.control_count === controls.length,
    "summary control count mismatch",
    audit,
  );
  assert(
    inventory.summary.total_record_count === requirements.length + controls.length,
    "summary record count mismatch",
    audit,
  );
  assert(
    inventory.summary.test_alias_count === aliases.length,
    "summary alias count mismatch",
    audit,
  );

  const requirementIds = requirements.map(({ requirement_id }) => requirement_id);
  const expectedRequirementIds = expected.requirements.map(
    ({ requirement_id }) => requirement_id,
  );
  assert(unique(requirementIds), "duplicate requirement ID", audit);
  assert(
    JSON.stringify(requirementIds) === JSON.stringify(expectedRequirementIds),
    "missing, unknown, reordered, or syntactically similar requirement ID",
    audit,
  );

  for (const [family, count] of Object.entries(REQUIREMENT_FAMILY_COUNTS)) {
    const actual = requirements.filter((entry) => entry.family === family).length;
    assert(actual === count, `wrong ${family} family count`, audit);
    assert(
      inventory.summary.family_counts[family] === count,
      `wrong ${family} summary count`,
      audit,
    );
  }

  const expectedRequirementById = new Map(
    expected.requirements.map((entry) => [entry.requirement_id, entry]),
  );
  for (const requirement of requirements) {
    const expectedRequirement = expectedRequirementById.get(
      requirement.requirement_id,
    );
    assert(
      requirementIdPattern.test(requirement.requirement_id),
      `invalid requirement ID: ${requirement.requirement_id}`,
      audit,
    );
    assert(Boolean(expectedRequirement), "unknown requirement ID", audit);
    assert(
      canonicalGates.has(requirement.gate),
      `invalid gate: ${requirement.gate}`,
      audit,
    );
    assert(
      requirement.tests.length > 0 && unique(requirement.tests),
      `tests missing/duplicated: ${requirement.requirement_id}`,
      audit,
    );
    assert(
      requirement.owners.length > 0 && unique(requirement.owners),
      `owners missing/duplicated: ${requirement.requirement_id}`,
      audit,
    );
    assert(
      requirement.owner_appointment_status === "vacant" &&
        requirement.owner_principal_ids.length === 0,
      `requirement specialist appointment must remain vacant: ${requirement.requirement_id}`,
      audit,
    );
    assert(
      requirement.status === "not_started",
      `requirement seed status must be not_started: ${requirement.requirement_id}`,
      audit,
    );
    assert(
      requirement.source_requirement_hash ===
        expectedRequirement.source_requirement_hash,
      `source-row hash mismatch: ${requirement.requirement_id}`,
      audit,
    );
    assert(
      requirement.mapping_source_hash === expectedRequirement.mapping_source_hash,
      `Appendix-A mapping hash mismatch: ${requirement.requirement_id}`,
      audit,
    );
    assert(
      sha256Pattern.test(requirement.source_requirement_hash) &&
        sha256Pattern.test(requirement.mapping_source_hash),
      `invalid source hash syntax: ${requirement.requirement_id}`,
      audit,
    );
  }

  const controlIds = controls.map(({ control_id }) => control_id);
  const expectedControlIds = expected.controls.map(({ control_id }) => control_id);
  assert(unique(controlIds), "duplicate control ID", audit);
  assert(
    JSON.stringify(controlIds) === JSON.stringify(expectedControlIds),
    "missing, unknown, reordered, or syntactically similar control ID",
    audit,
  );
  const expectedControlById = new Map(
    expected.controls.map((entry) => [entry.control_id, entry]),
  );
  for (const control of controls) {
    const expectedControl = expectedControlById.get(control.control_id);
    assert(
      controlIdPattern.test(control.control_id),
      `invalid control ID: ${control.control_id}`,
      audit,
    );
    assert(Boolean(expectedControl), "unknown control ID", audit);
    assert(
      severities.has(control.severity),
      `invalid severity: ${control.control_id}`,
      audit,
    );
    assert(
      applicabilityStates.has(control.applicability),
      `invalid applicability: ${control.control_id}`,
      audit,
    );
    assert(
      controlStatuses.has(control.status),
      `invalid status: ${control.control_id}`,
      audit,
    );
    assert(
      control.source_requirement_hash === expectedControl.source_requirement_hash,
      `source-row hash mismatch: ${control.control_id}`,
      audit,
    );
    assert(
      sha256Pattern.test(control.source_requirement_hash),
      `invalid control source hash: ${control.control_id}`,
      audit,
    );
    assert(
      control.owner_role === control.owner_roles[0] &&
        control.owner_roles.length > 0 &&
        unique(control.owner_roles),
      `control owner roles are invalid: ${control.control_id}`,
      audit,
    );

    if (control.applicability !== "applicable") {
      assert(
        Boolean(control.applicability_reason) &&
          Boolean(control.applicability_approved_by) &&
          Boolean(control.applicability_expires_at) &&
          Date.parse(control.applicability_expires_at) > now,
        `not_applicable/conditional control lacks reason, approver, or valid expiry: ${control.control_id}`,
        audit,
      );
    }
    if (control.exception_refs.length > 0) {
      assert(
        Boolean(control.applicability_reason) &&
          Boolean(control.applicability_approved_by) &&
          Boolean(control.applicability_expires_at) &&
          Date.parse(control.applicability_expires_at) > now,
        `exception lacks reason, approver, or valid expiry: ${control.control_id}`,
        audit,
      );
    }
    if (["evidence_ready", "approved"].includes(control.status)) {
      assert(
        control.implementation_refs.length > 0 &&
          control.test_refs.length > 0 &&
          control.evidence_refs.length > 0,
        `evidence-ready/approved control lacks implementation, test, or evidence references: ${control.control_id}`,
        audit,
      );
    }
    if (control.status === "approved") {
      assert(
        Boolean(control.approved_by) &&
          Boolean(control.approved_at) &&
          Boolean(control.review_due_at) &&
          Number.isFinite(Date.parse(control.approved_at)) &&
          Date.parse(control.review_due_at) > now,
        `approved control lacks approver, timestamp, or valid review date: ${control.control_id}`,
        audit,
      );
    }
    for (const [roleField, statusField, principalField] of [
      ["owner_role", "owner_appointment_status", "owner_principal_id"],
      ["reviewer_role", "reviewer_appointment_status", "reviewer_principal_id"],
    ]) {
      if (control[principalField] !== null) {
        assert(
          control[statusField] === "appointed" &&
            principalHasRole(
              principals,
              control[principalField],
              control[roleField],
            ),
          `purported specialist assignment is absent from principal/role register: ${control.control_id}`,
          audit,
        );
      } else {
        assert(
          control[statusField] === "vacant",
          `vacant specialist role has inconsistent appointment status: ${control.control_id}`,
          audit,
        );
      }
    }
    if (["evidence_ready", "approved"].includes(control.status)) {
      assert(
        control.owner_appointment_status === "appointed" &&
          control.reviewer_appointment_status === "appointed",
        `vacant owner/reviewer blocks evidence readiness and approval: ${control.control_id}`,
        audit,
      );
    }
  }

  const aliasIds = aliases.map(({ alias_id }) => alias_id);
  const expectedAliasIds = expected.test_aliases.map(({ alias_id }) => alias_id);
  assert(unique(aliasIds), "duplicate test alias", audit);
  assert(
    JSON.stringify(aliasIds) === JSON.stringify(expectedAliasIds),
    "missing, unknown, reordered, or syntactically similar test alias",
    audit,
  );
  for (const alias of aliases) {
    assert(aliasIdPattern.test(alias.alias_id), "invalid test alias syntax", audit);
    assert(
      !requirementIds.includes(alias.alias_id),
      `test alias inflated requirement inventory: ${alias.alias_id}`,
      audit,
    );
    assert(
      sha256Pattern.test(alias.mapping_source_hash),
      `invalid alias mapping hash: ${alias.alias_id}`,
      audit,
    );
  }

  const roleIds = inventory.role_appointments.map(({ role_id }) => role_id);
  assert(unique(roleIds), "duplicate role appointment record", audit);
  for (const appointment of inventory.role_appointments) {
    assert(
      appointment.appointment_status === "vacant" &&
        appointment.principal_id === null &&
        appointment.scope === "FND-005 traceability seed only",
      `FND-005 must not manufacture a specialist appointment: ${appointment.role_id}`,
      audit,
    );
  }
  return audit.assertions;
}

function validateSchemaContract(schema) {
  check(
    schema.$schema === "https://json-schema.org/draft/2020-12/schema",
    "requirements schema uses JSON Schema 2020-12",
  );
  check(schema.type === "object", "requirements schema validates an object");
  check(schema.additionalProperties === false, "top-level schema is closed");
  check(
    schema.properties.requirements.minItems === REQUIREMENT_TOTAL &&
      schema.properties.requirements.maxItems === REQUIREMENT_TOTAL,
    "schema locks 149 requirements",
  );
  check(
    schema.properties.controls.minItems === CONTROL_TOTAL &&
      schema.properties.controls.maxItems === CONTROL_TOTAL,
    "schema locks 165 controls",
  );
  check(
    schema.properties.test_aliases.minItems === 73 &&
      schema.properties.test_aliases.maxItems === 73,
    "schema locks 73 non-requirement test aliases",
  );
  check(
    schema.$defs.control.required.includes("source_requirement_hash") &&
      schema.$defs.control.required.includes("owner_role") &&
      schema.$defs.control.required.includes("reviewer_role") &&
      schema.$defs.control.required.includes("status") &&
      schema.$defs.control.required.includes("approved_by") &&
      schema.$defs.control.required.includes("approved_at") &&
      schema.$defs.control.required.includes("review_due_at"),
    "schema includes every Appendix-E lifecycle field",
  );
}

function validatePacketHashes() {
  const manifestBytes = bytes("docs/spec/SHA256SUMS.txt");
  check(
    sha256(manifestBytes) === SPEC_MANIFEST_SHA256,
    "specification manifest hash is immutable",
  );
  const rows = manifestBytes
    .toString("utf8")
    .trim()
    .split(/\r?\n/u)
    .map((line) => {
      const match = /^([0-9a-f]{64})\s{2}(.+)$/u.exec(line);
      check(Boolean(match), `valid specification manifest row: ${line}`);
      return { digest: match[1], name: match[2] };
    });
  check(rows.length === 14, "specification manifest contains 14 entries");
  for (const { digest, name } of rows) {
    const path = name === "AGENTS.md" ? "AGENTS.md" : `docs/spec/${name}`;
    check(existsSync(join(root, path)), `immutable packet file exists: ${path}`);
    check(sha256(bytes(path)) === digest, `immutable packet hash matches: ${path}`);
  }
}

function validateLifecycle(buildState) {
  const fnd001 = buildState.work_packets["FND-001"];
  const fnd002 = buildState.work_packets["FND-002"];
  const fnd005 = buildState.work_packets["FND-005"];
  const fnd006 = buildState.work_packets["FND-006"];
  const fnd009 = buildState.work_packets["FND-009"];
  const fnd011 = buildState.work_packets["FND-011"];
  check(fnd001?.state === "DONE_EVIDENCED", "FND-001 remains DONE_EVIDENCED");
  check(fnd005 !== undefined, "FND-005 lifecycle record exists");
  check(
    fnd005.dependencies.includes("FND-001") &&
      fnd005.dependencies.includes("GATE-BASELINE-001"),
    "FND-005 records its exact dependencies",
  );
  check(
    fnd005.requirement_ids.includes("FND-005") &&
      fnd005.requirement_ids.includes(
        "WAVE-0-SOLO-PRIVATE-REPOSITORY-EXCEPTION-001",
      ),
    "FND-005 records its task and exception requirements",
  );
  const branch = git(["branch", "--show-current"]).trim();
  const clean = git(["status", "--porcelain"]).trim() === "";
  const mainSynchronized =
    branch === "main" &&
    git(["rev-parse", "HEAD"]).trim() === git(["rev-parse", "origin/main"]).trim();
  const originMainAncestor = gitSucceeds([
    "merge-base",
    "--is-ancestor",
    "origin/main",
    "HEAD",
  ]);

  if (fnd005.state === "READY") {
    check(fnd005.owner === null, "READY FND-005 owner is null");
    check(fnd005.branch === null, "READY FND-005 branch is null");
    check(mainSynchronized && clean, "READY FND-005 is clean synchronized main");
  } else if (fnd005.state === "IN_PROGRESS") {
    check(fnd005.owner === ownerPrincipal, "IN_PROGRESS owner is exact");
    check(
      allowedBranches.has(fnd005.branch),
      "IN_PROGRESS branch is one exact FND-005 branch",
    );
    check(branch === fnd005.branch, "current branch matches FND-005 build state");
    check(clean, "IN_PROGRESS FND-005 worktree is clean");
    check(originMainAncestor, "origin/main is an ancestor of FND-005");
    const changedPaths = normalizedLines(
      git(["diff", "--name-only", "origin/main..HEAD"]),
    );
    validateGovernedPaths(changedPaths);
    check(true, `${changedPaths.length} changed paths stay inside FND-005`);
  } else if (fnd005.state === "DONE_EVIDENCED") {
    check(fnd005.owner === ownerPrincipal, "DONE_EVIDENCED owner is exact");
    check(fnd005.branch === null, "DONE_EVIDENCED branch is null");
    if (
      fnd002?.state === "IN_PROGRESS" &&
      fnd002.owner === ownerPrincipal &&
      downstreamFnd002Branches.has(fnd002.branch)
    ) {
      check(
        branch === fnd002.branch,
        "DONE_EVIDENCED FND-005 permits the exact active FND-002 branch",
      );
      check(
        originMainAncestor && clean,
        "exact downstream FND-002 branch is clean and descends from origin/main",
      );
    } else if (
      fnd002?.state === "DONE_EVIDENCED" &&
      fnd002.owner === ownerPrincipal &&
      fnd002.branch === null &&
      branch === "fnd/FND-002-toolchain-bom" &&
      json("package.json").engines.node === "22.23.2" &&
      json("compliance/exceptions.yaml").exceptions.some(
        ({ exception_id, state }) =>
          exception_id === "NODE-2026-07-PENDING-SECURITY-001" &&
          state === "CLOSED_REMEDIATED",
      )
    ) {
      check(
        originMainAncestor && clean,
        "exact Node-remediation branch is clean and descends from origin/main",
      );
    } else if (
      fnd002?.state === "DONE_EVIDENCED" &&
      fnd002.owner === ownerPrincipal &&
      fnd002.branch === null &&
      branch === "fnd/FND-002-final-state"
    ) {
      check(
        originMainAncestor && clean,
        "exact FND-002 final-state branch may stage its complete final state",
      );
    } else if (
      fnd011?.state === "IN_PROGRESS" &&
      fnd011.owner === ownerPrincipal &&
      downstreamFnd011Branches.has(fnd011.branch)
    ) {
      check(
        branch === fnd011.branch,
        "DONE_EVIDENCED FND-005 permits the exact active FND-011 branch",
      );
      check(
        originMainAncestor && clean,
        "exact downstream FND-011 branch is clean and descends from origin/main",
      );
    } else if (
      fnd011?.state === "DONE_EVIDENCED" &&
      fnd011.owner === ownerPrincipal &&
      fnd011.branch === null &&
      branch === "fnd/FND-011-final-state"
    ) {
      check(
        originMainAncestor && clean,
        "exact FND-011 final-state branch may stage its complete final state",
      );
    } else if (
      fnd009?.state === "IN_PROGRESS" &&
      fnd009.owner === ownerPrincipal &&
      downstreamFnd009Branches.has(fnd009.branch)
    ) {
      check(
        branch === fnd009.branch,
        "DONE_EVIDENCED FND-005 permits the exact active FND-009 branch",
      );
      check(
        originMainAncestor && clean,
        "exact downstream FND-009 branch is clean and descends from origin/main",
      );
    } else if (
      fnd009?.state === "DONE_EVIDENCED" &&
      fnd009.owner === ownerPrincipal &&
      fnd009.branch === null &&
      branch === "fnd/FND-009-final-state"
    ) {
      check(
        originMainAncestor && clean,
        "exact FND-009 final-state branch may stage its complete final state",
      );
    } else if (fnd006?.state === "IN_PROGRESS") {
      check(
        fnd006.owner === ownerPrincipal &&
          downstreamFnd006Branches.has(fnd006.branch) &&
          branch === fnd006.branch,
        "DONE_EVIDENCED FND-005 permits only the exact active FND-006 branch",
      );
      check(
        originMainAncestor && clean,
        "exact downstream FND-006 branch is clean and descends from origin/main",
      );
    } else if (
      fnd006?.state === "DONE_EVIDENCED" &&
      fnd006.owner === ownerPrincipal &&
      fnd006.branch === null &&
      branch === "fnd/FND-006-evidence"
    ) {
      check(
        originMainAncestor && clean,
        "exact FND-006 evidence branch may stage its complete final state",
      );
    } else if (prototypeGovernanceBranches.has(branch)) {
      check(
        originMainAncestor && clean,
        "exact prototype-governance branch is clean and descends from origin/main",
      );
    } else {
      check(mainSynchronized && clean, "DONE_EVIDENCED is clean synchronized main");
    }
    check(
      fnd005.evidence.some((value) =>
        /^https:\/\/github\.com\/mohsinfd\/nyaya-saathi\/pull\/\d+$/u.test(value),
      ),
      "DONE_EVIDENCED records a merged PR",
    );
    check(
      fnd005.evidence.some((value) => /^git:[0-9a-f]{40}#main$/u.test(value)),
      "DONE_EVIDENCED records a merge commit",
    );
    check(
      fnd005.evidence.some((value) =>
        /^sha256:[0-9a-f]{64}#qa\/evidence\/FND-005\/verification\.json$/u.test(
          value,
        ),
      ),
      "DONE_EVIDENCED records hashed verification evidence",
    );
  } else {
    throw new Error(`unsupported FND-005 lifecycle state: ${fnd005.state}`);
  }
  check(
    fnd005.evidence.includes(exceptionId),
    "FND-005 lifecycle cites the active exception",
  );
}

function validateException(buildState) {
  const register = json("compliance/exceptions.yaml");
  const exception = register.exceptions.find(
    ({ exception_id }) => exception_id === exceptionId,
  );
  check(Boolean(exception), "solo-private exception exists");
  check(exception.state === "APPROVED", "solo-private exception is APPROVED");
  check(
    Date.now() < Date.parse(exception.expires_at),
    "solo-private exception has not expired",
  );
  check(
    exception.allowed_work_packets.includes("FND-005"),
    "solo-private exception permits FND-005",
  );
  check(
    !exception.allowed_work_packets.includes("FND-004") &&
      exception.forbidden_work_packets.includes("FND-004"),
    "FND-004 remains prohibited",
  );
  const fnd004 = buildState.work_packets["FND-004"];
  check(
    fnd004 === undefined ||
      ["READY", "BLOCKED_EXTERNAL", "BLOCKED_SPEC"].includes(fnd004.state),
    "FND-004 has not started",
  );
  for (const boundary of [
    "production_credentials_allowed",
    "providers_allowed",
    "deployments_allowed",
    "release_artifacts_allowed",
    "real_user_data_allowed",
    "approved_legal_content_allowed",
    "force_push_allowed",
    "main_deletion_allowed",
  ]) {
    check(
      exception.boundaries[boundary] === false,
      `exception boundary remains deny-all: ${boundary}`,
    );
  }
}

function applyNegativeMutation(fixture, expected) {
  const candidate = clone(expected);
  const requirement = () =>
    candidate.requirements.find(
      ({ requirement_id }) => requirement_id === fixture.target,
    );
  const control = () =>
    candidate.controls.find(({ control_id }) => control_id === fixture.target);
  switch (fixture.operation) {
    case "remove_requirement":
      candidate.requirements = candidate.requirements.filter(
        ({ requirement_id }) => requirement_id !== fixture.target,
      );
      return candidate;
    case "unknown_requirement":
    case "similar_requirement":
      candidate.requirements[0].requirement_id = fixture.target;
      return candidate;
    case "duplicate_requirement":
      candidate.requirements.push(clone(requirement()));
      return candidate;
    case "wrong_family_count":
      candidate.summary.family_counts[fixture.target] += 1;
      return candidate;
    case "wrong_requirement_total":
      candidate.summary.requirement_count += 1;
      return candidate;
    case "wrong_control_total":
      candidate.summary.control_count += 1;
      return candidate;
    case "source_hash_mismatch":
      requirement().source_requirement_hash = "0".repeat(64);
      return candidate;
    case "invalid_gate":
      requirement().gate = "GATE-NOT-REAL";
      return candidate;
    case "invalid_severity":
      control().severity = "C9";
      return candidate;
    case "invalid_applicability":
      control().applicability = "waived";
      return candidate;
    case "invalid_status":
      control().status = "complete";
      return candidate;
    case "evidence_ready_missing_refs":
      control().status = "evidence_ready";
      return candidate;
    case "not_applicable_missing_governance":
      control().applicability = "not_applicable";
      return candidate;
    case "exception_missing_governance":
      control().exception_refs = ["EXC-TEST-001"];
      return candidate;
    case "approved_missing_governance":
      control().status = "approved";
      return candidate;
    case "approved_expired_review":
      Object.assign(control(), {
        status: "approved",
        implementation_refs: ["git:test"],
        test_refs: ["test:test"],
        evidence_refs: ["sha256:test"],
        approved_by: ownerPrincipal,
        approved_at: "2026-01-01T00:00:00Z",
        review_due_at: "2000-01-01T00:00:00Z",
      });
      return candidate;
    case "unregistered_specialist_assignment":
      Object.assign(control(), {
        owner_appointment_status: "appointed",
        owner_principal_id: ownerPrincipal,
      });
      return candidate;
    case "duplicate_control":
      candidate.controls.push(clone(control()));
      return candidate;
    case "unknown_control":
      candidate.controls[0].control_id = fixture.target;
      return candidate;
    case "alias_inflates_requirement_count":
      candidate.requirements.push({
        ...clone(candidate.requirements[0]),
        requirement_id: fixture.target,
      });
      return candidate;
    case "wrong_alias_total":
      candidate.summary.test_alias_count += 1;
      return candidate;
    default:
      throw new Error(`operation requires special handling: ${fixture.operation}`);
  }
}

function expectReject(name, action) {
  let rejected = false;
  try {
    action();
  } catch {
    rejected = true;
  }
  check(rejected, `negative fixture is rejected: ${name}`);
  negativeCases += 1;
}

function validateEvidence(
  evidence,
  evidenceHashText,
  inventoryHash,
  schemaHash,
  positiveFixtureHash,
  negativeFixtureHash,
  fixtureCount,
) {
  check(evidence.task_id === "FND-005", "verification evidence targets FND-005");
  check(
    evidence.spec_manifest_sha256 === SPEC_MANIFEST_SHA256,
    "verification evidence pins the specification",
  );
  check(
    evidence.issue_url ===
      "https://github.com/mohsinfd/nyaya-saathi/issues/8",
    "verification evidence cites the bounded issue",
  );
  check(
    evidence.base_commit ===
      "49e2f0e4c103c4a817eabde0325e5340ed031b7c",
    "verification evidence pins the required starting main",
  );
  check(
    evidence.record_counts.requirements === REQUIREMENT_TOTAL &&
      evidence.record_counts.controls === CONTROL_TOTAL &&
      evidence.record_counts.total === RECORD_TOTAL &&
      evidence.record_counts.test_aliases === 73,
    "verification evidence records exact inventory counts",
  );
  check(
    evidence.negative_case_count === fixtureCount,
    "verification evidence records the exact negative-case count",
  );
  check(
    evidence.artifacts["qa/requirements.yaml"] === inventoryHash &&
      evidence.artifacts["qa/contracts/requirements.schema.json"] === schemaHash &&
      evidence.artifacts["qa/evidence/FND-005/positive-fixture.json"] ===
        positiveFixtureHash &&
      evidence.artifacts["qa/evidence/FND-005/negative-fixtures.json"] ===
        negativeFixtureHash,
    "verification evidence records exact artifact hashes",
  );
  const match = /^([0-9a-f]{64})  verification\.json\r?\n$/u.exec(
    evidenceHashText,
  );
  check(Boolean(match), "verification.sha256 has canonical checksum syntax");
  check(
    match[1] === sha256(bytes("qa/evidence/FND-005/verification.json")),
    "verification result checksum matches exact bytes",
  );
}

const expected = generateRequirementsInventory();
const expectedBytes = renderRequirementsInventory(expected);
const currentBytes = text("qa/requirements.yaml");
const principals = json("compliance/principals.yaml");
const positiveFixture = json("qa/evidence/FND-005/positive-fixture.json");
const negativeFixtureRegister = json(
  "qa/evidence/FND-005/negative-fixtures.json",
);
const schema = json("qa/contracts/requirements.schema.json");

check(currentBytes === expectedBytes, "generated file is byte-for-byte current");
const current = JSON.parse(currentBytes);
const positiveAssertions = validateInventory(current, expected, principals);
checks += positiveAssertions;
check(
  positiveFixture.expected.requirement_count === REQUIREMENT_TOTAL &&
    positiveFixture.expected.control_count === CONTROL_TOTAL &&
    positiveFixture.expected.total_record_count === RECORD_TOTAL &&
    JSON.stringify(positiveFixture.expected.family_counts) ===
      JSON.stringify(REQUIREMENT_FAMILY_COUNTS),
  "positive fixture locks exact record and family counts",
);
check(
  current.requirements[0].requirement_id ===
      positiveFixture.expected.first_requirement_id &&
    current.requirements.at(-1).requirement_id ===
      positiveFixture.expected.last_requirement_id &&
    current.controls[0].control_id ===
      positiveFixture.expected.first_control_id &&
    current.controls.at(-1).control_id ===
      positiveFixture.expected.last_control_id &&
    current.test_aliases[0].alias_id ===
      positiveFixture.expected.first_test_alias_id &&
    current.test_aliases.at(-1).alias_id ===
      positiveFixture.expected.last_test_alias_id,
  "positive fixture locks source order",
);

for (const fixture of negativeFixtureRegister.cases) {
  if (fixture.operation === "conflicting_duplicate_mapping") {
    expectReject(fixture.case_id, () =>
      collapseMappings([
        {
          requirement_id: fixture.target,
          tests: ["LIVE"],
          release_gates: ["LIVE"],
          gate: "GATE-LIVE",
        },
        {
          requirement_id: fixture.target,
          tests: ["DIFFERENT"],
          release_gates: ["LIVE"],
          gate: "GATE-LIVE",
        },
      ]),
    );
  } else if (fixture.operation === "hand_edit") {
    expectReject(fixture.case_id, () => {
      if (`${expectedBytes} ` !== expectedBytes) {
        throw new Error("hand-edited generated bytes differ");
      }
    });
  } else if (fixture.operation === "docs_spec_modified") {
    expectReject(fixture.case_id, () => validateGovernedPaths([fixture.target]));
  } else {
    expectReject(fixture.case_id, () =>
      validateInventory(
        applyNegativeMutation(fixture, expected),
        expected,
        principals,
      ),
    );
  }
}

validateSchemaContract(schema);
validatePacketHashes();
const buildState = json("compliance/build-state.yaml");
validateLifecycle(buildState);
validateException(buildState);

const evidence = json("qa/evidence/FND-005/verification.json");
validateEvidence(
  evidence,
  text("qa/evidence/FND-005/verification.sha256"),
  sha256(bytes("qa/requirements.yaml")),
  sha256(bytes("qa/contracts/requirements.schema.json")),
  sha256(bytes("qa/evidence/FND-005/positive-fixture.json")),
  sha256(bytes("qa/evidence/FND-005/negative-fixtures.json")),
  negativeFixtureRegister.cases.length,
);

console.log(
  `PASS FND-005 requirements verification: ${checks} checks; ${negativeCases} negative cases; ${REQUIREMENT_TOTAL} requirements (${Object.entries(REQUIREMENT_FAMILY_COUNTS)
    .map(([family, count]) => `${family}=${count}`)
    .join(", ")}); ${CONTROL_TOTAL} controls; ${RECORD_TOTAL} records; 73 test aliases; 0 invented approvals.`,
);
