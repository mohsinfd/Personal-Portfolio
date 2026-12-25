export type UserRole = "BUYER" | "SELLER" | "ADMIN";

export type TrustTier =
  | "T0_UNVERIFIED"
  | "T1_BASIC"
  | "T2_UPI_DECLARED"
  | "T3_TRUSTED_SELLER"
  | "T4_HIGH_VALUE_SELLER";

export type ListingStatus = "ACTIVE" | "RESERVED" | "FROZEN" | "CANCELLED" | "SOLD" | "STALE";
export type ListingOfferStatus =
  | "OPEN"
  | "AWAITING_BUYER"
  | "REJECTED"
  | "WITHDRAWN"
  | "EXPIRED"
  | "MANUAL_REVIEW"
  | "CLOSED_LISTING_RESERVED"
  | "CONVERTED";
export type OfferActorRole = "BUYER" | "SELLER" | "ADMIN" | "SYSTEM";
export type ListingOwnershipVerificationStatus =
  | "VERIFIED"
  | "STALE"
  | "ASSET_NOT_FOUND"
  | "ASSET_MISMATCH"
  | "NOT_TRADABLE"
  | "INVENTORY_PRIVATE"
  | "PROVIDER_ERROR";
export type ListingOwnershipVerificationTrigger =
  | "LISTING_CREATED"
  | "SELLER_REFRESH"
  | "ADMIN_REFRESH"
  | "OFFER_ACCEPT"
  | "DEAL_OPEN"
  | "PAYMENT_REVEAL"
  | "TRADE_HANDOFF"
  | "BUYER_RECEIPT"
  | "STALE_SWEEP";

export type DealStatus =
  | "CREATED"
  | "TERMS_CONFIRMED"
  | "RISK_ACCEPTED"
  | "PAYMENT_PROOF_UPLOADED"
  | "PAYMENT_PROOF_REJECTED"
  | "SELLER_CONFIRMED_PAYMENT"
  | "TRADE_SENT"
  | "RECEIVED_TRADE_PROTECTED"
  | "FINALIZED"
  | "DISPUTED"
  | "CANCELLED";

export type Verdict = "GOOD_DEAL" | "FAIR_DEAL" | "NEGOTIATE" | "HIGH_RISK" | "HARD_AVOID";
export type SkinCheckVerdict = Verdict | "INSUFFICIENT_DATA";
export type Confidence = "HIGH" | "MEDIUM" | "LOW" | "UNKNOWN";
export type LiquidityGrade = "A" | "B" | "C" | "D" | "SPECIALIST";
export type RadarState = "SAFE" | "CAUTION" | "RISK" | "UNKNOWN";
export type PaymentIdentityStatus =
  | "NOT_DECLARED"
  | "UPI_DECLARED"
  | "BUYER_CONFIRMED_MATCH"
  | "PARTNER_VERIFIED";
export type PaymentProofReviewStatus =
  | "PENDING_SELLER"
  | "SELLER_CONFIRMED"
  | "SELLER_REJECTED"
  | "ADMIN_REVIEW";
export type ConsultationStatus =
  | "REQUESTED"
  | "SCREENING"
  | "SCHEDULED"
  | "REPRESENTATIVE_REVIEW"
  | "ACCEPTED"
  | "DECLINED"
  | "CLOSED";
export type RepresentativeTradeSessionStatus =
  | "DRAFT"
  | "PARTIES_INVITED"
  | "TERMS_LOCKED"
  | "READY_TO_EXECUTE"
  | "COMPLETED"
  | "CANCELLED";
export type OperationalAlertSeverity = "INFO" | "ACTION" | "RISK";
export type OperationalAlertAudience = "ADMIN" | "BUYER" | "SELLER" | "REPRESENTATIVE";
export type OperationalAlertStatus = "OPEN" | "ACKNOWLEDGED" | "RESOLVED";
export type AlertDeliveryChannel = "IN_APP" | "EMAIL" | "WHATSAPP" | "TELEGRAM";
export type AlertDeliveryStatus = "PENDING" | "SENT" | "FAILED" | "SKIPPED";

export type User = {
  id: string;
  displayName: string;
  steamId64: string;
  steamProfileUrl: string;
  avatarUrl: string;
  role: UserRole;
};

