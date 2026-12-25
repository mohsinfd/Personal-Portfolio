import {
  banSeller,
  createHighValueConsultationRequest,
  createDealFromListing,
  createListingFromInventoryItem,
  createListingOffer,
  createOperationalAlert,
  freezeListing,
  getActiveListings,
  getMarketplace,
  getShortlistForSession,
  getAdminDisputeCases,
  getAdminOverview,
  getAdminPaymentProofReviews,
  getDealContext,
  getDemoDeal,
  getDemoStore,
  getOperationalAlertsForSession,
  getOfferContext,
  getOffersForSession,
  getListingById,
  getListingOwnershipContext,
  recordListingOwnershipVerification,
  markExpiredListingOwnerships,
  getRepresentativeTradeSessionContext,
  getSellerById,
  getSellerBySteamId,
  getSkinCheckResult,
  getTrustScoreSnapshots,
  getPriceCoverageRequest,
  listPriceCoverageRequests,
  requestPriceCoverage,
  getUserDashboard as getDemoUserDashboard,
  acknowledgeOperationalAlert,
  acknowledgeOperationalAlertForSession,
  ensureRepresentativeTradeSession as ensureDemoRepresentativeTradeSession,
  raiseDispute,
  rejectPaymentProof as rejectDemoPaymentProof,
  markDisputeUnderReview as markDemoDisputeUnderReview,
  resolveDispute as resolveDemoDispute,
  runTradeProtectionReminderJob as runDemoTradeProtectionReminderJob,
  runShortlistAlertJob as runDemoShortlistAlertJob,
  simulateProtectionExpiry,
  submitPaymentProof,
  transitionDeal,
  updateRepresentativeTradeSession as updateDemoRepresentativeTradeSession,
  updateSellerTransactionLimit,
  updateHighValueConsultationRequest,
  upsertSteamSellerSession,
  setListingShortlisted,
  counterListingOffer,
  transitionListingOffer,
  acceptListingOffer,
  runOfferExpiryJob as runDemoOfferExpiryJob,
  resolveManualReviewOffer,
  cancelDeal as cancelDemoDeal,
  runDealExecutionReconciliationJob as runDemoDealExecutionReconciliationJob,
  submitTradeHandoff as submitDemoTradeHandoff,
  confirmTradeReceipt as confirmDemoTradeReceipt,
  declareSellerUpi as declareDemoSellerUpi,
  reportTradeRollback as reportDemoTradeRollback,
} from "@/lib/demo-store";
import type { SkinSherpaRepository } from "@/lib/repositories/types";
import { buildDealExecutionIssues } from "@/lib/services/deal-execution-reconciliation";

