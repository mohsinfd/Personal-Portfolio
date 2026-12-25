import type { SteamSession } from "@/lib/auth/session";
import type {
  ConsultationStatus,
  Deal,
  Dispute,
  HighValueConsultationRequest,
  Listing,
  ListingOffer,
  ListingOwnershipVerification,
  ListingOwnershipVerificationStatus,
  ListingOwnershipVerificationTrigger,
  OperationalAlert,
  PaymentProofReview,
  RadarItem,
  RepresentativeTradeSession,
  SellerProfile,
  SkinItem,
  SkinCheckVerdict,
  User,
  TrustScoreSnapshot,
} from "@/lib/domain";
import type { PaymentProofSubmission } from "@/lib/payments/payment-proof";
import type { DisputeResolutionInput, DisputeReviewInput } from "@/lib/services/dispute-resolution";
import type { HighValueConsultationRequestInput } from "@/lib/services/high-value-consultation";
import type { OperationalAlertInput } from "@/lib/services/operational-alerts";
import type { RepresentativeTradeSessionUpdateInput } from "@/lib/services/representative-trade-session";
import type { TransactionLimitTierCode } from "@/lib/trust/transaction-limits";
import type { PriceCoverageRequest } from "@/lib/pricing/price-coverage";
import type { MarketplaceListing, MarketplaceQuery, MarketplaceResult, MarketplaceSellerSummary } from "@/lib/services/marketplace";
import type { OfferAction } from "@/lib/offers/state-machine";
import type { OfferTermsInput } from "@/lib/offers/validation";
import type { TradeHandoffInput, TradeReceiptInput } from "@/lib/deals/trade-handoff";
import type { DealExecutionIssue } from "@/lib/services/deal-execution-reconciliation";

export type SkinCheckInput = {
  marketHashName: string;
  wear: string;
  askingPriceInr: number;
  source: string;
  floatValue?: number;
  pattern?: string;
  stickers: string[];
  sellerSteamProfileUrl?: string;
  tradeOrInspectLink?: string;
  buyerGoal: "PLAY" | "COLLECT" | "RESELL";
};

export type SkinCheckPricing = {
  marketHashName: string;
  fairLowInr: number;
  fairHighInr: number;
  negotiationTargetInr: number;
  steamReferenceInr: number;
  globalCashLowInr: number;
  globalCashHighInr: number;
  liquidityGrade: Listing["liquidityGrade"];
  confidence: Listing["confidence"];
  observedAt: Date;
  sourceCount: number;
  observationCount: number;
  sourceNames: string[];
  rationale: string[];
};

export type SkinCheckResult = {
  checkedMarketHashName: string;
  matchedListing?: Listing;
  seller?: SellerProfile;
  sellerSteamProfileUrl?: string;
  pricing?: SkinCheckPricing;
  safetyScore?: number;
  verdict: SkinCheckVerdict;
  source: string;
  radar: RadarItem[];
  recommendation: string;
  mainRisk: string;
  warnings: string[];
  checklist: string[];
  exactListingMatch: boolean;
  nextStep: {
    kind: "OPEN_VERIFIED_LISTING" | "VERIFY_EXACT_ASSET" | "WAIT_FOR_PRICING";
    href: string;
    label: string;
  };
};

export type DealContext = {
  deal: Deal;
  listing: Listing;
  seller: SellerProfile;
  buyer: User;
  radar: RadarItem[];
};

export type UserDashboard = {
  user?: User;
  seller?: SellerProfile;
  listings: Listing[];
  dealContexts: DealContext[];
  alerts: OperationalAlert[];
  shortlist: MarketplaceListing[];
  offers: OfferContext[];
};

export type OfferContext = {
  offer: ListingOffer;
  listing: Listing;
  seller: MarketplaceSellerSummary;
  buyer: User;
};

export type OfferAcceptanceResult = {
  offer: ListingOffer;
  outcome: "DEAL_CREATED" | "MANUAL_REVIEW";
  deal?: Deal;
  reason?: string;
};

export type OfferExpiryRun = {
  runAt: Date;
  scannedOffers: number;
  expiredOffers: number;
  expiredOfferIds: string[];
};

export type CancelDealInput = {
  actorUserId?: string;
  actorRole: "BUYER" | "SELLER" | "ADMIN" | "SYSTEM";
  reason: string;
  now?: Date;
};

export type ReportTradeRollbackInput = {
  actorUserId: string;
  actorRole: "BUYER" | "SELLER";
  reason: string;
};

export type DealExecutionReconciliationRun = {
  runAt: Date;
  scannedDeals: number;
  expiredDeals: number;
  expiredDealIds: string[];
  repairedListings: number;
  inconsistentDealIds: string[];
};

export type ManualReviewOfferResolutionResult = {
  offer: ListingOffer;
  outcome: "DEAL_CREATED" | "REJECTED";
  deal?: Deal;
};

