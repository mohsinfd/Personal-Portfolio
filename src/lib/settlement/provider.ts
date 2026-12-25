export type SellerOnboardingInput = { sellerId: string; displayName: string };
export type SellerAccountResult = { externalSellerId: string; status: "PENDING" | "APPROVED" };
export type EscrowOrderInput = { dealId: string; amountInr: number; sellerId: string; buyerId: string };
export type EscrowOrderResult = { externalOrderId: string; status: EscrowOrderStatus };
export type EscrowOrderStatus = "CREATED" | "FUNDS_HELD" | "RELEASED" | "REFUNDED" | "FAILED";
export type PayoutResult = { externalPayoutId: string; status: "QUEUED" | "PAID" };
export type RefundResult = { externalRefundId: string; status: "QUEUED" | "REFUNDED" };

export interface SettlementProvider {
  createSellerAccount(input: SellerOnboardingInput): Promise<SellerAccountResult>;
  createEscrowOrder(input: EscrowOrderInput): Promise<EscrowOrderResult>;
  markDeliveryConfirmed(orderId: string): Promise<void>;
  holdPayoutUntil(orderId: string, releaseAt: Date): Promise<void>;
  releasePayout(orderId: string): Promise<PayoutResult>;
  refundBuyer(orderId: string, reason: string): Promise<RefundResult>;
  getOrderStatus(orderId: string): Promise<EscrowOrderStatus>;
  handleWebhook(payload: unknown): Promise<void>;
}

export function isPartnerEscrowEnabled() {
  return process.env.ENABLE_PARTNER_ESCROW === "true";
}
