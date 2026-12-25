import type { PaymentProofReviewStatus } from "@/lib/domain";

export const paymentProofReviewStatuses = [
  "PENDING_SELLER",
  "SELLER_CONFIRMED",
  "SELLER_REJECTED",
  "ADMIN_REVIEW",
] as const satisfies readonly PaymentProofReviewStatus[];

export function getPaymentProofReviewStatusLabel(status: PaymentProofReviewStatus) {
  if (status === "PENDING_SELLER") return "Pending seller";
  if (status === "SELLER_CONFIRMED") return "Seller confirmed";
  if (status === "SELLER_REJECTED") return "Seller rejected";
  return "Admin review";
}

export function getPaymentProofReviewBadgeTone(status: PaymentProofReviewStatus): "safe" | "warn" | "risk" | "info" {
  if (status === "PENDING_SELLER") return "warn";
  if (status === "SELLER_CONFIRMED") return "safe";
  if (status === "SELLER_REJECTED") return "risk";
  return "info";
}