export type TradeProtectionReminderRun = {
  runAt: Date;
  scannedDeals: number;
  eligibleDeals: number;
  ensuredAlerts: OperationalAlert[];
};

export type ShortlistAlertRun = {
  runAt: Date;
  scannedEntries: number;
  createdAlerts: number;
  unchangedEntries: number;
};

export type AdminOverview = {
  activeUsers: number;
  activeSellers: number;
  activeListings: number;
  liveDealRooms: number;
  protectionDeals: number;
  openDisputes: number;
  rollbackReports: number;
  highRiskListings: number;
  auditLogCount: number;
};

export type AdminSnapshot = {
  overview: AdminOverview;
  listings: Listing[];
  sellers: SellerProfile[];
  disputes: AdminDisputeCase[];
  paymentProofReviews: AdminPaymentProofReview[];
  operationalAlerts: OperationalAlert[];
  manualReviewOffers: OfferContext[];
  consultationRequests: HighValueConsultationRequest[];
  representativeTradeSessions: RepresentativeTradeSession[];
  auditLogs: Array<{
    id: string;
    action: string;
    entityType: string;
    entityId: string;
    reason?: string;
  }>;
  listingOwnershipVerifications: ListingOwnershipVerification[];
  trustScoreSnapshots: TrustScoreSnapshot[];
  executionIssues: DealExecutionIssue[];
};

export type ListingOwnershipContext = {
  listing: Listing;
  sellerSteamId64: string;
};

export type RecordListingOwnershipVerificationInput = {
  listingId: string;
  trigger: ListingOwnershipVerificationTrigger;
  status: ListingOwnershipVerificationStatus;
  source: string;
  observedItem?: SkinItem;
  failureReason?: string;
  checkedAt: Date;
  actorSteamId64?: string;
};

export type ListingOwnershipStaleRun = {
  runAt: Date;
  staleAfter: Date;
  staleListingIds: string[];
};

export type RepresentativeTradeSessionContext = {
  session: RepresentativeTradeSession;
  request: HighValueConsultationRequest;
  listing?: Listing;
  seller?: SellerProfile;
};

export type AdminDisputeCase = {
  dispute: Dispute;
  deal: Deal;
  listing: Listing;
  seller: SellerProfile;
  buyer: User;
};

export type AdminPaymentProofReview = {
  review: PaymentProofReview;
  deal: Deal;
  listing: Listing;
  seller: SellerProfile;
  buyer: User;
  evidence?: Deal["evidence"][number];
};

export type UpsertSteamSellerResult = {
  user: User;
  seller: SellerProfile;
};

export type CreateListingInput = {
  session: SteamSession;
  item: SkinItem;
  askingPriceInr: number;
  verificationSource?: string;
};

export type UpdateSellerTransactionLimitInput = {
  transactionLimitTierOverride: TransactionLimitTierCode | null;
  manualMaxSingleDirectP2PInr: number | null;
  manualMaxActiveExposureInr: number | null;
  transactionLimitNote: string | null;
};

export type DeclareSellerUpiInput = {
  upi: string;
  upiMasked: string;
  upiEncrypted?: string;
};

export type UpdateConsultationRequestInput = {
  status: ConsultationStatus;
  adminNote: string | null;
  representativeName: string | null;
  serviceFeeInr: number | null;
  representativeChecklist: string[];
};

export type DealAction =
  | "CONFIRM_TERMS"
  | "ACCEPT_RISK"
  | "UPLOAD_PAYMENT_PROOF"
  | "SELLER_CONFIRM_PAYMENT"
  | "MARK_TRADE_SENT"
  | "BUYER_CONFIRM_RECEIVED"
  | "FINALIZE";

