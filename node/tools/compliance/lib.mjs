import { execFileSync, spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import {
  existsSync,
  readFileSync,
  readdirSync,
  statSync,
} from "node:fs";
import { join, relative } from "node:path";

export const BASELINE_ID = "ADR-BASELINE-001";
export const SPEC_MANIFEST_SHA256 =
  "c9606fb3d0b413d1ff9c256a56725244ba2471ab87e88b05e21d70e3fd466e53";
export const OWNER_PRINCIPAL =
  "019f9991-70b7-73d9-9473-1a5ae36dc4cd";
export const EXCEPTION_ID =
  "EXC-019f99a5-9682-7935-a996-270e4be79b7a";
export const PRIMARY_BRANCH = "fnd/FND-006-compliance-registers";
export const EVIDENCE_BRANCH = "fnd/FND-006-evidence";
export const CONTROL_COUNT = 165;
export const EXPECTED_SEVERITIES = Object.freeze({
  C0: 95,
  C1: 65,
  C2: 5,
  C3: 0,
});

const controlStatuses = new Set([
  "not_started",
  "implementing",
  "evidence_ready",
  "approved",
  "blocked",
]);
const applicabilityStates = new Set([
  "applicable",
  "not_applicable",
  "conditional",
]);
const allowedTransitions = new Map([
  [null, new Set(["not_started"])],
  ["not_started", new Set(["implementing", "blocked"])],
  ["implementing", new Set(["evidence_ready", "blocked"])],
  ["evidence_ready", new Set(["approved", "implementing", "blocked"])],
  ["approved", new Set(["evidence_ready", "blocked"])],
  ["blocked", new Set(["implementing", "not_started"])],
]);
const knownDataClasses = new Set(["D0", "D1", "D2", "D3", "D4"]);
const knownPermissions = new Set([
  "INTERNET",
  "CAMERA",
  "RECORD_AUDIO",
  "POST_NOTIFICATIONS",
  "FOREGROUND_SERVICE",
  "FOREGROUND_SERVICE_MICROPHONE",
  "ACCESS_COARSE_LOCATION",
  "ACCESS_FINE_LOCATION",
]);
const exactAllowedPaths = new Set([
  "qa/manifest.yaml",
  "tools/wave0/verify-wave0.mjs",
  "tools/github/verify-wave0-hosted.ps1",
  "tools/fnd/verify-fnd001.mjs",
  "tools/qa/verify-requirements.mjs",
]);

export function sha256(value) {
  return createHash("sha256").update(value).digest("hex");
}

export function canonicalize(value) {
  if (Array.isArray(value)) return value.map(canonicalize);
  if (value && typeof value === "object") {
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

function readJson(root, path) {
  return JSON.parse(readFileSync(join(root, path), "utf8"));
}

export function git(root, args, encoding = "utf8") {
  return execFileSync("git", ["-C", root, ...args], {
    encoding,
    stdio: ["ignore", "pipe", "pipe"],
  });
}

export function gitSucceeds(root, args) {
  return (
    spawnSync("git", ["-C", root, ...args], {
      encoding: "utf8",
      stdio: ["ignore", "pipe", "pipe"],
    }).status === 0
  );
}

function walk(root, directory) {
  const absolute = join(root, directory);
  if (!existsSync(absolute)) return [];
  return readdirSync(absolute).flatMap((name) => {
    const child = join(absolute, name);
    const path = relative(root, child).replaceAll("\\", "/");
    return statSync(child).isDirectory() ? walk(root, path) : [path];
  });
}

export function loadState(root) {
  return {
    root,
    requirements: readJson(root, "qa/requirements.yaml"),
    buildState: readJson(root, "compliance/build-state.yaml"),
    gates: readJson(root, "compliance/gates.yaml"),
    approvals: readJson(root, "compliance/human-approvals.yaml"),
    principals: readJson(root, "compliance/principals.yaml"),
    exceptions: readJson(root, "compliance/exceptions.yaml"),
    controls: readJson(root, "compliance/controls.yaml"),
    dataInventory: readJson(root, "compliance/data-inventory.yaml"),
    processorRegister: readJson(root, "compliance/processor-register.yaml"),
    retentionRegister: readJson(root, "compliance/retention-register.yaml"),
    permissionDecisions: readJson(root, "compliance/permissions.yaml"),
    permissionAllowlist: readJson(
      root,
      "compliance/permission-allowlist.yaml",
    ),
    networkHostAllowlist: readJson(
      root,
      "compliance/network-host-allowlist.yaml",
    ),
    storeCopyDenylist: readJson(
      root,
      "compliance/store-copy-denylist.yaml",
    ),
    smsTemplates: readJson(root, "compliance/sms-templates.yaml"),
    providerRegister: readJson(root, "compliance/providers.yaml"),
    legalContentStatus: readJson(
      root,
      "compliance/legal-content-status.yaml",
    ),
    legalSourceRegister: readJson(
      root,
      "compliance/legal-source-register.yaml",
    ),
    erasureInvariants: readJson(
      root,
      "compliance/erasure-state-invariants.yaml",
    ),
    backupPolicy: readJson(
      root,
      "compliance/backup-inventory-policy.yaml",
    ),
    registryTrustPins: readJson(
      root,
      "compliance/registry-trust-pins.yaml",
    ),
    launchSignoffs: readJson(root, "compliance/launch-signoffs.yaml"),
    telemetryEvents: readJson(root, "compliance/telemetry-events.yaml"),
    externalEffects: readJson(root, "compliance/external-effects.yaml"),
    index: readJson(root, "compliance/index.yaml"),
  };
}

function unique(values) {
  return new Set(values).size === values.length;
}

function hasPrincipalRole(state, principalId, roleId, clock) {
  const normalized = (value) => value.replaceAll("_", "-").toLowerCase();
  const principal = state.principals.principals.find(
    ({ principal_id }) => principal_id === principalId,
  );
  return Boolean(
    principal?.status === "active" &&
      principal.role_assignments.some(
        ({ role, effective_at, expires_at }) =>
          normalized(role) === normalized(roleId) &&
          Date.parse(effective_at) <= clock &&
          (expires_at === null || Date.parse(expires_at) > clock),
      ),
  );
}

function validateBaseRegister(register, id, audit) {
  audit(register.schema_version === 1, `${id} schema version is 1`);
  audit(register.register_id === id, `${id} register ID is exact`);
  audit(register.baseline_id === BASELINE_ID, `${id} baseline is exact`);
  audit(
    register.spec_manifest_sha256 === SPEC_MANIFEST_SHA256,
    `${id} manifest is exact`,
  );
  audit(register.release_eligible === false, `${id} remains non-release`);
  audit(
    typeof register.fail_closed_policy === "string" &&
      register.fail_closed_policy.length > 0,
    `${id} has a fail-closed policy`,
  );
}

function validateSchemas(state, audit) {
  const registerPaths = state.index.registers.map(({ path }) => path);
  const schemaPaths = state.index.schemas.map(({ path }) => path);
  audit(unique(registerPaths), "compliance index register paths are unique");
  audit(unique(schemaPaths), "compliance index schema paths are unique");
  audit(
    JSON.stringify(registerPaths) ===
      JSON.stringify([...registerPaths].sort()),
    "compliance index registers are sorted",
  );
  audit(
    JSON.stringify(schemaPaths) === JSON.stringify([...schemaPaths].sort()),
    "compliance index schemas are sorted",
  );
  for (const { path, schema } of state.index.registers) {
    audit(existsSync(join(state.root, path)), `indexed register exists: ${path}`);
    audit(existsSync(join(state.root, schema)), `indexed schema exists: ${schema}`);
    JSON.parse(readFileSync(join(state.root, path), "utf8"));
  }
  for (const { path, dialect } of state.index.schemas) {
    const schema = readJson(state.root, path);
    audit(
      schema.$schema === "https://json-schema.org/draft/2020-12/schema" &&
        dialect === schema.$schema,
      `schema uses JSON Schema 2020-12: ${path}`,
    );
    audit(
      schema.type === "object" && schema.additionalProperties === false,
      `schema is a closed object: ${path}`,
    );
  }
}

function validateStatusHistory(control, audit) {
  let previous = null;
  let previousTime = -Infinity;
  for (const transition of control.status_history) {
    audit(
      controlStatuses.has(transition.status),
      `${control.control_id} status history uses a valid state`,
    );
    audit(
      allowedTransitions.get(previous)?.has(transition.status) === true,
      `${control.control_id} status transition is valid`,
    );
    const time = Date.parse(transition.recorded_at);
    audit(
      Number.isFinite(time) && time > previousTime,
      `${control.control_id} status history is chronological`,
    );
    previous = transition.status;
    previousTime = time;
  }
  audit(previous === control.status, `${control.control_id} status matches history`);
}

function validateApproval(control, state, clock, audit) {
  if (control.status !== "approved") return;
  audit(
    control.approval_refs.length > 0,
    `${control.control_id} approved state has append-only approval references`,
  );
  for (const approvalId of control.approval_refs) {
    const approval = state.approvals.approvals.find(
      ({ approval_id }) => approval_id === approvalId,
    );
    audit(Boolean(approval), `${control.control_id} approval resolves`);
    audit(
      approval.decision === "approved",
      `${control.control_id} approval decision is approved`,
    );
    audit(
      approval.expires_at === null || Date.parse(approval.expires_at) > clock,
      `${control.control_id} approval is current`,
    );
    audit(
      approval.gate_id === `CONTROL-${control.control_id}`,
      `${control.control_id} approval scope is exact`,
    );
    audit(
      approval.approvers.some(({ principal_id, role, approved_at }) => {
        return (
          [control.owner_role, control.reviewer_role].includes(role) &&
          Date.parse(approved_at) <= clock &&
          hasPrincipalRole(state, principal_id, role, clock)
        );
      }),
      `${control.control_id} approval is by an appointed accountable role`,
    );
  }
  audit(
    control.review_due_at !== null &&
      Date.parse(control.review_due_at) > clock,
    `${control.control_id} approved review is current`,
  );
}

function validateControlExceptions(control, state, clock, audit) {
  for (const exceptionId of control.exception_refs) {
    audit(
      control.severity !== "C0",
      `${control.control_id} C0 control cannot be waived`,
    );
    const exception = state.exceptions.exceptions.find(
      ({ exception_id }) => exception_id === exceptionId,
    );
    audit(Boolean(exception), `${control.control_id} exception resolves`);
    audit(
      exception.state === "APPROVED",
      `${control.control_id} exception is approved`,
    );
    audit(
      typeof exception.expires_at === "string" &&
        Date.parse(exception.expires_at) > clock,
      `${control.control_id} exception is time bounded and current`,
    );
    for (const field of [
      "scope",
      "risk",
      "compensating_control",
      "owner_principal_id",
      "rollback",
      "control_ids",
    ]) {
      audit(
        Object.hasOwn(exception, field) &&
          exception[field] !== null &&
          exception[field] !== "",
        `${control.control_id} exception contains ${field}`,
      );
    }
    audit(
      exception.control_ids.includes(control.control_id),
      `${control.control_id} exception scope is exact`,
    );
  }
}

function validateControls(state, clock, audit) {
  const source = state.requirements.controls;
  const operational = state.controls.controls;
  audit(
    state.controls.source_catalogue.control_count === CONTROL_COUNT,
    "operational source catalogue records 165 controls",
  );
  audit(
    state.controls.source_catalogue.sha256 ===
      sha256(readFileSync(join(state.root, "qa/requirements.yaml"))),
    "operational source catalogue hash is exact",
  );
  audit(operational.length === CONTROL_COUNT, "operational control count is 165");
  const ids = operational.map(({ control_id }) => control_id);
  const sourceIds = source.map(({ control_id }) => control_id);
  audit(unique(ids), "operational control IDs are unique");
  audit(
    JSON.stringify(ids) === JSON.stringify(sourceIds),
    "operational and FND-005 control IDs have exact ordered equality",
  );
  const severityCounts = Object.fromEntries(
    ["C0", "C1", "C2", "C3"].map((severity) => [
      severity,
      operational.filter((control) => control.severity === severity).length,
    ]),
  );
  audit(
    JSON.stringify(severityCounts) === JSON.stringify(EXPECTED_SEVERITIES),
    "operational severity counts are C0=95, C1=65, C2=5, C3=0",
  );
  const sourceById = new Map(source.map((control) => [control.control_id, control]));
  for (const control of operational) {
    const immutable = sourceById.get(control.control_id);
    audit(Boolean(immutable), `${control.control_id} resolves in FND-005`);
    audit(
      control.domain === immutable.domain,
      `${control.control_id} domain matches FND-005`,
    );
    audit(
      control.severity === immutable.severity,
      `${control.control_id} severity matches FND-005`,
    );
    audit(
      control.spec_source.requirement_sha256 ===
        immutable.source_requirement_hash,
      `${control.control_id} source hash matches FND-005`,
    );
    audit(
      control.requirement === immutable.requirement,
      `${control.control_id} requirement text matches FND-005`,
    );
    audit(
      applicabilityStates.has(control.applicability),
      `${control.control_id} applicability is valid`,
    );
    audit(
      controlStatuses.has(control.status),
      `${control.control_id} status is valid`,
    );
    validateStatusHistory(control, audit);
    for (const [roleField, statusField, principalField] of [
      ["owner_role", "owner_appointment_status", "owner_principal_id"],
      ["reviewer_role", "reviewer_appointment_status", "reviewer_principal_id"],
      [
        "implementer_role",
        "implementer_appointment_status",
        "implementer_principal_id",
      ],
    ]) {
      if (control[principalField] === null) {
        audit(
          control[statusField] === "vacant",
          `${control.control_id} null ${principalField} remains vacant`,
        );
      } else {
        audit(
          control[statusField] === "appointed" &&
            typeof control[roleField] === "string" &&
            hasPrincipalRole(
              state,
              control[principalField],
              control[roleField],
              clock,
            ),
          `${control.control_id} appointment resolves to a current role`,
        );
      }
    }
    if (control.applicability === "not_applicable") {
      audit(
        Boolean(control.applicability_reason) &&
          Boolean(control.applicability_approved_by) &&
          Date.parse(control.applicability_expires_at) > clock &&
          (hasPrincipalRole(
            state,
            control.applicability_approved_by,
            "counsel",
            clock,
          ) ||
            hasPrincipalRole(
              state,
              control.applicability_approved_by,
              "policy-owner",
              clock,
            )),
        `${control.control_id} not_applicable has counsel/policy reasoning and expiry`,
      );
    }
    if (["evidence_ready", "approved"].includes(control.status)) {
      audit(
        control.implementation_refs.length > 0 &&
          control.test_refs.length > 0 &&
          control.evidence_refs.length > 0,
        `${control.control_id} evidence-ready state has all references`,
      );
    }
    validateApproval(control, state, clock, audit);
    validateControlExceptions(control, state, clock, audit);
    for (const list of [
      control.implementation_refs,
      control.test_refs,
      control.evidence_refs,
      control.approval_refs,
      control.exception_refs,
      control.linked_requirement_ids,
      control.affected_feature_ids,
      control.affected_release_ids,
    ]) {
      audit(unique(list), `${control.control_id} reference list is unique`);
    }
  }
  for (const appointment of state.controls.role_appointments) {
    audit(
      appointment.appointment_status === "vacant" &&
        appointment.principal_id === null,
      `specialist appointment remains vacant: ${appointment.role_id}`,
    );
  }
  return severityCounts;
}

function validateGovernanceException(state, clock, audit) {
  const exception = state.exceptions.exceptions.find(
    ({ exception_id }) => exception_id === EXCEPTION_ID,
  );
  audit(Boolean(exception), "solo-private exception exists");
  audit(exception.state === "APPROVED", "solo-private exception is approved");
  audit(
    typeof exception.expires_at === "string" &&
      Date.parse(exception.expires_at) > clock,
    "solo-private exception is current",
  );
  audit(
    exception.allowed_work_packets.includes("FND-006"),
    "solo-private exception permits FND-006",
  );
  audit(
    !exception.allowed_work_packets.includes("FND-004") &&
      exception.forbidden_work_packets.includes("FND-004"),
    "solo-private exception forbids FND-004",
  );
}

function validateRelationships(state, audit) {
  const dataIds = new Set(
    state.dataInventory.entries.map(({ entry_id }) => entry_id),
  );
  const retentionIds = new Set(
    state.retentionRegister.entries.map(({ retention_id }) => retention_id),
  );
  const providerIds = new Set(
    state.providerRegister.entries.map(({ provider_id }) => provider_id),
  );
  const processorIds = new Set(
    state.processorRegister.entries.map(({ processor_id }) => processor_id),
  );
  const permissionDecisionIds = new Set(
    state.permissionDecisions.entries.map(({ decision_id }) => decision_id),
  );
  const sourceIds = new Set(
    state.legalSourceRegister.entries.map(({ source_id }) => source_id),
  );
  for (const [label, values] of [
    ["data inventory", [...dataIds]],
    ["retention", [...retentionIds]],
    ["provider", [...providerIds]],
    ["processor", [...processorIds]],
    ["permission decision", [...permissionDecisionIds]],
    ["legal source", [...sourceIds]],
  ]) {
    audit(unique(values), `${label} IDs are unique`);
  }
  for (const entry of state.dataInventory.entries) {
    audit(
      knownDataClasses.has(entry.data_class),
      `${entry.entry_id} data class is known`,
    );
    if (entry.retention_id !== null) {
      audit(
        retentionIds.has(entry.retention_id),
        `${entry.entry_id} retention reference resolves`,
      );
    }
    for (const processorId of entry.processor_ids) {
      audit(
        processorIds.has(processorId),
        `${entry.entry_id} processor reference resolves`,
      );
    }
  }
  for (const retention of state.retentionRegister.entries) {
    for (const dataId of retention.data_entry_ids ?? []) {
      audit(dataIds.has(dataId), `${retention.retention_id} data reference resolves`);
      audit(
        state.dataInventory.entries.find(({ entry_id }) => entry_id === dataId)
          .retention_id === retention.retention_id,
        `${retention.retention_id} agrees with data inventory`,
      );
    }
  }
  for (const processor of state.processorRegister.entries) {
    audit(
      providerIds.has(processor.provider_id),
      `${processor.processor_id} provider resolves`,
    );
    for (const dataId of processor.data_entry_ids ?? []) {
      audit(dataIds.has(dataId), `${processor.processor_id} data entry resolves`);
    }
  }
  for (const provider of state.providerRegister.entries) {
    if (provider.lifecycle_state === "enabled") {
      audit(
        state.processorRegister.entries.some(
          ({ provider_id }) => provider_id === provider.provider_id,
        ),
        `${provider.provider_id} enabled provider has a processor relationship`,
      );
    }
  }
  for (const permission of state.permissionAllowlist.entries) {
    audit(
      knownPermissions.has(permission.permission_id),
      `${permission.permission_id} permission ID is known`,
    );
    const decision = state.permissionDecisions.entries.find(
      ({ decision_id }) => decision_id === permission.decision_id,
    );
    audit(Boolean(decision), `${permission.permission_id} decision resolves`);
    audit(
      decision.decision === "approved" &&
        decision.permission_id === permission.permission_id,
      `${permission.permission_id} projection comes from an approved decision`,
    );
  }
  for (const host of state.networkHostAllowlist.entries) {
    audit(
      /^[a-z0-9](?:[a-z0-9.-]*[a-z0-9])?$/u.test(host.hostname),
      `${host.hostname} hostname is canonical`,
    );
    audit(providerIds.has(host.provider_id), `${host.hostname} provider resolves`);
  }
  for (const template of state.smsTemplates.entries) {
    audit(
      /^SMS-[A-Z0-9-]+$/u.test(template.template_id),
      `${template.template_id} template ID is known`,
    );
    audit(
      providerIds.has(template.provider_id),
      `${template.template_id} provider resolves`,
    );
  }
  for (const content of state.legalContentStatus.entries) {
    for (const sourceId of content.source_ids ?? []) {
      audit(sourceIds.has(sourceId), `${content.content_id} source resolves`);
    }
  }
}

function gateApproved(state, gateId) {
  return state.buildState.gates[gateId]?.state === "APPROVED";
}

function validateProjectionGates(state, audit) {
  const projections = [
    [
      state.permissionAllowlist,
      ["GATE-ARCH-001", "GATE-PLAY-001"],
      "permission allowlist",
    ],
    [
      state.networkHostAllowlist,
      ["GATE-CLOUD-001"],
      "network host allowlist",
    ],
    [state.smsTemplates, ["GATE-TELECOM-001"], "SMS templates"],
    [
      state.registryTrustPins,
      ["GATE-ERASURE-001"],
      "registry trust pins",
    ],
  ];
  for (const [register, gates, label] of projections) {
    if (register.entries.length > 0 || register.production_activation === true) {
      for (const gateId of gates) {
        audit(gateApproved(state, gateId), `${label} requires ${gateId}`);
      }
    }
  }
  if (
    state.providerRegister.entries.some(
      ({ lifecycle_state }) => lifecycle_state === "enabled",
    )
  ) {
    audit(
      gateApproved(state, "GATE-PROVIDER-SANDBOX-001"),
      "enabled provider requires provider gate",
    );
  }
}

function validateSeedBoundaries(state, audit) {
  for (const [entries, label] of [
    [state.processorRegister.entries, "approved processors"],
    [state.permissionAllowlist.entries, "approved permissions"],
    [state.networkHostAllowlist.entries, "approved network hosts"],
    [state.smsTemplates.entries, "approved SMS templates"],
    [state.legalSourceRegister.entries, "approved legal sources"],
    [state.registryTrustPins.entries, "approved trust pins"],
    [state.launchSignoffs.entries, "launch signoffs"],
  ]) {
    audit(entries.length === 0, `${label} remain zero`);
  }
  audit(
    state.erasureInvariants.production_activation === false,
    "production erasure activation is false",
  );
  audit(
    state.backupPolicy.production_activation === false,
    "production backup activation is false",
  );
  audit(
    state.launchSignoffs.production_releases_permitted === false,
    "production releases remain denied",
  );
}

export function validateChangedPaths(paths) {
  for (const rawPath of paths) {
    const path = rawPath.replaceAll("\\", "/");
    if (path.startsWith("docs/spec/")) {
      throw new Error(`docs/spec modification is prohibited: ${path}`);
    }
    if (
      path.startsWith("apps/") ||
      path.startsWith("services/") ||
      path.startsWith("packages/") ||
      path.startsWith("infra/") ||
      path.startsWith("legal/") ||
      path.startsWith(".github/workflows/")
    ) {
      throw new Error(`FND-006 prohibited path: ${path}`);
    }
    if (
      /(^|\/)(package\.json|pnpm-lock\.yaml|gradle)(\/|$)/u.test(path) ||
      /\.(kt|tsx|ts)$/iu.test(path)
    ) {
      throw new Error(`FND-006 prohibited source/dependency path: ${path}`);
    }
    const allowed =
      path.startsWith("compliance/") ||
      path.startsWith("qa/evidence/FND-006/") ||
      path.startsWith("tools/compliance/") ||
      exactAllowedPaths.has(path);
    if (!allowed) throw new Error(`path is outside FND-006: ${path}`);
  }
}

function validateLifecycle(state, audit) {
  const fnd002 = state.buildState.work_packets["FND-002"];
  const fnd005 = state.buildState.work_packets["FND-005"];
  const fnd006 = state.buildState.work_packets["FND-006"];
  audit(fnd005?.state === "DONE_EVIDENCED", "FND-005 dependency is evidenced");
  audit(Boolean(fnd006), "FND-006 lifecycle exists");
  audit(
    fnd006.dependencies.includes("FND-005") &&
      fnd006.dependencies.includes("GATE-BASELINE-001"),
    "FND-006 dependencies are exact",
  );
  const branch = git(state.root, ["branch", "--show-current"]).trim();
  const clean = git(state.root, ["status", "--porcelain"]).trim() === "";
  const mainSynchronized =
    branch === "main" &&
    git(state.root, ["rev-parse", "HEAD"]).trim() ===
      git(state.root, ["rev-parse", "origin/main"]).trim();
  const originMainAncestor = gitSucceeds(state.root, [
    "merge-base",
    "--is-ancestor",
    "origin/main",
    "HEAD",
  ]);
  if (fnd006.state === "READY") {
    audit(fnd006.owner === null && fnd006.branch === null, "READY is unassigned");
    audit(mainSynchronized && clean, "READY is clean synchronized main");
  } else if (fnd006.state === "IN_PROGRESS") {
    audit(fnd006.owner === OWNER_PRINCIPAL, "IN_PROGRESS owner is exact");
    audit(
      [PRIMARY_BRANCH, EVIDENCE_BRANCH].includes(fnd006.branch),
      "IN_PROGRESS branch is one exact FND-006 branch",
    );
    audit(branch === fnd006.branch, "current branch matches build state");
    audit(originMainAncestor, "origin/main is an ancestor of FND-006");
    const changed = git(state.root, [
      "diff",
      "--name-only",
      "origin/main..HEAD",
    ])
      .trim()
      .split(/\r?\n/u)
      .filter(Boolean);
    validateChangedPaths(changed);
    audit(true, `${changed.length} committed paths stay inside FND-006`);
  } else if (fnd006.state === "DONE_EVIDENCED") {
    const stagedFinalization =
      branch === EVIDENCE_BRANCH && originMainAncestor && clean;
    const downstreamFnd002 =
      fnd002?.owner === OWNER_PRINCIPAL &&
      ((fnd002.state === "IN_PROGRESS" &&
        [
          "fnd/FND-002-toolchain-bom",
          "fnd/FND-002-evidence",
          "fnd/FND-002-final-state",
        ].includes(fnd002.branch) &&
        branch === fnd002.branch) ||
        (fnd002.state === "DONE_EVIDENCED" &&
          fnd002.branch === null &&
          (branch === "fnd/FND-002-final-state" ||
            (branch === "fnd/FND-002-toolchain-bom" &&
              readJson(state.root, "package.json").engines.node === "22.23.2" &&
              state.exceptions.exceptions.some(
                ({ exception_id, state: exceptionState }) =>
                  exception_id === "NODE-2026-07-PENDING-SECURITY-001" &&
                  exceptionState === "CLOSED_REMEDIATED",
              ))))) &&
      originMainAncestor &&
      clean;
    audit(fnd006.owner === OWNER_PRINCIPAL, "DONE owner is exact");
    audit(fnd006.branch === null, "DONE branch is null");
    audit(
      (mainSynchronized && clean) || stagedFinalization || downstreamFnd002,
      "DONE is clean synchronized main, the exact staged evidence finalization, or exact downstream FND-002",
    );
    if (stagedFinalization) {
      const changed = git(state.root, [
        "diff",
        "--name-only",
        "origin/main..HEAD",
      ])
        .trim()
        .split(/\r?\n/u)
        .filter(Boolean);
      validateChangedPaths(changed);
      audit(true, `${changed.length} staged finalization paths stay inside FND-006`);
    }
    audit(
      fnd006.evidence.some((value) =>
        /^https:\/\/github\.com\/mohsinfd\/nyaya-saathi\/pull\/[0-9]+$/u.test(
          value,
        ),
      ),
      "DONE records a merged PR",
    );
    audit(
      fnd006.evidence.some((value) => /^git:[0-9a-f]{40}#main$/u.test(value)),
      "DONE records a merge commit",
    );
    audit(
      fnd006.evidence.includes(
        `sha256:${sha256(
          readFileSync(
            join(state.root, "qa/evidence/FND-006/verification.json"),
          ),
        )}#qa/evidence/FND-006/verification.json`,
      ),
      "DONE records the exact current FND-006 verification hash",
    );
  } else {
    audit(false, `unsupported FND-006 state: ${fnd006.state}`);
  }
  audit(
    fnd006.evidence.includes(EXCEPTION_ID),
    "FND-006 cites the active repository exception",
  );
}

export function validateFoundation(
  state,
  { clock = Date.parse("2026-07-25T16:40:54Z"), lifecycle = true } = {},
) {
  let checks = 0;
  const audit = (condition, message) => {
    checks += 1;
    if (!condition) throw new Error(`foundation check ${checks} failed: ${message}`);
  };
  audit(
    state.requirements.spec_manifest_sha256 === SPEC_MANIFEST_SHA256,
    "FND-005 catalogue pins the specification",
  );
  validateSchemas(state, audit);
  for (const [register, id] of [
    [state.controls, "operational-controls"],
    [state.dataInventory, "data-inventory"],
    [state.processorRegister, "processor-register"],
    [state.retentionRegister, "retention-register"],
    [state.permissionDecisions, "permissions"],
    [state.permissionAllowlist, "permission-allowlist"],
    [state.networkHostAllowlist, "network-host-allowlist"],
    [state.storeCopyDenylist, "store-copy-denylist"],
    [state.smsTemplates, "sms-templates"],
    [state.providerRegister, "providers"],
    [state.legalContentStatus, "legal-content-status"],
    [state.legalSourceRegister, "legal-source-register"],
    [state.erasureInvariants, "erasure-state-invariants"],
    [state.backupPolicy, "backup-inventory-policy"],
    [state.registryTrustPins, "registry-trust-pins"],
    [state.launchSignoffs, "launch-signoffs"],
    [state.telemetryEvents, "telemetry-events"],
    [state.externalEffects, "external-effects"],
  ]) {
    validateBaseRegister(register, id, audit);
  }
  const severityCounts = validateControls(state, clock, audit);
  validateGovernanceException(state, clock, audit);
  validateRelationships(state, audit);
  validateProjectionGates(state, audit);
  validateSeedBoundaries(state, audit);
  audit(
    state.dataInventory.entries.some(
      ({ entry_id, data_class, production_approved }) =>
        entry_id === "DATA-WAVE0-GOVERNANCE-001" &&
        data_class === "D2" &&
        production_approved === false,
    ),
    "Wave 0 governance identity inventory is preserved without production approval",
  );
  audit(
    walk(state.root, ".github/workflows").length === 0,
    "GitHub Actions remain absent",
  );
  audit(
    (() => {
      const allowedReleaseContracts = new Set([
        "release/README.md",
        "release/release-manifest.schema.json",
        "release/release-policy.json",
      ]);
      const releasePaths = walk(state.root, "release");
      return (
        releasePaths.length === allowedReleaseContracts.size &&
        releasePaths.every((path) => allowedReleaseContracts.has(path))
      );
    })(),
    "release directory contains only the deny-live contract and no artifact",
  );
  if (lifecycle) validateLifecycle(state, audit);
  return { checks, severityCounts };
}

function releaseReasons(state, mode, clock) {
  const reasons = [];
  const requiredGates =
    mode === "pilot"
      ? ["GATE-PILOT-001"]
      : ["GATE-PILOT-001", "GATE-PRODUCTION-001"];
  for (const gateId of requiredGates) {
    if (!gateApproved(state, gateId)) {
      reasons.push({
        code: "GATE_NOT_APPROVED",
        subject: gateId,
        detail: `${gateId} is ${state.buildState.gates[gateId]?.state ?? "MISSING"}.`,
      });
    }
  }
  const unapproved = state.controls.controls.filter(
    (control) =>
      control.applicability === "applicable" &&
      ["C0", "C1"].includes(control.severity) &&
      (control.status !== "approved" ||
        control.review_due_at === null ||
        Date.parse(control.review_due_at) <= clock),
  );
  if (unapproved.length > 0) {
    reasons.push({
      code: "APPLICABLE_C0_C1_NOT_APPROVED_CURRENT",
      subject: `${unapproved.length}_controls`,
      detail: `${unapproved.length} applicable C0/C1 controls are not approved and current.`,
      control_ids: unapproved.map(({ control_id }) => control_id),
    });
  }
  const enabledC2 = state.controls.controls.filter(
    (control) =>
      control.severity === "C2" &&
      control.affected_feature_ids.length > 0 &&
      control.status !== "approved",
  );
  if (enabledC2.length > 0) {
    reasons.push({
      code: "ENABLED_C2_FEATURE_NOT_APPROVED",
      subject: `${enabledC2.length}_controls`,
      detail: "One or more C2-controlled features are enabled without approval.",
    });
  }
  if (state.launchSignoffs.entries.length === 0) {
    reasons.push({
      code: "LAUNCH_SIGNOFFS_MISSING",
      subject: "launch-signoffs",
      detail: "No human launch signoff exists.",
    });
  }
  for (const [entries, code, subject] of [
    [state.processorRegister.entries, "PROCESSOR_APPROVALS_MISSING", "processors"],
    [state.legalSourceRegister.entries, "LEGAL_SOURCES_MISSING", "legal-sources"],
    [state.registryTrustPins.entries, "TRUST_PINS_MISSING", "trust-pins"],
  ]) {
    if (entries.length === 0) {
      reasons.push({
        code,
        subject,
        detail: `No approved production ${subject} exist.`,
      });
    }
  }
  if (
    !state.backupPolicy.production_activation ||
    !state.erasureInvariants.production_activation
  ) {
    reasons.push({
      code: "BACKUP_ERASURE_INACTIVE",
      subject: "backup-and-erasure",
      detail: "Production backup and erasure policy activation remains false.",
    });
  }
  if (!state.launchSignoffs.production_releases_permitted) {
    reasons.push({
      code: "PRODUCTION_RELEASES_DENIED",
      subject: "launch-signoffs",
      detail: "The launch-signoff register denies production releases.",
    });
  }
  return reasons;
}

export function evaluateMode(state, mode, options = {}) {
  if (!["foundation", "pilot", "production"].includes(mode)) {
    throw new Error(`unknown compliance mode: ${mode}`);
  }
  const clock =
    options.clock ?? Date.parse("2026-07-25T16:40:54Z");
  const foundation = validateFoundation(state, {
    clock,
    lifecycle: options.lifecycle ?? true,
  });
  const denialReasons =
    mode === "foundation" ? [] : releaseReasons(state, mode, clock);
  return {
    mode,
    validation_passed: true,
    release_permitted: mode !== "foundation" && denialReasons.length === 0,
    expected_denial: mode !== "foundation",
    denial_reasons: denialReasons,
    checks: foundation.checks,
    severity_counts: foundation.severityCounts,
  };
}

export function buildSnapshotPayload(state, {
  releaseId,
  sourceRevision,
  clock,
  mode,
}) {
  const evaluation = evaluateMode(state, mode, {
    clock: Date.parse(clock),
    lifecycle: false,
  });
  const synthetic = /^SYNTHETIC-[A-Z0-9-]+$/u.test(releaseId);
  if (!synthetic && (mode !== "production" || !evaluation.release_permitted)) {
    throw new Error(
      "a real release snapshot requires a passing production validation mode",
    );
  }
  return {
    schema_version: 1,
    snapshot_kind: synthetic ? "synthetic_fixture" : "release",
    release_id: releaseId,
    source_revision: sourceRevision,
    clock,
    mode,
    baseline_id: BASELINE_ID,
    spec_manifest_sha256: SPEC_MANIFEST_SHA256,
    release_permitted: evaluation.release_permitted,
    register_hashes: state.index.registers.map(({ path }) => ({
      path,
      sha256: sha256(readFileSync(join(state.root, path))),
    })),
    control_states: state.controls.controls.map((control) => ({
      control_id: control.control_id,
      severity: control.severity,
      applicability: control.applicability,
      status: control.status,
      source_requirement_sha256: control.spec_source.requirement_sha256,
      implementation_refs: control.implementation_refs,
      test_refs: control.test_refs,
      evidence_refs: control.evidence_refs,
      approval_refs: control.approval_refs,
      exception_refs: control.exception_refs,
      review_due_at: control.review_due_at,
    })),
    exceptions: state.exceptions.exceptions.map((exception) => ({
      exception_id: exception.exception_id,
      state: exception.state,
      expires_at: exception.expires_at,
      evidence_sha256: exception.evidence_sha256,
    })),
    launch_signoffs: state.launchSignoffs.entries,
    denial_reasons: evaluation.denial_reasons,
  };
}

export function validateSnapshotBytes(bytes, expectedPayload, expectedDigest) {
  const expectedBytes = canonicalJson(expectedPayload);
  if (bytes !== expectedBytes) {
    throw new Error("snapshot bytes are mutated or non-canonical");
  }
  if (sha256(bytes) !== expectedDigest) {
    throw new Error("snapshot content digest does not match");
  }
}

export function cloneState(state) {
  const clone = structuredClone(
    Object.fromEntries(
      Object.entries(state).filter(([key]) => key !== "root"),
    ),
  );
  clone.root = state.root;
  return clone;
}
