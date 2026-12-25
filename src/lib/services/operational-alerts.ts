import type {
  OperationalAlert,
  OperationalAlertAudience,
  OperationalAlertSeverity,
  OperationalAlertStatus,
} from "@/lib/domain";

export const operationalAlertSeverities = ["INFO", "ACTION", "RISK"] as const satisfies readonly OperationalAlertSeverity[];
export const operationalAlertAudiences = ["ADMIN", "BUYER", "SELLER", "REPRESENTATIVE"] as const satisfies readonly OperationalAlertAudience[];
export const operationalAlertStatuses = ["OPEN", "ACKNOWLEDGED", "RESOLVED"] as const satisfies readonly OperationalAlertStatus[];

export type OperationalAlertInput = Pick<
  OperationalAlert,
  "audience" | "userId" | "entityType" | "entityId" | "title" | "body" | "severity" | "actionHref"
>;

export function validateOperationalAlertInput(input: OperationalAlertInput): OperationalAlertInput {
  const title = normalizeAlertText(input.title, 120, "Alert title");
  const body = normalizeAlertText(input.body, 360, "Alert body");
  const entityType = normalizeAlertText(input.entityType, 80, "Alert entity type");
  const entityId = normalizeAlertText(input.entityId, 120, "Alert entity ID");

  if (!isOperationalAlertAudience(input.audience)) {
    throw new Error("Select a valid alert audience.");
  }

  if (!isOperationalAlertSeverity(input.severity)) {
    throw new Error("Select a valid alert severity.");
  }

  return {
    audience: input.audience,
    userId: input.userId?.trim() || undefined,
    entityType,
    entityId,
    title,
    body,
    severity: input.severity,
    actionHref: normalizeOptionalHref(input.actionHref),
  };
}

export function isOperationalAlertAudience(value: string): value is OperationalAlertAudience {
  return operationalAlertAudiences.some((audience) => audience === value);
}

export function isOperationalAlertSeverity(value: string): value is OperationalAlertSeverity {
  return operationalAlertSeverities.some((severity) => severity === value);
}

export function isOperationalAlertStatus(value: string): value is OperationalAlertStatus {
  return operationalAlertStatuses.some((status) => status === value);
}

export function getOperationalAlertSeverityLabel(severity: OperationalAlertSeverity) {
  if (severity === "RISK") return "Risk";
  if (severity === "ACTION") return "Action";
  return "Info";
}

export function getOperationalAlertStatusLabel(status: OperationalAlertStatus) {
  if (status === "ACKNOWLEDGED") return "Acknowledged";
  if (status === "RESOLVED") return "Resolved";
  return "Open";
}

export function getOperationalAlertAudienceLabel(audience: OperationalAlertAudience) {
  if (audience === "REPRESENTATIVE") return "Representative";
  return audience[0] + audience.slice(1).toLowerCase();
}

export function buildOperationalAlertDedupeKey(input: Pick<OperationalAlert, "audience" | "entityType" | "entityId" | "title">) {
  return `${input.audience}:${input.entityType}:${input.entityId}:${input.title}`.toLowerCase();
}

function normalizeAlertText(value: string, maxLength: number, label: string) {
  const normalized = value.trim().replace(/\s+/g, " ");
  if (!normalized) {
    throw new Error(`${label} is required.`);
  }
  return normalized.slice(0, maxLength);
}

function normalizeOptionalHref(value: string | undefined) {
  const href = value?.trim();
  if (!href) return undefined;
  if (!href.startsWith("/")) {
    throw new Error("Alert action link must be an internal path.");
  }
  return href.slice(0, 240);
}