export type SellerProfile = {
  id: string;
  userId: string;
  displayName: string;
  trustTier: TrustTier;
  trustScore: number;
  finalizedDeals: number;
  disputeCount: number;
  rollbackReports: number;
  phoneVerified: boolean;
  upiStatus: PaymentIdentityStatus;
  upiMasked: string;
  upiFull: string;
  badges: string[];
  isBanned: boolean;
  adminReviewed: boolean;
  transactionLimitTierOverride?: string | null;
  manualMaxSingleDirectP2PInr?: number | null;
  manualMaxActiveExposureInr?: number | null;
  transactionLimitNote?: string | null;
  transactionLimitReviewedAt?: Date | null;
};

export type TrustScoreSnapshotTrigger =
  | "SELLER_CONNECTED"
  | "OWNERSHIP_VERIFIED"
  | "DEAL_FINALIZED"
  | "DISPUTE_RESOLVED"
  | "SELLER_BANNED"
  | "PAYMENT_IDENTITY_DECLARED"
  | "LIMIT_REVIEW"
  | "BACKFILL";

export type TrustScoreSnapshot = {
  id: string;
  sellerId: string;
  score: number;
  modelVersion: string;
  trigger: TrustScoreSnapshotTrigger;
  reasons: import("@/lib/trust/scoring").SellerTrustReason[];
  inputFingerprint: string;
  createdAt: Date;
};

export type SkinItem = {
  id: string;
  assetId: string;
  classId?: string;
  instanceId?: string;
  marketHashName: string;
  wear: string;
  floatValue?: number;
  pattern?: string;
  stickers: string[];
  inspectLink: string;
  imageUrl: string;
  category: string;
  tradable?: boolean;
  marketable?: boolean;
};

export type Listing = {
  id: string;
  sellerId: string;
  item: SkinItem;
  askingPriceInr: number;
  fairLowInr: number;
  fairHighInr: number;
  steamReferenceInr: number;
  globalCashLowInr: number;
  globalCashHighInr: number;
  liquidityGrade: LiquidityGrade;
  confidence: Confidence;
  priceObservedAt?: Date;
  priceSourceCount?: number;
  priceObservationCount?: number;
  pricingRationale?: string[];
  status: ListingStatus;
  ownershipVerifiedAt: Date;
  ownershipVerificationStatus?: ListingOwnershipVerificationStatus;
  ownershipVerificationFailureReason?: string;
  ownershipVerificationSource?: string;
  reservedByDealId?: string;
  reservationExpiresAt?: Date;
  createdAt: Date;
};

export type ListingShortlistEntry = {
  id: string;
  userId: string;
  listingId: string;
  askingPriceInrSnapshot: number;
  listingStatusSnapshot: ListingStatus;
  ownershipVerificationStatusSnapshot: ListingOwnershipVerificationStatus;
  ownershipVerifiedAtSnapshot: Date;
  lastAlertFingerprint?: string;
  createdAt: Date;
  updatedAt: Date;
};

export type ListingOfferEvent = {
  id: string;
  offerId: string;
  actorUserId?: string;
  actorRole: OfferActorRole;
  type: string;
  fromStatus?: ListingOfferStatus;
  toStatus: ListingOfferStatus;
  amountInr?: number;
  note?: string;
  createdAt: Date;
};

export type ListingOffer = {
  id: string;
  listingId: string;
  buyerId: string;
  sellerId: string;
  status: ListingOfferStatus;
  currentAmountInr: number;
  expiresAt: Date;
  dealId?: string;
  acceptedAt?: Date;
  createdAt: Date;
  updatedAt: Date;
  events: ListingOfferEvent[];
};

export type ListingOwnershipVerification = {
  id: string;
  listingId: string;
  trigger: ListingOwnershipVerificationTrigger;
  status: ListingOwnershipVerificationStatus;
  source: string;
  expectedAssetId: string;
  observedAssetId?: string;
  failureReason?: string;
  checkedAt: Date;
  actorSteamId64?: string;
};

export type RadarItem = {
  label: "Seller" | "Item" | "Price" | "Payment" | "Steam Protection";
  state: RadarState;
  detail: string;
};