export interface SkinSherpaRepository {
  getActiveListings(): Promise<Listing[]>;
  getMarketplace(query?: MarketplaceQuery, session?: SteamSession): Promise<MarketplaceResult>;
  getShortlistForSession(session: SteamSession): Promise<MarketplaceListing[]>;
  setListingShortlisted(listingId: string, session: SteamSession, shortlisted: boolean): Promise<boolean>;
  runShortlistAlertJob(now?: Date): Promise<ShortlistAlertRun>;
  getOfferContext(id: string): Promise<OfferContext | undefined>;
  getOffersForSession(session: SteamSession): Promise<OfferContext[]>;
  createListingOffer(listingId: string, buyerId: string, input: OfferTermsInput): Promise<ListingOffer>;
  counterListingOffer(offerId: string, actorUserId: string, input: OfferTermsInput): Promise<ListingOffer>;
  transitionListingOffer(offerId: string, actorUserId: string, action: Exclude<OfferAction, "SELLER_COUNTER" | "EXPIRE">): Promise<ListingOffer>;
  acceptListingOffer(offerId: string, actorUserId: string): Promise<OfferAcceptanceResult>;
  resolveManualReviewOffer(offerId: string, actorUserId: string, outcome: "APPROVE" | "REJECT", reason: string): Promise<ManualReviewOfferResolutionResult>;
  runOfferExpiryJob(now?: Date): Promise<OfferExpiryRun>;
  getListingById(id: string): Promise<Listing | undefined>;
  getSellerById(id: string): Promise<SellerProfile | undefined>;
  getSellerBySteamId(steamId64: string): Promise<SellerProfile | undefined>;
  getListingsForSeller(sellerId: string): Promise<Listing[]>;
  getTrustScoreSnapshots(sellerId: string, limit?: number): Promise<TrustScoreSnapshot[]>;
  getDealContext(id: string): Promise<DealContext | undefined>;
  getUserDashboard(session: SteamSession): Promise<UserDashboard>;
  getDemoDeal(): Promise<Deal>;
  getAdminOverview(): Promise<AdminOverview>;
  getAdminSnapshot(): Promise<AdminSnapshot>;
  createOperationalAlert(input: OperationalAlertInput): Promise<OperationalAlert>;
  acknowledgeOperationalAlert(id: string, actorUserId?: string): Promise<OperationalAlert>;
  getOperationalAlertsForSession(session: SteamSession): Promise<OperationalAlert[]>;
  acknowledgeOperationalAlertForSession(id: string, session: SteamSession): Promise<OperationalAlert>;
  runTradeProtectionReminderJob(now?: Date): Promise<TradeProtectionReminderRun>;
  getRepresentativeTradeSession(id: string): Promise<RepresentativeTradeSessionContext | undefined>;
  getSkinCheckResult(input: SkinCheckInput): Promise<SkinCheckResult>;
  requestPriceCoverage(marketHashName: string, now?: Date): Promise<PriceCoverageRequest>;
  getPriceCoverageRequest(marketHashName: string): Promise<PriceCoverageRequest | undefined>;
  listPriceCoverageRequests(limit?: number): Promise<PriceCoverageRequest[]>;
  upsertSteamSellerSession(session: SteamSession): Promise<UpsertSteamSellerResult>;
  createListingFromInventoryItem(input: CreateListingInput): Promise<Listing>;
  getListingOwnershipContext(listingId: string): Promise<ListingOwnershipContext | undefined>;
  recordListingOwnershipVerification(input: RecordListingOwnershipVerificationInput): Promise<Listing>;
  markExpiredListingOwnerships(now?: Date): Promise<ListingOwnershipStaleRun>;
  createDealFromListing(listingId: string, buyerId: string): Promise<Deal>;
  transitionDeal(dealId: string, action: DealAction, actorUserId?: string): Promise<Deal>;
  cancelDeal(dealId: string, input: CancelDealInput): Promise<Deal>;
  runDealExecutionReconciliationJob(now?: Date): Promise<DealExecutionReconciliationRun>;
  submitTradeHandoff(dealId: string, input: TradeHandoffInput): Promise<Deal>;
  confirmTradeReceipt(dealId: string, input: TradeReceiptInput): Promise<Deal>;
  reportTradeRollback(dealId: string, input: ReportTradeRollbackInput): Promise<Deal>;
  submitPaymentProof(dealId: string, proof: PaymentProofSubmission): Promise<Deal>;
  rejectPaymentProof(dealId: string, reason: string): Promise<Deal>;
  simulateProtectionExpiry(dealId: string): Promise<Deal>;
  raiseDispute(dealId: string, category?: string): Promise<void>;
  markDisputeUnderReview(disputeId: string, input: DisputeReviewInput, actorUserId?: string): Promise<Dispute>;
  resolveDispute(disputeId: string, input: DisputeResolutionInput, actorUserId?: string): Promise<Dispute>;
  freezeListing(listingId: string, actorUserId?: string): Promise<void>;
  banSeller(sellerId: string, actorUserId?: string): Promise<void>;
  declareSellerUpi(sellerId: string, input: DeclareSellerUpiInput, actorUserId?: string): Promise<SellerProfile>;
  updateSellerTransactionLimit(sellerId: string, input: UpdateSellerTransactionLimitInput, actorUserId?: string): Promise<SellerProfile>;
  createHighValueConsultationRequest(input: HighValueConsultationRequestInput): Promise<HighValueConsultationRequest>;
  updateHighValueConsultationRequest(id: string, input: UpdateConsultationRequestInput, actorUserId?: string): Promise<HighValueConsultationRequest>;
  ensureRepresentativeTradeSession(requestId: string, actorUserId?: string): Promise<RepresentativeTradeSession>;
  updateRepresentativeTradeSession(id: string, input: RepresentativeTradeSessionUpdateInput, actorUserId?: string): Promise<RepresentativeTradeSession>;
}
