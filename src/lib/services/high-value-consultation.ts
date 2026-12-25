import { z } from "zod";
import type { ConsultationStatus, HighValueConsultationRequest } from "@/lib/domain";

export const highValueConsultationThresholdInr = 100000;

export const consultationStatuses: ConsultationStatus[] = [
  "REQUESTED",
  "SCREENING",
  "SCHEDULED",
  "REPRESENTATIVE_REVIEW",
  "ACCEPTED",
  "DECLINED",
  "CLOSED",
];

export const representativeEscrowSopChecklist = [
  {
    id: "identity_verified",
    label: "Both parties identified by SteamID64 and contact channel",
    requiredForAcceptance: true,
  },
  {
    id: "asset_verified",
    label: "Exact asset ID, inspect link, tradability, and ownership checked",
    requiredForAcceptance: true,
  },
  {
    id: "limits_reviewed",
    label: "Seller transaction limit, exposure, disputes, and rollback history reviewed",
    requiredForAcceptance: true,
  },
  {
    id: "payment_route_approved",
    label: "Payment route, fee, settlement timing, and receipt proof plan approved",
    requiredForAcceptance: true,
  },
  {
    id: "release_plan_agreed",
    label: "Skin/funds release sequence and cancellation rules agreed by both parties",
    requiredForAcceptance: true,
  },
  {
    id: "custody_scope_signed_off",
    label: "Representative custody scope approved by ops before holding funds or skins",
    requiredForAcceptance: true,
  },
] as const;

export const highValueConsultationRequestSchema = z.object({
  listingId: z.string().trim().optional(),
  sellerId: z.string().trim().optional(),
  requesterRole: z.enum(["BUYER", "SELLER", "BROKER"]),
  requesterName: z.string().trim().min(2, "Enter your name.").max(80),
  contact: z.string().trim().min(5, "Enter Telegram, WhatsApp, email, or phone.").max(120),
  steamProfileUrl: z.string().trim().url("Enter a valid Steam profile URL.").optional().or(z.literal("")),
  itemName: z.string().trim().min(3, "Enter the item name.").max(160),
  estimatedValueInr: z.number().int().min(50000, "High-value consultation starts at INR 50,000."),
  notes: z.string().trim().max(1200).optional(),
});

export type HighValueConsultationRequestInput = z.infer<typeof highValueConsultationRequestSchema>;

export type HighValueConsultationReviewInput = {
  status: ConsultationStatus;
  adminNote: string | null;
  representativeName: string | null;
  serviceFeeInr: number | null;
  representativeChecklist: string[];
};

export function validateHighValueConsultationRequest(input: HighValueConsultationRequestInput) {
  const parsed = highValueConsultationRequestSchema.parse(input);
  return {
    ...parsed,
    listingId: optionalText(parsed.listingId),
    sellerId: optionalText(parsed.sellerId),
    steamProfileUrl: optionalText(parsed.steamProfileUrl),
    notes: optionalText(parsed.notes),
  };
}

export function isHighValueListing(amountInr: number) {
  return amountInr >= 50000;
}

export function getConsultationStatusLabel(status: ConsultationStatus) {
  return status.replaceAll("_", " ");
}

export function buildConsultationAuditReason(request: HighValueConsultationRequest) {
  return `${request.serviceType} ${request.status} for ${request.itemName} at INR ${request.estimatedValueInr}.`;
}

export function validateHighValueConsultationReview(input: HighValueConsultationReviewInput) {
  const adminNote = optionalText(input.adminNote ?? undefined) ?? null;
  const representativeName = optionalText(input.representativeName ?? undefined) ?? null;
  const serviceFeeInr = input.serviceFeeInr === null ? null : Math.max(0, Math.trunc(input.serviceFeeInr));
  const representativeChecklist = input.representativeChecklist.filter(isRepresentativeChecklistId);

  if (!consultationStatuses.includes(input.status)) {
    throw new Error("Select a valid consultation status.");
  }

  if (input.status === "ACCEPTED") {
    const missing = representativeEscrowSopChecklist.filter(
      (item) => item.requiredForAcceptance && !representativeChecklist.includes(item.id),
    );
    if (missing.length > 0) {
      throw new Error("Complete every required representative checklist item before accepting the request.");
    }
    if (!adminNote || adminNote.length < 40) {
      throw new Error("Add a representative review note before accepting the request.");
    }
    if (!representativeName) {
      throw new Error("Assign a representative before accepting the request.");
    }
  }

  return {
    status: input.status,
    adminNote,
    representativeName,
    serviceFeeInr,
    representativeChecklist,
  };
}

export function isRepresentativeChecklistId(value: string): value is (typeof representativeEscrowSopChecklist)[number]["id"] {
  return representativeEscrowSopChecklist.some((item) => item.id === value);
}

function optionalText(value: string | undefined) {
  const text = value?.trim();
  return text ? text : undefined;
}
