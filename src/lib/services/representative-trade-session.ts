import type { RepresentativeTradeSessionStatus } from "@/lib/domain";

export const representativeTradeSessionStatuses: RepresentativeTradeSessionStatus[] = [
  "DRAFT",
  "PARTIES_INVITED",
  "TERMS_LOCKED",
  "READY_TO_EXECUTE",
  "COMPLETED",
  "CANCELLED",
];

export const representativeTradeSessionSteps = [
  {
    id: "parties_confirmed",
    label: "Buyer, seller, SteamID64s, and contact channels confirmed",
    requiredForExecution: true,
  },
  {
    id: "asset_reverified",
    label: "Exact asset ID, inspect link, tradability, and ownership rechecked",
    requiredForExecution: true,
  },
  {
    id: "fee_acknowledged",
    label: "Representative service fee and payer responsibility acknowledged",
    requiredForExecution: true,
  },
  {
    id: "payment_route_locked",
    label: "Payment route, receipt proof, and settlement timing locked",
    requiredForExecution: true,
  },
  {
    id: "release_sequence_locked",
    label: "Skin release, cancellation, and no-show sequence agreed",
    requiredForExecution: true,
  },
  {
    id: "evidence_folder_ready",
    label: "Evidence capture plan ready before any execution step",
    requiredForExecution: true,
  },
  {
    id: "custody_scope_reconfirmed",
    label: "No representative custody unless ops and legal scope are explicitly approved",
    requiredForExecution: true,
  },
] as const;

export type RepresentativeTradeSessionStepId = (typeof representativeTradeSessionSteps)[number]["id"];

export type RepresentativeTradeSessionUpdateInput = {
  status: RepresentativeTradeSessionStatus;
  paymentRoute: string | null;
  releasePlan: string | null;
  adminNote: string | null;
  completedSteps: string[];
};

export function getRepresentativeTradeSessionStatusLabel(status: RepresentativeTradeSessionStatus) {
  return status.replaceAll("_", " ");
}

export function isRepresentativeTradeSessionStatus(value: string): value is RepresentativeTradeSessionStatus {
  return representativeTradeSessionStatuses.some((status) => status === value);
}

export function validateRepresentativeTradeSessionUpdate(input: RepresentativeTradeSessionUpdateInput) {
  if (!isRepresentativeTradeSessionStatus(input.status)) {
    throw new Error("Select a valid representative session status.");
  }

  const completedSteps = input.completedSteps.filter(isRepresentativeTradeSessionStepId);
  const paymentRoute = optionalText(input.paymentRoute);
  const releasePlan = optionalText(input.releasePlan);
  const adminNote = optionalText(input.adminNote);

  if (input.status === "READY_TO_EXECUTE" || input.status === "COMPLETED") {
    const missing = representativeTradeSessionSteps.filter(
      (step) => step.requiredForExecution && !completedSteps.includes(step.id),
    );
    if (missing.length > 0) {
      throw new Error("Complete every representative session checklist item before moving to execution.");
    }
    if (!paymentRoute || paymentRoute.length < 15) {
      throw new Error("Lock a clear payment route before moving to execution.");
    }
    if (!releasePlan || releasePlan.length < 20) {
      throw new Error("Lock a clear release plan before moving to execution.");
    }
  }

  if ((input.status === "COMPLETED" || input.status === "CANCELLED") && (!adminNote || adminNote.length < 20)) {
    throw new Error("Add a final representative note before completing or cancelling the session.");
  }

  return {
    status: input.status,
    paymentRoute,
    releasePlan,
    adminNote,
    completedSteps,
  };
}

export function getInitialRepresentativeTradeSessionSteps(completedChecklist: string[]) {
  const completed = new Set(completedChecklist);
  const mapped: RepresentativeTradeSessionStepId[] = [];

  if (completed.has("identity_verified")) mapped.push("parties_confirmed");
  if (completed.has("asset_verified")) mapped.push("asset_reverified");
  if (completed.has("payment_route_approved")) mapped.push("payment_route_locked");
  if (completed.has("release_plan_agreed")) mapped.push("release_sequence_locked");
  if (completed.has("custody_scope_signed_off")) mapped.push("custody_scope_reconfirmed");

  return Array.from(new Set(mapped));
}

function isRepresentativeTradeSessionStepId(value: string): value is RepresentativeTradeSessionStepId {
  return representativeTradeSessionSteps.some((step) => step.id === value);
}

function optionalText(value: string | null | undefined) {
  const text = value?.trim();
  return text ? text : null;
}