export const demoRepository: SkinSherpaRepository = {
  async getActiveListings() {
    return getActiveListings();
  },
  async getMarketplace(query, session) {
    return getMarketplace(query, session);
  },
  async getShortlistForSession(session) {
    return getShortlistForSession(session);
  },
  async setListingShortlisted(listingId, session, shortlisted) {
    return setListingShortlisted(listingId, session, shortlisted);
  },
  async runShortlistAlertJob(now) {
    return runDemoShortlistAlertJob(now);
  },
  async getOfferContext(id) {
    return getOfferContext(id);
  },
  async getOffersForSession(session) {
    return getOffersForSession(session);
  },
  async createListingOffer(listingId, buyerId, input) {
    return createListingOffer(listingId, buyerId, input);
  },
  async counterListingOffer(offerId, actorUserId, input) {
    return counterListingOffer(offerId, actorUserId, input);
  },
  async transitionListingOffer(offerId, actorUserId, action) {
    return transitionListingOffer(offerId, actorUserId, action);
  },
  async acceptListingOffer(offerId, actorUserId) {
    return acceptListingOffer(offerId, actorUserId);
  },
  async runOfferExpiryJob(now) {
    return runDemoOfferExpiryJob(now);
  },
  async resolveManualReviewOffer(offerId, actorUserId, outcome, reason) {
    return resolveManualReviewOffer(offerId, actorUserId, outcome, reason);
  },
  async getListingById(id) {
    return getListingById(id);
  },
  async getSellerById(id) {
    return getSellerById(id);
  },
  async getSellerBySteamId(steamId64) {
    return getSellerBySteamId(steamId64);
  },
  async getListingsForSeller(sellerId) {
    return getDemoStore().listings.filter((listing) => listing.sellerId === sellerId);
  },
  async getDealContext(id) {
    return getDealContext(id);
  },
  async getUserDashboard(session) {
    return getDemoUserDashboard(session);
  },
  async getDemoDeal() {
    return getDemoDeal();
  },
  async getAdminOverview() {
    return getAdminOverview();
  },
  async getAdminSnapshot() {
    const store = getDemoStore();
    return {
      overview: getAdminOverview(),
      listings: store.listings,
      sellers: store.sellers,
      disputes: getAdminDisputeCases(),
      paymentProofReviews: getAdminPaymentProofReviews(),
      operationalAlerts: store.operationalAlerts.filter((alert) => alert.status === "OPEN"),
      manualReviewOffers: store.listingOffers
        .filter((offer) => offer.status === "MANUAL_REVIEW")
        .flatMap((offer) => {
          const context = getOfferContext(offer.id);
          return context ? [context] : [];
        }),
      consultationRequests: store.consultationRequests,
      representativeTradeSessions: store.representativeTradeSessions,
      auditLogs: store.auditLogs,
      listingOwnershipVerifications: store.listingOwnershipVerifications,
      trustScoreSnapshots: store.trustScoreSnapshots,
      executionIssues: buildDealExecutionIssues(
        store.deals.flatMap((deal) => {
          const context = getDealContext(deal.id);
          return context ? [context] : [];
        }),
      ),
    };
  },
  async createOperationalAlert(input) {
    return createOperationalAlert(input);
  },
  async acknowledgeOperationalAlert(id, actorUserId) {
    return acknowledgeOperationalAlert(id, actorUserId);
  },
  async getOperationalAlertsForSession(session) {
    return getOperationalAlertsForSession(session);
  },
  async acknowledgeOperationalAlertForSession(id, session) {
    return acknowledgeOperationalAlertForSession(id, session);
  },
  async runTradeProtectionReminderJob(now) {
    return runDemoTradeProtectionReminderJob(now);
  },
  async getRepresentativeTradeSession(id) {
    return getRepresentativeTradeSessionContext(id);
  },
  async getSkinCheckResult(input) {
    return getSkinCheckResult(input);
  },
  async getTrustScoreSnapshots(sellerId, limit) {
    return getTrustScoreSnapshots(sellerId, limit);
  },
  async requestPriceCoverage(marketHashName, now) {
    return requestPriceCoverage(marketHashName, now);
  },
  async getPriceCoverageRequest(marketHashName) {
    return getPriceCoverageRequest(marketHashName);
  },
  async listPriceCoverageRequests(limit) {
    return listPriceCoverageRequests(limit);
  },
  async upsertSteamSellerSession(session) {
    return upsertSteamSellerSession(session);
  },
  async createListingFromInventoryItem(input) {
    return createListingFromInventoryItem(input);
  },
  async getListingOwnershipContext(listingId) {
    return getListingOwnershipContext(listingId);
  },
  async recordListingOwnershipVerification(input) {
    return recordListingOwnershipVerification(input);
  },
  async markExpiredListingOwnerships(now) {
    return markExpiredListingOwnerships(now);
  },
  async createDealFromListing(listingId, buyerId) {
    return createDealFromListing(listingId, buyerId);
  },
  async transitionDeal(dealId, action, actorUserId) {
    return transitionDeal(dealId, action, actorUserId);
  },
  async cancelDeal(dealId, input) {
    return cancelDemoDeal(dealId, input);
  },
  async runDealExecutionReconciliationJob(now) {
    return runDemoDealExecutionReconciliationJob(now);
  },
  async submitTradeHandoff(dealId, input) {
    return submitDemoTradeHandoff(dealId, input);
  },
  async confirmTradeReceipt(dealId, input) {
    return confirmDemoTradeReceipt(dealId, input);
  },
  async reportTradeRollback(dealId, input) {
    return reportDemoTradeRollback(dealId, input);
  },
  async submitPaymentProof(dealId, proof) {
    return submitPaymentProof(dealId, proof);
  },
  async rejectPaymentProof(dealId, reason) {
    return rejectDemoPaymentProof(dealId, reason);
  },
  async simulateProtectionExpiry(dealId) {
    return simulateProtectionExpiry(dealId);
  },
  async raiseDispute(dealId, category) {
    raiseDispute(dealId, category);
  },
  async markDisputeUnderReview(disputeId, input, actorUserId) {
    return markDemoDisputeUnderReview(disputeId, input, actorUserId);
  },
  async resolveDispute(disputeId, input, actorUserId) {
    return resolveDemoDispute(disputeId, input, actorUserId);
  },
  async freezeListing(listingId, actorUserId) {
    freezeListing(listingId, actorUserId);
  },
  async banSeller(sellerId, actorUserId) {
    banSeller(sellerId, actorUserId);
  },
  async declareSellerUpi(sellerId, input, actorUserId) {
    return declareDemoSellerUpi(sellerId, input, actorUserId);
  },
  async updateSellerTransactionLimit(sellerId, input, actorUserId) {
    return updateSellerTransactionLimit(sellerId, input, actorUserId);
  },
  async createHighValueConsultationRequest(input) {
    return createHighValueConsultationRequest(input);
  },
  async updateHighValueConsultationRequest(id, input, actorUserId) {
    return updateHighValueConsultationRequest(id, input, actorUserId);
  },
  async ensureRepresentativeTradeSession(requestId, actorUserId) {
    return ensureDemoRepresentativeTradeSession(requestId, actorUserId);
  },
  async updateRepresentativeTradeSession(id, input, actorUserId) {
    return updateDemoRepresentativeTradeSession(id, input, actorUserId);
  },
};