export type DealEvent = {
  id: string;
  dealId: string;
  type: string;
  fromStatus?: DealStatus;
  toStatus: DealStatus;
  note: string;
  createdAt: Date;
};

export type Evidence = {
  id: string;
  dealId: string;
  type: "PAYMENT_PROOF" | "TRADE_PROOF" | "DISPUTE_EVIDENCE";
  label: string;
  storageKey?: string;
  metadata: string;
  createdAt: Date;
};

export type PaymentProofReview = {
  id: string;
  dealId: string;
  evidenceId?: string;
  status: PaymentProofReviewStatus;
  submittedAt: Date;
  reviewedAt?: Date;
  reviewerUserId?: string;
  reviewNote?: string;
  createdAt: Date;
};

export type Dispute = {
  id: string;
  dealId: string;
  category: string;
  status: "OPEN" | "UNDER_REVIEW" | "RESOLVED";
  summary: string;
  createdAt: Date;
  resolvedAt?: Date;
};

export type Deal = {
  id: string;
  publicCode: string;
  listingId: string;
  buyerId: string;
  sellerId: string;
  agreedPriceInr: number;
  expectedAssetId: string;
  status: DealStatus;
  safetyScore: number;
  verdict: Verdict;
  riskAcceptedAt?: Date;
  termsConfirmedAt?: Date;
  paymentProofUploadedAt?: Date;
  sellerConfirmedPaymentAt?: Date;
  tradeSentAt?: Date;
  tradeAcceptedAt?: Date;
  finalizationAvailableAt?: Date;
  finalizedAt?: Date;
  disputedAt?: Date;
  reservationExpiresAt?: Date;
  reservationReleasedAt?: Date;
  cancelledAt?: Date;
  cancelledByUserId?: string;
  cancellationReason?: string;
  tradeOfferUrl?: string;
  tradeOfferId?: string;
  tradeSubmittedAssetId?: string;
  receivedAssetId?: string;
  rollbackReportedAt?: Date;
  rollbackReportedByUserId?: string;
  rollbackReason?: string;
  events: DealEvent[];
  evidence: Evidence[];
  dispute?: Dispute;
};

export type AuditLog = {
  id: string;
  actorUserId: string;
  action: string;
  entityType: string;
  entityId: string;
  reason: string;
  createdAt: Date;
};

export type OperationalAlert = {
  id: string;
  audience: OperationalAlertAudience;
  userId?: string;
  entityType: string;
  entityId: string;
  title: string;
  body: string;
  severity: OperationalAlertSeverity;
  status: OperationalAlertStatus;
  actionHref?: string;
  createdAt: Date;
  acknowledgedAt?: Date;
  resolvedAt?: Date;
  deliveries: AlertDelivery[];
};

export type AlertDelivery = {
  id: string;
  alertId: string;
  channel: AlertDeliveryChannel;
  destination: string;
  status: AlertDeliveryStatus;
  attemptCount: number;
  lastError?: string;
  nextAttemptAt?: Date;
  sentAt?: Date;
  createdAt: Date;
  updatedAt: Date;
};

export type HighValueConsultationRequest = {
  id: string;
  listingId?: string;
  sellerId?: string;
  requesterRole: "BUYER" | "SELLER" | "BROKER";
  requesterName: string;
  contact: string;
  steamProfileUrl?: string;
  itemName: string;
  estimatedValueInr: number;
  serviceType: "REPRESENTATIVE_ASSISTED_ESCROW_CONSULTATION";
  status: ConsultationStatus;
  notes?: string;
  adminNote?: string;
  representativeName?: string;
  serviceFeeInr?: number;
  representativeChecklist: string[];
  reviewedAt?: Date;
  createdAt: Date;
};

export type RepresentativeTradeSession = {
  id: string;
  consultationRequestId: string;
  listingId?: string;
  sellerId?: string;
  itemName: string;
  estimatedValueInr: number;
  representativeName: string;
  serviceFeeInr?: number;
  status: RepresentativeTradeSessionStatus;
  completedSteps: string[];
  paymentRoute?: string;
  releasePlan?: string;
  adminNote?: string;
  openedAt: Date;
  completedAt?: Date;
  createdAt: Date;
};
