import { evaluateTermsConfirmation } from "@/lib/deals/terms";
import type {
  AlertDelivery,
  AuditLog,
  Deal,
  DealEvent,
  DealStatus,
  Evidence,
  Dispute,
  HighValueConsultationRequest,
  Listing,
  ListingOffer,
  ListingShortlistEntry,
  ListingOwnershipVerification,
  OperationalAlert,
  PaymentProofReview,
  RepresentativeTradeSession,
  SellerProfile,
  SkinItem,
  TrustScoreSnapshot,
  TrustScoreSnapshotTrigger,
  User,
} from "@/lib/domain";
import { buildMarketplace, buildMarketplaceListing, buildMarketplaceSellerSummary, type MarketplaceQuery } from "@/lib/services/marketplace";
import { evaluateShortlistChange } from "@/lib/services/shortlist-alerts";
import { assertOfferAcceptanceAllowed, getOfferTransition, isActiveOfferStatus, type OfferAction } from "@/lib/offers/state-machine";
import { buildOfferAlerts, type OfferNotificationKind } from "@/lib/offers/notifications";
import { validateCounterOfferTerms, validateManualReviewReason, validateNewOfferTerms, type OfferTermsInput } from "@/lib/offers/validation";
import type { SteamSession } from "@/lib/auth/session";
import {
  buildConsultationAuditReason,
  validateHighValueConsultationRequest,
  type HighValueConsultationRequestInput,
} from "@/lib/services/high-value-consultation";
import {
  getDisputeResolutionDealStatus,
  getDisputeResolutionOutcomeLabel,
  validateDisputeResolution,
  validateDisputeReview,
  type DisputeResolutionInput,
  type DisputeReviewInput,
} from "@/lib/services/dispute-resolution";
import {
  getInitialRepresentativeTradeSessionSteps,
  validateRepresentativeTradeSessionUpdate,
  type RepresentativeTradeSessionUpdateInput,
} from "@/lib/services/representative-trade-session";
import {
  buildOperationalAlertDedupeKey,
  validateOperationalAlertInput,
  type OperationalAlertInput,
} from "@/lib/services/operational-alerts";
import { buildTradeProtectionReminderAlerts } from "@/lib/services/trade-protection-reminders";
import { buildAlertDeliveryDrafts } from "@/lib/services/alert-delivery";
import {
  buildPaymentProofEvidenceMetadata,
  evidenceMetadataHasScreenshotSha256,
  evidenceMetadataHasUtr,
  validatePaymentProofInput,
  type PaymentProofSubmission,
} from "@/lib/payments/payment-proof";
import {
  validateTradeHandoffInput,
  validateTradeReceiptInput,
  type TradeHandoffInput,
  type TradeReceiptInput,
} from "@/lib/deals/trade-handoff";
import { buildRiskRadar, calculateDealSafetyScore, getSherpaVerdict, type DealRiskInput } from "@/lib/risk/scoring";
import {
  assertDealActionAllowed,
  assertDealCancellationAllowed,
  getDealCancellationEventNote,
  getDealReservationExpiresAt,
  getFinalizationAvailableAt,
  type DealCancellationActorRole,
} from "@/lib/state-machines/deals";
import { nextListingStatus } from "@/lib/state-machines/listings";
import { canSellerCreateListing, canSellerOpenDeal, evaluateSellerTrust } from "@/lib/trust/scoring";
import { createDealId, createDealPublicCode } from "@/lib/deals/identifiers";
import {
  DEAL_OWNERSHIP_FRESHNESS_MS,
  LISTING_STALE_AFTER_MS,
  isListingOwnershipFresh,
} from "@/lib/services/listing-ownership-verification";
import type { RecordListingOwnershipVerificationInput } from "@/lib/repositories/types";
import type { SkinCheckInput, SkinCheckPricing } from "@/lib/repositories/types";
import {
  PRICE_COVERAGE_RETENTION_MS,
  isPriceCoverageRequestCoolingDown,
  normalizePriceCoverageKey,
  validatePriceCoverageMarketHashName,
  type PriceCoverageRequest,
} from "@/lib/pricing/price-coverage";
import {
  buildCheckedMarketHashName,
  evaluateSkinCheck,
  isExactVerifiedListingMatch,
  normalizeSkinCheckInput,
} from "@/lib/services/skin-check-evaluator";

type DemoStore = {
  users: User[];
  sellers: SellerProfile[];
  listings: Listing[];
  listingShortlist: ListingShortlistEntry[];
  listingOffers: ListingOffer[];
  listingOwnershipVerifications: ListingOwnershipVerification[];
  deals: Deal[];
  disputes: Dispute[];
  paymentProofReviews: PaymentProofReview[];
  auditLogs: AuditLog[];
  operationalAlerts: OperationalAlert[];
  consultationRequests: HighValueConsultationRequest[];
  representativeTradeSessions: RepresentativeTradeSession[];
  priceCoverageRequests: PriceCoverageRequest[];
  trustScoreSnapshots: TrustScoreSnapshot[];
};

declare global {
  var __skinsherpaDemoStore: DemoStore | undefined;
}

export function getDemoStore() {
  if (
    !globalThis.__skinsherpaDemoStore ||
    !Array.isArray(globalThis.__skinsherpaDemoStore.listingOwnershipVerifications) ||
    !Array.isArray(globalThis.__skinsherpaDemoStore.representativeTradeSessions) ||
    !Array.isArray(globalThis.__skinsherpaDemoStore.operationalAlerts) ||
    !Array.isArray(globalThis.__skinsherpaDemoStore.paymentProofReviews) ||
    !Array.isArray(globalThis.__skinsherpaDemoStore.priceCoverageRequests) ||
    !Array.isArray(globalThis.__skinsherpaDemoStore.trustScoreSnapshots) ||
    !Array.isArray(globalThis.__skinsherpaDemoStore.listingShortlist) ||
    !Array.isArray(globalThis.__skinsherpaDemoStore.listingOffers) ||
    !globalThis.__skinsherpaDemoStore.operationalAlerts.some((alert) => alert.id === "alert-seed-seller-payment-proof") ||
    !globalThis.__skinsherpaDemoStore.operationalAlerts.every((alert) => Array.isArray(alert.deliveries))
  ) {
    globalThis.__skinsherpaDemoStore = createSeedStore();
  }

  return globalThis.__skinsherpaDemoStore;
}

export function resetDemoStoreForTests() {
  globalThis.__skinsherpaDemoStore = createSeedStore();
  return globalThis.__skinsherpaDemoStore;
}

export function getTrustScoreSnapshots(sellerId: string, limit = 12) {
  return getDemoStore().trustScoreSnapshots
    .filter((snapshot) => snapshot.sellerId === sellerId)
    .sort((left, right) => right.createdAt.getTime() - left.createdAt.getTime())
    .slice(0, Math.max(1, Math.min(limit, 50)));
}

function recalculateDemoSellerTrust(sellerId: string, trigger: TrustScoreSnapshotTrigger, now = new Date()) {
  const store = getDemoStore();
  const seller = store.sellers.find((candidate) => candidate.id === sellerId);
  if (!seller) throw new Error("Seller not found.");
  const ownershipVerified = store.listings.some(
    (listing) => listing.sellerId === sellerId && (listing.ownershipVerificationStatus ?? "VERIFIED") === "VERIFIED",
  );
  const evaluation = evaluateSellerTrust(seller, ownershipVerified);
  seller.trustScore = evaluation.score;

  const existing = store.trustScoreSnapshots.find(
    (snapshot) => snapshot.sellerId === sellerId && snapshot.inputFingerprint === evaluation.inputFingerprint,
  );
  if (existing) return existing;

  const snapshot: TrustScoreSnapshot = {
    id: `trust-${sellerId}-${store.trustScoreSnapshots.length + 1}`,
    sellerId,
    score: evaluation.score,
    modelVersion: evaluation.modelVersion,
    trigger,
    reasons: evaluation.reasons,
    inputFingerprint: evaluation.inputFingerprint,
    createdAt: now,
  };
  store.trustScoreSnapshots.unshift(snapshot);
  return snapshot;
}

export function requestPriceCoverage(marketHashNameInput: string, now = new Date()) {
  const store = getDemoStore();
  const marketHashName = validatePriceCoverageMarketHashName(marketHashNameInput);
  const normalizedMarketHashName = normalizePriceCoverageKey(marketHashName);
  const existing = store.priceCoverageRequests.find((request) => request.normalizedMarketHashName === normalizedMarketHashName);
  if (existing && isPriceCoverageRequestCoolingDown(existing, now)) return existing;

  if (existing) {
    existing.marketHashName = marketHashName;
    existing.status = "PENDING";
    existing.requestCount += 1;
    existing.lastRequestedAt = now;
    existing.lastError = undefined;
    existing.expiresAt = new Date(now.getTime() + PRICE_COVERAGE_RETENTION_MS);
    return existing;
  }

  const request: PriceCoverageRequest = {
    id: `coverage-${store.priceCoverageRequests.length + 1}`,
    marketHashName,
    normalizedMarketHashName,
    status: "PENDING",
    requestCount: 1,
    firstRequestedAt: now,
    lastRequestedAt: now,
    expiresAt: new Date(now.getTime() + PRICE_COVERAGE_RETENTION_MS),
  };
  store.priceCoverageRequests.push(request);
  return request;
}

export function getPriceCoverageRequest(marketHashName: string) {
  const normalizedMarketHashName = normalizePriceCoverageKey(marketHashName);
  return getDemoStore().priceCoverageRequests.find((request) => request.normalizedMarketHashName === normalizedMarketHashName);
}

export function listPriceCoverageRequests(limit = 50) {
  return [...getDemoStore().priceCoverageRequests]
    .sort((left, right) => right.lastRequestedAt.getTime() - left.lastRequestedAt.getTime())
    .slice(0, Math.max(1, Math.min(limit, 100)));
}

export function getActiveListings() {
  return getDemoStore().listings.filter(
    (listing) => listing.status === "ACTIVE" && isListingOwnershipFresh(listing, LISTING_STALE_AFTER_MS),
  );
}

export function getMarketplace(query: MarketplaceQuery = {}, session?: SteamSession) {
  const store = getDemoStore();
  const user = session ? store.users.find((candidate) => candidate.steamId64 === session.steamId64) : undefined;
  const shortlistedIds = new Set(
    user ? store.listingShortlist.filter((entry) => entry.userId === user.id).map((entry) => entry.listingId) : [],
  );
  return buildMarketplace(store.listings, store.sellers, shortlistedIds, query);
}

export function getShortlistForSession(session: SteamSession) {
  const store = getDemoStore();
  const user = store.users.find((candidate) => candidate.steamId64 === session.steamId64);
  if (!user) return [];

  return store.listingShortlist
    .filter((entry) => entry.userId === user.id)
    .sort((left, right) => right.createdAt.getTime() - left.createdAt.getTime())
    .flatMap((entry) => {
      const listing = store.listings.find((candidate) => candidate.id === entry.listingId);
      const seller = listing ? store.sellers.find((candidate) => candidate.id === listing.sellerId) : undefined;
      return listing && seller ? [buildMarketplaceListing(listing, seller, true)] : [];
    });
}

export function setListingShortlisted(listingId: string, session: SteamSession, shortlisted: boolean) {
  const store = getDemoStore();
  const listing = store.listings.find((candidate) => candidate.id === listingId);
  if (!listing) throw new Error("Listing not found.");
  let user = store.users.find((candidate) => candidate.steamId64 === session.steamId64);
  if (!user) {
    user = {
      id: `user-steam-${session.steamId64}`,
      displayName: session.displayName,
      steamId64: session.steamId64,
      steamProfileUrl: session.profileUrl,
      avatarUrl: "",
      role: session.role,
    };
    store.users.push(user);
  }
  const seller = store.sellers.find((candidate) => candidate.userId === user.id);
  if (seller?.id === listing.sellerId) throw new Error("You cannot shortlist your own listing.");

  const existingIndex = store.listingShortlist.findIndex(
    (entry) => entry.userId === user!.id && entry.listingId === listingId,
  );
  if (!shortlisted) {
    if (existingIndex >= 0) store.listingShortlist.splice(existingIndex, 1);
    return false;
  }
  if (existingIndex >= 0) return true;

  const now = new Date();
  store.listingShortlist.push({
    id: `shortlist-${store.listingShortlist.length + 1}`,
    userId: user.id,
    listingId,
    askingPriceInrSnapshot: listing.askingPriceInr,
    listingStatusSnapshot: listing.status,
    ownershipVerificationStatusSnapshot: listing.ownershipVerificationStatus ?? "VERIFIED",
    ownershipVerifiedAtSnapshot: listing.ownershipVerifiedAt,
    createdAt: now,
    updatedAt: now,
  });
  return true;
}

export function getOfferContext(id: string) {
  const store = getDemoStore();
  const offer = store.listingOffers.find((candidate) => candidate.id === id);
  if (!offer) return undefined;
  const listing = store.listings.find((candidate) => candidate.id === offer.listingId);
  const seller = store.sellers.find((candidate) => candidate.id === offer.sellerId);
  const buyer = store.users.find((candidate) => candidate.id === offer.buyerId);
  return listing && seller && buyer
    ? { offer, listing, seller: buildMarketplaceSellerSummary(seller), buyer }
    : undefined;
}

export function getOffersForSession(session: SteamSession) {
  const store = getDemoStore();
  const user = store.users.find((candidate) => candidate.steamId64 === session.steamId64);
  if (!user) return [];
  const seller = store.sellers.find((candidate) => candidate.userId === user.id);
  return store.listingOffers
    .filter((offer) => offer.buyerId === user.id || offer.sellerId === seller?.id)
    .sort((left, right) => right.updatedAt.getTime() - left.updatedAt.getTime())
    .flatMap((offer) => {
      const context = getOfferContext(offer.id);
      return context ? [context] : [];
    });
}

export function createListingOffer(listingId: string, buyerId: string, input: OfferTermsInput) {
  const store = getDemoStore();
  const listing = store.listings.find((candidate) => candidate.id === listingId);
  const buyer = store.users.find((candidate) => candidate.id === buyerId);
  const seller = listing ? store.sellers.find((candidate) => candidate.id === listing.sellerId) : undefined;
  if (!listing) throw new Error("Listing not found.");
  if (!buyer) throw new Error("Buyer not found.");
  if (!seller) throw new Error("Seller not found.");
  if (seller.userId === buyer.id) throw new Error("You cannot make an offer on your own listing.");
  if (store.listingOffers.some((offer) => offer.listingId === listingId && offer.buyerId === buyerId && isActiveOfferStatus(offer.status))) {
    throw new Error("An active offer thread already exists for this listing.");
  }

  const now = new Date();
  const terms = validateNewOfferTerms(input, listing, now);
  const offerId = createDealId();
  const offer: ListingOffer = {
    id: offerId,
    listingId,
    buyerId,
    sellerId: seller.id,
    status: "OPEN",
    currentAmountInr: terms.amountInr,
    expiresAt: terms.expiresAt,
    createdAt: now,
    updatedAt: now,
    events: [{
      id: createDealId(),
      offerId,
      actorUserId: buyer.id,
      actorRole: "BUYER",
      type: "BUYER_SUBMITTED",
      toStatus: "OPEN",
      amountInr: terms.amountInr,
      note: terms.note,
      createdAt: now,
    }],
  };
  store.listingOffers.unshift(offer);
  recordDemoOfferMutation(offer, "OFFER_SUBMITTED", buyer.id, "Buyer submitted an offer.", "SUBMITTED", "BUYER", now);
  return offer;
}

export function counterListingOffer(offerId: string, actorUserId: string, input: OfferTermsInput) {
  const context = getOfferContext(offerId);
  if (!context) throw new Error("Offer not found.");
  const store = getDemoStore();
  const seller = store.sellers.find((candidate) => candidate.id === context.offer.sellerId);
  if (!seller || seller.userId !== actorUserId) throw new Error("Only the listing seller can counter this offer.");
  const now = new Date();
  const transition = getOfferTransition(context.offer, "SELLER_COUNTER", "SELLER", now);
  const terms = validateCounterOfferTerms(input, context.listing, context.offer.currentAmountInr, now);
  const fromStatus = context.offer.status;
  Object.assign(context.offer, {
    status: transition.status,
    currentAmountInr: terms.amountInr,
    expiresAt: terms.expiresAt,
    updatedAt: now,
  });
  context.offer.events.push({
    id: createDealId(),
    offerId,
    actorUserId,
    actorRole: "SELLER",
    type: transition.eventType,
    fromStatus,
    toStatus: transition.status,
    amountInr: terms.amountInr,
    note: terms.note,
    createdAt: now,
  });
  recordDemoOfferMutation(context.offer, "OFFER_COUNTERED", actorUserId, "Seller submitted a counteroffer.", "COUNTERED", "SELLER", now);
  return context.offer;
}

export function transitionListingOffer(
  offerId: string,
  actorUserId: string,
  action: Exclude<OfferAction, "SELLER_COUNTER" | "EXPIRE">,
) {
  const context = getOfferContext(offerId);
  if (!context) throw new Error("Offer not found.");
  const store = getDemoStore();
  const seller = store.sellers.find((candidate) => candidate.id === context.offer.sellerId);
  const actorRole = actorUserId === context.offer.buyerId ? "BUYER" : seller?.userId === actorUserId ? "SELLER" : undefined;
  if (!actorRole) throw new Error("You are not part of this offer.");
  const now = new Date();
  const transition = getOfferTransition(context.offer, action, actorRole, now);
  const fromStatus = context.offer.status;
  context.offer.status = transition.status;
  context.offer.updatedAt = now;
  context.offer.events.push({
    id: createDealId(),
    offerId,
    actorUserId,
    actorRole,
    type: transition.eventType,
    fromStatus,
    toStatus: transition.status,
    createdAt: now,
  });
  recordDemoOfferMutation(
    context.offer,
    transition.eventType,
    actorUserId,
    `Offer moved from ${fromStatus} to ${transition.status}.`,
    action === "BUYER_WITHDRAW" ? "WITHDRAWN" : "REJECTED",
    actorRole,
    now,
  );
  return context.offer;
}

export function acceptListingOffer(offerId: string, actorUserId: string) {
  const context = getOfferContext(offerId);
  if (!context) throw new Error("Offer not found.");
  const store = getDemoStore();
  const seller = store.sellers.find((candidate) => candidate.id === context.offer.sellerId);
  if (!seller) throw new Error("Seller not found.");

  if (context.offer.status === "CONVERTED" && context.offer.dealId) {
    const deal = store.deals.find((candidate) => candidate.id === context.offer.dealId);
    if (!deal) throw new Error("Converted offer deal was not found.");
    return { offer: context.offer, outcome: "DEAL_CREATED" as const, deal };
  }
  if (context.offer.status === "MANUAL_REVIEW") {
    return { offer: context.offer, outcome: "MANUAL_REVIEW" as const, reason: "Transaction policy review is pending." };
  }

  const actorRole = actorUserId === context.offer.buyerId ? "BUYER" : seller.userId === actorUserId ? "SELLER" : undefined;
  if (!actorRole) throw new Error("You are not part of this offer.");
  const now = new Date();
  assertOfferAcceptanceAllowed(context.offer, actorRole, now);
  if (context.listing.status !== "ACTIVE") throw new Error("Listing is not available.");
  if (!isListingOwnershipFresh(context.listing, DEAL_OWNERSHIP_FRESHNESS_MS, now)) {
    throw new Error("Listing ownership must be verified within 30 minutes before accepting an offer.");
  }
  if (seller.isBanned) throw new Error("Banned seller cannot transact.");

  const fromStatus = context.offer.status;
  const canOpenDeal = canSellerOpenDeal(seller, context.offer.currentAmountInr, getSellerTransactionExposure(seller.id));
  if (!canOpenDeal.allowed) {
    context.offer.status = "MANUAL_REVIEW";
    context.offer.acceptedAt = now;
    context.offer.updatedAt = now;
    context.offer.events.push({
      id: createDealId(),
      offerId,
      actorUserId,
      actorRole,
      type: "OFFER_ACCEPTED_FOR_REVIEW",
      fromStatus,
      toStatus: "MANUAL_REVIEW",
      amountInr: context.offer.currentAmountInr,
      note: canOpenDeal.reason,
      createdAt: now,
    });
    recordDemoOfferMutation(context.offer, "OFFER_ROUTED_TO_MANUAL_REVIEW", actorUserId, canOpenDeal.reason, "MANUAL_REVIEW", actorRole, now, undefined, canOpenDeal.reason);
    return { offer: context.offer, outcome: "MANUAL_REVIEW" as const, reason: canOpenDeal.reason };
  }

  const deal = createReservedDemoDeal({
    listing: context.listing,
    buyerId: context.offer.buyerId,
    agreedPriceInr: context.offer.currentAmountInr,
    actorUserId,
    excludedOfferId: offerId,
    eventType: "DEAL_CREATED_FROM_OFFER",
    note: `Offer ${offerId} accepted after exact-asset and transaction-limit checks.`,
    now,
  });
  Object.assign(context.offer, { status: "CONVERTED", dealId: deal.id, acceptedAt: now, updatedAt: now });
  context.offer.events.push({
    id: createDealId(),
    offerId,
    actorUserId,
    actorRole,
    type: "OFFER_ACCEPTED_AND_CONVERTED",
    fromStatus,
    toStatus: "CONVERTED",
    amountInr: context.offer.currentAmountInr,
    note: `Created deal ${deal.publicCode}.`,
    createdAt: now,
  });
  recordDemoOfferMutation(context.offer, "OFFER_CONVERTED_TO_DEAL", actorUserId, `Created ${deal.publicCode} at the negotiated price.`, "CONVERTED", actorRole, now, deal.id);
  return { offer: context.offer, outcome: "DEAL_CREATED" as const, deal };
}

export function runOfferExpiryJob(now = new Date()) {
  const offers = getDemoStore().listingOffers.filter(
    (offer) => isActiveOfferStatus(offer.status) && offer.expiresAt <= now,
  );
  for (const offer of offers) {
    const fromStatus = offer.status;
    const transition = getOfferTransition(offer, "EXPIRE", "SYSTEM", now);
    offer.status = transition.status;
    offer.updatedAt = now;
    offer.events.push({
      id: createDealId(),
      offerId: offer.id,
      actorRole: "SYSTEM",
      type: transition.eventType,
      fromStatus,
      toStatus: transition.status,
      createdAt: now,
    });
    recordDemoOfferMutation(offer, transition.eventType, "user-admin", "Offer expiry window elapsed.", "EXPIRED", "SYSTEM", now);
  }
  return {
    runAt: now,
    scannedOffers: offers.length,
    expiredOffers: offers.length,
    expiredOfferIds: offers.map((offer) => offer.id),
  };
}

export function resolveManualReviewOffer(
  offerId: string,
  actorUserId: string,
  outcome: "APPROVE" | "REJECT",
  reason: string,
) {
  const store = getDemoStore();
  const actor = store.users.find((user) => user.id === actorUserId);
  if (!actor || actor.role !== "ADMIN") throw new Error("Admin access required.");
  const context = getOfferContext(offerId);
  if (!context) throw new Error("Offer not found.");
  const seller = store.sellers.find((candidate) => candidate.id === context.offer.sellerId);
  if (!seller) throw new Error("Seller not found.");
  const reviewReason = validateManualReviewReason(reason);

  if (outcome === "REJECT") {
    if (context.offer.status === "REJECTED") return { offer: context.offer, outcome: "REJECTED" as const };
    if (context.offer.status !== "MANUAL_REVIEW") throw new Error("Only an offer in manual review can be rejected.");
    const now = new Date();
    context.offer.status = "REJECTED";
    context.offer.updatedAt = now;
    context.offer.events.push({
      id: createDealId(),
      offerId,
      actorUserId,
      actorRole: "ADMIN",
      type: "ADMIN_REJECTED_REVIEW",
      fromStatus: "MANUAL_REVIEW",
      toStatus: "REJECTED",
      amountInr: context.offer.currentAmountInr,
      note: reviewReason,
      createdAt: now,
    });
    recordDemoOfferMutation(context.offer, "OFFER_REVIEW_REJECTED", actorUserId, reviewReason, "MANUAL_REJECTED", "ADMIN", now, undefined, reviewReason);
    return { offer: context.offer, outcome: "REJECTED" as const };
  }

  if (context.offer.status === "CONVERTED" && context.offer.dealId) {
    const deal = store.deals.find((candidate) => candidate.id === context.offer.dealId);
    if (!deal) throw new Error("Converted offer deal was not found.");
    return { offer: context.offer, outcome: "DEAL_CREATED" as const, deal };
  }
  if (context.offer.status !== "MANUAL_REVIEW") throw new Error("Only an offer in manual review can be approved.");
  const now = new Date();
  if (context.listing.status !== "ACTIVE") throw new Error("Listing is not available.");
  if (!isListingOwnershipFresh(context.listing, DEAL_OWNERSHIP_FRESHNESS_MS, now)) {
    throw new Error("Listing ownership must be verified within 30 minutes before review approval.");
  }
  if (seller.isBanned) throw new Error("Banned seller cannot transact.");
  const canOpenDeal = canSellerOpenDeal(seller, context.offer.currentAmountInr, getSellerTransactionExposure(seller.id));
  if (!canOpenDeal.allowed) {
    throw new Error(`Review approval blocked: ${canOpenDeal.reason} Apply a reviewed seller limit before approving.`);
  }
  const deal = createReservedDemoDeal({
    listing: context.listing,
    buyerId: context.offer.buyerId,
    agreedPriceInr: context.offer.currentAmountInr,
    actorUserId,
    excludedOfferId: offerId,
    eventType: "DEAL_CREATED_FROM_REVIEWED_OFFER",
    note: `Admin approved offer ${offerId}: ${reviewReason}`,
    now,
  });
  context.offer.status = "CONVERTED";
  context.offer.dealId = deal.id;
  context.offer.updatedAt = now;
  context.offer.events.push({
    id: createDealId(),
    offerId,
    actorUserId,
    actorRole: "ADMIN",
    type: "ADMIN_APPROVED_AND_CONVERTED",
    fromStatus: "MANUAL_REVIEW",
    toStatus: "CONVERTED",
    amountInr: context.offer.currentAmountInr,
    note: reviewReason,
    createdAt: now,
  });
  recordDemoOfferMutation(context.offer, "OFFER_REVIEW_APPROVED", actorUserId, reviewReason, "CONVERTED", "ADMIN", now, deal.id);
  return { offer: context.offer, outcome: "DEAL_CREATED" as const, deal };
}

export function runShortlistAlertJob(now = new Date()) {
  const store = getDemoStore();
  let createdAlerts = 0;
  let unchangedEntries = 0;

  for (const entry of store.listingShortlist) {
    const listing = store.listings.find((candidate) => candidate.id === entry.listingId);
    if (!listing) {
      unchangedEntries += 1;
      continue;
    }
    const evaluation = evaluateShortlistChange(entry, listing, entry.userId);
    if (evaluation.alert) {
      createOperationalAlert(evaluation.alert);
      createdAlerts += 1;
    } else {
      unchangedEntries += 1;
    }
    Object.assign(entry, evaluation.nextSnapshot, {
      lastAlertFingerprint: evaluation.fingerprint ?? entry.lastAlertFingerprint,
      updatedAt: now,
    });
  }

  return { runAt: now, scannedEntries: store.listingShortlist.length, createdAlerts, unchangedEntries };
}

export function getListingById(id: string) {
  return getDemoStore().listings.find((listing) => listing.id === id);
}

export function getSellerById(id: string) {
  return getDemoStore().sellers.find((seller) => seller.id === id);
}

export function getSellerForListing(listing: Listing) {
  return getSellerById(listing.sellerId);
}

export function getSellerBySteamId(steamId64: string) {
  const user = getDemoStore().users.find((candidate) => candidate.steamId64 === steamId64);
  if (!user) return undefined;
  return getDemoStore().sellers.find((seller) => seller.userId === user.id);
}

export function getUserById(id: string) {
  return getDemoStore().users.find((user) => user.id === id);
}

export function upsertSteamSellerSession(session: SteamSession) {
  const store = getDemoStore();
  let user = store.users.find((candidate) => candidate.steamId64 === session.steamId64);

  if (!user) {
    user = {
      id: `user-steam-${session.steamId64}`,
      displayName: session.displayName,
      steamId64: session.steamId64,
      steamProfileUrl: session.profileUrl,
      avatarUrl: "",
      role: "SELLER",
    };
    store.users.push(user);
  }

  let seller = store.sellers.find((candidate) => candidate.userId === user.id);
  if (!seller) {
    seller = {
      id: `seller-steam-${session.steamId64}`,
      userId: user.id,
      displayName: user.displayName,
      trustTier: "T0_UNVERIFIED",
      trustScore: 35,
      finalizedDeals: 0,
      disputeCount: 0,
      rollbackReports: 0,
      phoneVerified: false,
      upiStatus: "NOT_DECLARED",
      upiMasked: "Not declared",
      upiFull: "Not declared",
      badges: ["Steam Connected"],
      isBanned: false,
      adminReviewed: false,
    };
    store.sellers.push(seller);
  }

  if (!seller.badges.includes("Steam Connected")) {
    seller.badges.push("Steam Connected");
  }

  recalculateDemoSellerTrust(seller.id, "SELLER_CONNECTED");
  return { user, seller };
}

export function getDealById(id: string) {
  return getDemoStore().deals.find((deal) => deal.id === id);
}

export function getDealContext(id: string) {
  const deal = getDealById(id);
  if (!deal) return undefined;

  const listing = getListingById(deal.listingId);
  const seller = getSellerById(deal.sellerId);
  const buyer = getUserById(deal.buyerId);

  if (!listing || !seller || !buyer) return undefined;
  return { deal, listing, seller, buyer, radar: buildRiskRadar(dealRiskInput(listing, seller, deal.agreedPriceInr)) };
}

export function getUserDashboard(session: SteamSession) {
  const store = getDemoStore();
  const user = store.users.find((candidate) => candidate.steamId64 === session.steamId64);
  const seller = user ? store.sellers.find((candidate) => candidate.userId === user.id) : undefined;
  const listings = seller ? store.listings.filter((listing) => listing.sellerId === seller.id) : [];
  const dealContexts = user
    ? store.deals
        .filter((deal) => deal.buyerId === user.id || deal.sellerId === seller?.id)
        .sort((left, right) => getDealStartedAt(right).getTime() - getDealStartedAt(left).getTime())
        .map((deal) => getDealContext(deal.id))
        .filter((context): context is NonNullable<typeof context> => Boolean(context))
    : [];

  return {
    user,
    seller,
    listings,
    dealContexts,
    alerts: getOperationalAlertsForSession(session),
    shortlist: getShortlistForSession(session),
    offers: getOffersForSession(session),
  };
}

export function getDemoDeal() {
  return getDemoStore().deals.find((deal) => deal.id === "deal-demo-live") ?? getDemoStore().deals[0];
}

export function getAdminOverview() {
  const store = getDemoStore();
  return {
    activeUsers: store.users.length,
    activeSellers: store.sellers.filter((seller) => !seller.isBanned).length,
    activeListings: store.listings.filter((listing) => listing.status === "ACTIVE").length,
    liveDealRooms: store.deals.filter((deal) => !["FINALIZED", "CANCELLED"].includes(deal.status)).length,
    protectionDeals: store.deals.filter((deal) => deal.status === "RECEIVED_TRADE_PROTECTED").length,
    openDisputes: store.disputes.filter((dispute) => dispute.status !== "RESOLVED").length,
    rollbackReports: store.sellers.reduce((sum, seller) => sum + seller.rollbackReports, 0),
    highRiskListings: store.listings.filter((listing) => listing.askingPriceInr > listing.fairHighInr * 1.15).length,
    auditLogCount: store.auditLogs.length,
  };
}

export function getAdminDisputeCases() {
  const store = getDemoStore();
  return store.disputes
    .filter((dispute) => dispute.status !== "RESOLVED")
    .map((dispute) => {
      const deal = getDealById(dispute.dealId);
      const listing = deal ? getListingById(deal.listingId) : undefined;
      const seller = deal ? getSellerById(deal.sellerId) : undefined;
      const buyer = deal ? getUserById(deal.buyerId) : undefined;
      if (!deal || !listing || !seller || !buyer) return null;
      return { dispute, deal, listing, seller, buyer };
    })
    .filter((caseFile): caseFile is NonNullable<typeof caseFile> => Boolean(caseFile));
}

export function getAdminPaymentProofReviews() {
  const store = getDemoStore();
  return store.paymentProofReviews
    .filter((review) => review.status === "PENDING_SELLER" || review.status === "ADMIN_REVIEW")
    .map((review) => {
      const deal = getDealById(review.dealId);
      const listing = deal ? getListingById(deal.listingId) : undefined;
      const seller = deal ? getSellerById(deal.sellerId) : undefined;
      const buyer = deal ? getUserById(deal.buyerId) : undefined;
      const evidence = review.evidenceId ? deal?.evidence.find((candidate) => candidate.id === review.evidenceId) : undefined;
      if (!deal || !listing || !seller || !buyer) return null;
      return { review, deal, listing, seller, buyer, evidence };
    })
    .filter((review): review is NonNullable<typeof review> => Boolean(review));
}

export function createOperationalAlert(input: OperationalAlertInput) {
  return pushOperationalAlert(input);
}

export function acknowledgeOperationalAlert(id: string, actorUserId = "user-admin") {
  const store = getDemoStore();
  const alert = store.operationalAlerts.find((candidate) => candidate.id === id);
  if (!alert) throw new Error("Alert not found.");

  if (alert.status === "OPEN") {
    const now = new Date();
    alert.status = "ACKNOWLEDGED";
    alert.acknowledgedAt = now;
    store.auditLogs.unshift({
      id: `audit-${Date.now()}-alert-ack`,
      actorUserId,
      action: "OPERATIONAL_ALERT_ACKNOWLEDGED",
      entityType: "OperationalAlert",
      entityId: alert.id,
      reason: alert.title,
      createdAt: now,
    });
  }

  return alert;
}

export function getOperationalAlertsForSession(session: SteamSession) {
  const store = getDemoStore();
  const user = store.users.find((candidate) => candidate.steamId64 === session.steamId64);
  const openAlerts = store.operationalAlerts.filter((alert) => alert.status === "OPEN");

  if (session.role === "ADMIN") return openAlerts;

  return openAlerts.filter((alert) => {
    if (user && alert.userId === user.id) return true;
    return !alert.userId && alert.audience === session.role;
  });
}

export function acknowledgeOperationalAlertForSession(id: string, session: SteamSession) {
  const allowed = getOperationalAlertsForSession(session).some((alert) => alert.id === id);
  if (!allowed) {
    throw new Error("Alert is not available for this session.");
  }
  return acknowledgeOperationalAlert(id, session.steamId64);
}

export function runTradeProtectionReminderJob(now = new Date()) {
  const protectedDeals = getDemoStore().deals.filter((deal) => deal.status === "RECEIVED_TRADE_PROTECTED");
  const ensuredAlerts = protectedDeals.flatMap((deal) => {
    const context = getDealContext(deal.id);
    if (!context) return [];
    return buildTradeProtectionReminderAlerts(context, now).map((input) => createOperationalAlert(input));
  });

  return {
    runAt: now,
    scannedDeals: protectedDeals.length,
    eligibleDeals: new Set(ensuredAlerts.map((alert) => alert.entityId)).size,
    ensuredAlerts,
  };
}

export function getRepresentativeTradeSessionContext(id: string) {
  const session = getDemoStore().representativeTradeSessions.find((candidate) => candidate.id === id);
  if (!session) return undefined;

  const request = getDemoStore().consultationRequests.find((candidate) => candidate.id === session.consultationRequestId);
  if (!request) return undefined;

  const listing = session.listingId ? getListingById(session.listingId) : undefined;
  const seller = session.sellerId ? getSellerById(session.sellerId) : undefined;
  return { session, request, listing, seller };
}

export function createHighValueConsultationRequest(input: HighValueConsultationRequestInput) {
  const store = getDemoStore();
  const parsed = validateHighValueConsultationRequest(input);
  const request: HighValueConsultationRequest = {
    id: `consult-${store.consultationRequests.length + 1}`,
    listingId: parsed.listingId,
    sellerId: parsed.sellerId,
    requesterRole: parsed.requesterRole,
    requesterName: parsed.requesterName,
    contact: parsed.contact,
    steamProfileUrl: parsed.steamProfileUrl,
    itemName: parsed.itemName,
    estimatedValueInr: parsed.estimatedValueInr,
    serviceType: "REPRESENTATIVE_ASSISTED_ESCROW_CONSULTATION",
    status: "REQUESTED",
    notes: parsed.notes,
    representativeChecklist: [],
    createdAt: new Date(),
  };
  store.consultationRequests.unshift(request);
  store.auditLogs.unshift({
    id: `audit-${Date.now()}-consult`,
    actorUserId: "user-admin",
    action: "HIGH_VALUE_CONSULTATION_REQUESTED",
    entityType: "HighValueConsultationRequest",
    entityId: request.id,
    reason: buildConsultationAuditReason(request),
    createdAt: new Date(),
  });
  pushOperationalAlert(
    {
      audience: "ADMIN",
      entityType: "HighValueConsultationRequest",
      entityId: request.id,
      title: "High-value consultation requested",
      body: `${request.requesterName} requested representative help for ${request.itemName} at INR ${request.estimatedValueInr}.`,
      severity: "ACTION",
      actionHref: "/admin",
    },
    request.createdAt,
  );
  return request;
}

export function ensureRepresentativeTradeSession(requestId: string, actorUserId = "user-admin") {
  const store = getDemoStore();
  const request = store.consultationRequests.find((candidate) => candidate.id === requestId);
  if (!request) throw new Error("Consultation request not found.");
  if (request.status !== "ACCEPTED") {
    throw new Error("Consultation request must be accepted before opening a representative session.");
  }

  const existing = store.representativeTradeSessions.find((session) => session.consultationRequestId === requestId);
  if (existing) return existing;

  const now = new Date();
  const session: RepresentativeTradeSession = {
    id: `session-${store.representativeTradeSessions.length + 1}`,
    consultationRequestId: request.id,
    listingId: request.listingId,
    sellerId: request.sellerId,
    itemName: request.itemName,
    estimatedValueInr: request.estimatedValueInr,
    representativeName: request.representativeName ?? "SkinSherpa Ops",
    serviceFeeInr: request.serviceFeeInr,
    status: "DRAFT",
    completedSteps: getInitialRepresentativeTradeSessionSteps(request.representativeChecklist),
    paymentRoute: request.representativeChecklist.includes("payment_route_approved") ? "Payment route approved during consultation review." : undefined,
    releasePlan: request.representativeChecklist.includes("release_plan_agreed") ? "Release sequence agreed during consultation review." : undefined,
    adminNote: request.adminNote,
    openedAt: now,
    createdAt: now,
  };

  store.representativeTradeSessions.unshift(session);
  store.auditLogs.unshift({
    id: `audit-${Date.now()}-trade-session-opened`,
    actorUserId,
    action: "REPRESENTATIVE_TRADE_SESSION_OPENED",
    entityType: "RepresentativeTradeSession",
    entityId: session.id,
    reason: `Opened representative session for ${request.itemName}.`,
    createdAt: now,
  });
  pushOperationalAlert(
    {
      audience: "REPRESENTATIVE",
      entityType: "RepresentativeTradeSession",
      entityId: session.id,
      title: "Representative session opened",
      body: `${session.itemName} is ready for assisted escrow coordination.`,
      severity: "ACTION",
      actionHref: `/concierge/session/${session.id}`,
    },
    now,
  );
  return session;
}

export function updateHighValueConsultationRequest(
  id: string,
  input: {
    status: HighValueConsultationRequest["status"];
    adminNote: string | null;
    representativeName: string | null;
    serviceFeeInr: number | null;
    representativeChecklist: string[];
  },
  actorUserId = "user-admin",
) {
  const store = getDemoStore();
  const request = store.consultationRequests.find((candidate) => candidate.id === id);
  if (!request) throw new Error("Consultation request not found.");

  request.status = input.status;
  request.adminNote = input.adminNote ?? undefined;
  request.representativeName = input.representativeName ?? undefined;
  request.serviceFeeInr = input.serviceFeeInr ?? undefined;
  request.representativeChecklist = input.representativeChecklist;
  request.reviewedAt = new Date();
  store.auditLogs.unshift({
    id: `audit-${Date.now()}-consult-review`,
    actorUserId,
    action: "HIGH_VALUE_CONSULTATION_REVIEW",
    entityType: "HighValueConsultationRequest",
    entityId: request.id,
    reason: input.adminNote ?? buildConsultationAuditReason(request),
    createdAt: new Date(),
  });
  if (request.status === "ACCEPTED") {
    ensureRepresentativeTradeSession(request.id, actorUserId);
  }
  return request;
}

export function updateRepresentativeTradeSession(
  id: string,
  input: RepresentativeTradeSessionUpdateInput,
  actorUserId = "user-admin",
) {
  const store = getDemoStore();
  const session = store.representativeTradeSessions.find((candidate) => candidate.id === id);
  if (!session) throw new Error("Representative trade session not found.");

  const update = validateRepresentativeTradeSessionUpdate(input);
  const now = new Date();

  session.status = update.status;
  session.completedSteps = update.completedSteps;
  session.paymentRoute = update.paymentRoute ?? undefined;
  session.releasePlan = update.releasePlan ?? undefined;
  session.adminNote = update.adminNote ?? undefined;
  session.completedAt = update.status === "COMPLETED" || update.status === "CANCELLED" ? now : undefined;

  store.auditLogs.unshift({
    id: `audit-${Date.now()}-trade-session-updated`,
    actorUserId,
    action: "REPRESENTATIVE_TRADE_SESSION_UPDATED",
    entityType: "RepresentativeTradeSession",
    entityId: session.id,
    reason: update.adminNote ?? `Representative session moved to ${update.status}.`,
    createdAt: now,
  });
  if (update.status === "READY_TO_EXECUTE") {
    pushOperationalAlert(
      {
        audience: "ADMIN",
        entityType: "RepresentativeTradeSession",
        entityId: session.id,
        title: "Representative session ready to execute",
        body: `${session.itemName} has all required representative checklist steps complete.`,
        severity: "ACTION",
        actionHref: `/concierge/session/${session.id}`,
      },
      now,
    );
  }
  if (update.status === "COMPLETED") {
    pushOperationalAlert(
      {
        audience: "ADMIN",
        entityType: "RepresentativeTradeSession",
        entityId: session.id,
        title: "Representative session completed",
        body: `${session.itemName} was completed with representative coordination.`,
        severity: "INFO",
        actionHref: `/concierge/session/${session.id}`,
      },
      now,
    );
  }
  return session;
}

export function getSkinCheckResult(input: SkinCheckInput) {
  const normalizedInput = normalizeSkinCheckInput(input);
  const checkedMarketHashName = buildCheckedMarketHashName(
    normalizedInput.marketHashName,
    normalizedInput.wear,
  );
  const candidate = getDemoStore().listings.find(
    (listing) => listing.item.marketHashName.toLowerCase() === checkedMarketHashName.toLowerCase(),
  );
  const seller = candidate ? getSellerForListing(candidate) : undefined;
  const sellerUser = seller
    ? getDemoStore().users.find((user) => user.id === seller.userId)
    : undefined;
  const exactListing = Boolean(
    candidate &&
      seller &&
      isExactVerifiedListingMatch(
        normalizedInput,
        candidate,
        sellerUser?.steamProfileUrl,
      ),
  );

  return evaluateSkinCheck({
    input: normalizedInput,
    pricing: candidate ? getDemoSkinCheckPricing(candidate) : undefined,
    listing: candidate,
    seller: exactListing ? seller : undefined,
    sellerSteamProfileUrl: exactListing ? sellerUser?.steamProfileUrl : undefined,
  });
}

function getDemoSkinCheckPricing(listing: Listing): SkinCheckPricing | undefined {
  if (!listing.priceObservedAt) return undefined;
  return {
    marketHashName: listing.item.marketHashName,
    fairLowInr: listing.fairLowInr,
    fairHighInr: listing.fairHighInr,
    negotiationTargetInr: Math.round((listing.fairLowInr + listing.fairHighInr) / 2),
    steamReferenceInr: listing.steamReferenceInr,
    globalCashLowInr: listing.globalCashLowInr,
    globalCashHighInr: listing.globalCashHighInr,
    liquidityGrade: listing.liquidityGrade,
    confidence: listing.confidence,
    observedAt: listing.priceObservedAt,
    sourceCount: listing.priceSourceCount ?? 0,
    observationCount: listing.priceObservationCount ?? 0,
    sourceNames: ["Demo market index"],
    rationale: listing.pricingRationale ?? ["Seeded demo pricing reference."],
  };
}

export function createDealFromListing(listingId: string, buyerId: string) {
  const store = getDemoStore();
  const listing = getListingById(listingId);
  if (!listing) throw new Error("Listing not found.");
  if (listing.status !== "ACTIVE") throw new Error("Listing is not available.");
  if (!isListingOwnershipFresh(listing, DEAL_OWNERSHIP_FRESHNESS_MS)) {
    throw new Error("Listing ownership must be verified within 30 minutes before opening a deal.");
  }

  const seller = getSellerById(listing.sellerId);
  if (!seller) throw new Error("Seller not found.");
  const buyer = store.users.find((candidate) => candidate.id === buyerId);
  if (!buyer) throw new Error("Buyer not found.");
  if (seller.userId === buyer.id) throw new Error("You cannot open a deal for your own listing.");

  const canOpenDeal = canSellerOpenDeal(seller, listing.askingPriceInr, getSellerTransactionExposure(seller.id));
  if (!canOpenDeal.allowed) throw new Error(canOpenDeal.reason);

  const now = new Date();
  return createReservedDemoDeal({
    listing,
    buyerId: buyer.id,
    agreedPriceInr: listing.askingPriceInr,
    actorUserId: buyer.id,
    eventType: "DEAL_CREATED",
    note: "Deal room opened and the exact Steam asset was reserved.",
    now,
  });
}

function createReservedDemoDeal(input: {
  listing: Listing;
  buyerId: string;
  agreedPriceInr: number;
  actorUserId: string;
  eventType: string;
  note: string;
  now: Date;
  excludedOfferId?: string;
}) {
  const store = getDemoStore();
  if (input.listing.status !== "ACTIVE" || input.listing.reservedByDealId) {
    throw new Error("Listing is not available for reservation.");
  }
  const liveDeal = store.deals.find(
    (deal) => deal.listingId === input.listing.id && !["FINALIZED", "CANCELLED"].includes(deal.status),
  );
  if (liveDeal) throw new Error("This listing already has an active deal room.");
  const seller = getSellerById(input.listing.sellerId);
  if (!seller) throw new Error("Seller not found.");

  const dealId = createDealId();
  const reservationExpiresAt = getDealReservationExpiresAt("CREATED", input.now);
  const riskInput = dealRiskInput(input.listing, seller, input.agreedPriceInr);
  const deal: Deal = {
    id: dealId,
    publicCode: createDealPublicCode(),
    listingId: input.listing.id,
    buyerId: input.buyerId,
    sellerId: seller.id,
    agreedPriceInr: input.agreedPriceInr,
    expectedAssetId: input.listing.item.assetId,
    status: "CREATED",
    safetyScore: calculateDealSafetyScore(riskInput),
    verdict: getSherpaVerdict(riskInput),
    reservationExpiresAt,
    events: [{
      id: createDealId(),
      dealId,
      type: input.eventType,
      toStatus: "CREATED",
      note: input.note,
      createdAt: input.now,
    }],
    evidence: [],
  };

  input.listing.status = "RESERVED";
  input.listing.reservedByDealId = deal.id;
  input.listing.reservationExpiresAt = reservationExpiresAt;
  closeCompetingDemoOffers(input.listing.id, deal, input.excludedOfferId, input.now);
  store.deals.unshift(deal);
  store.auditLogs.unshift({
    id: `audit-${Date.now()}-${deal.id}-reserved`,
    actorUserId: input.actorUserId,
    action: "LISTING_RESERVED_FOR_DEAL",
    entityType: "Listing",
    entityId: input.listing.id,
    reason: `${deal.publicCode} reserved exact asset ${deal.expectedAssetId}.`,
    createdAt: input.now,
  });
  return deal;
}

function closeCompetingDemoOffers(listingId: string, deal: Deal, excludedOfferId: string | undefined, now: Date) {
  const store = getDemoStore();
  for (const offer of store.listingOffers.filter(
    (candidate) => candidate.listingId === listingId && candidate.id !== excludedOfferId && isActiveOfferStatus(candidate.status),
  )) {
    const fromStatus = offer.status;
    offer.status = "CLOSED_LISTING_RESERVED";
    offer.updatedAt = now;
    offer.events.push({
      id: createDealId(),
      offerId: offer.id,
      actorRole: "SYSTEM",
      type: "OFFER_CLOSED_LISTING_RESERVED",
      fromStatus,
      toStatus: "CLOSED_LISTING_RESERVED",
      note: `Exact asset reserved by ${deal.publicCode}.`,
      createdAt: now,
    });
    pushOperationalAlert({
      audience: "BUYER",
      userId: offer.buyerId,
      entityType: "ListingOffer",
      entityId: offer.id,
      title: "Offer closed: item reserved",
      body: `${deal.publicCode} reserved this exact asset for another agreed deal.`,
      severity: "INFO",
      actionHref: "/dashboard?view=offers",
    }, now);
  }
}

export function createListingFromInventoryItem(input: {
  session: SteamSession;
  item: SkinItem;
  askingPriceInr: number;
  verificationSource?: string;
}) {
  const store = getDemoStore();
  const { seller } = upsertSteamSellerSession(input.session);
  const canList = canSellerCreateListing(seller, input.askingPriceInr, getSellerTransactionExposure(seller.id));
  if (!canList.allowed) throw new Error(canList.reason);

  const existing = store.listings.find((listing) => listing.sellerId === seller.id && listing.item.assetId === input.item.assetId);
  if (existing) {
    existing.askingPriceInr = input.askingPriceInr;
    existing.ownershipVerifiedAt = new Date();
    existing.ownershipVerificationStatus = "VERIFIED";
    existing.ownershipVerificationFailureReason = undefined;
    existing.ownershipVerificationSource = input.verificationSource ?? "mock";
    existing.item.tradable = input.item.tradable;
    existing.item.marketable = input.item.marketable;
    existing.status = "ACTIVE";
    store.listingOwnershipVerifications.unshift({
      id: `listing-verification-${Date.now()}`,
      listingId: existing.id,
      trigger: "LISTING_CREATED",
      status: "VERIFIED",
      source: input.verificationSource ?? "mock",
      expectedAssetId: existing.item.assetId,
      observedAssetId: input.item.assetId,
      checkedAt: existing.ownershipVerifiedAt,
      actorSteamId64: input.session.steamId64,
    });
    return existing;
  }

  const comparable = store.listings.find(
    (listing) => listing.item.marketHashName.toLowerCase() === input.item.marketHashName.toLowerCase(),
  );
  if (!comparable) {
    throw new Error("No independent demo-market observation is available for this item. Listing creation is paused rather than estimating from the seller ask.");
  }
  const listing: Listing = {
    id: `listing-${input.item.assetId}`,
    sellerId: seller.id,
    item: input.item,
    askingPriceInr: input.askingPriceInr,
    fairLowInr: comparable.fairLowInr,
    fairHighInr: comparable.fairHighInr,
    steamReferenceInr: comparable.steamReferenceInr,
    globalCashLowInr: comparable.globalCashLowInr,
    globalCashHighInr: comparable.globalCashHighInr,
    liquidityGrade: comparable.liquidityGrade,
    confidence: comparable.confidence,
    priceObservedAt: comparable.priceObservedAt,
    priceSourceCount: comparable.priceSourceCount,
    priceObservationCount: comparable.priceObservationCount,
    pricingRationale: comparable.pricingRationale,
    status: "ACTIVE",
    ownershipVerifiedAt: new Date(),
    ownershipVerificationStatus: "VERIFIED",
    ownershipVerificationSource: input.verificationSource ?? "mock",
    createdAt: new Date(),
  };

  if (!seller.badges.includes("Item Ownership Verified")) {
    seller.badges.push("Item Ownership Verified");
  }

  store.listings.unshift(listing);
  store.listingOwnershipVerifications.unshift({
    id: `listing-verification-${Date.now()}`,
    listingId: listing.id,
    trigger: "LISTING_CREATED",
    status: "VERIFIED",
    source: input.verificationSource ?? "mock",
    expectedAssetId: listing.item.assetId,
    observedAssetId: listing.item.assetId,
    checkedAt: listing.ownershipVerifiedAt,
    actorSteamId64: input.session.steamId64,
  });
  recalculateDemoSellerTrust(seller.id, "OWNERSHIP_VERIFIED");
  return listing;
}

export function getListingOwnershipContext(listingId: string) {
  const store = getDemoStore();
  const listing = store.listings.find((candidate) => candidate.id === listingId);
  if (!listing) return undefined;
  const seller = store.sellers.find((candidate) => candidate.id === listing.sellerId);
  const user = seller ? store.users.find((candidate) => candidate.id === seller.userId) : undefined;
  if (!user) return undefined;
  return { listing, sellerSteamId64: user.steamId64 };
}

export function recordListingOwnershipVerification(input: RecordListingOwnershipVerificationInput) {
  const store = getDemoStore();
  const listing = store.listings.find((candidate) => candidate.id === input.listingId);
  if (!listing) throw new Error("Listing not found.");

  const verified = input.status === "VERIFIED";
  store.listingOwnershipVerifications.unshift({
    id: `listing-verification-${Date.now()}-${store.listingOwnershipVerifications.length}`,
    listingId: listing.id,
    trigger: input.trigger,
    status: input.status,
    source: input.source,
    expectedAssetId: listing.item.assetId,
    observedAssetId: input.observedItem?.assetId,
    failureReason: input.failureReason,
    checkedAt: input.checkedAt,
    actorSteamId64: input.actorSteamId64,
  });

  if (listing.status === "ACTIVE" || listing.status === "STALE") {
    listing.status = verified ? "ACTIVE" : "STALE";
  }
  if (verified) listing.ownershipVerifiedAt = input.checkedAt;
  listing.ownershipVerificationStatus = input.status;
  listing.ownershipVerificationFailureReason = input.failureReason;
  listing.ownershipVerificationSource = input.source;
  if (input.observedItem) {
    listing.item.tradable = input.observedItem.tradable;
    listing.item.marketable = input.observedItem.marketable;
  }
  recalculateDemoSellerTrust(listing.sellerId, "OWNERSHIP_VERIFIED");
  return listing;
}

export function markExpiredListingOwnerships(now = new Date()) {
  const store = getDemoStore();
  const staleAfter = new Date(now.getTime() - LISTING_STALE_AFTER_MS);
  const expired = store.listings.filter(
    (listing) => listing.status === "ACTIVE" && listing.ownershipVerifiedAt < staleAfter,
  );
  for (const listing of expired) {
    recordListingOwnershipVerification({
      listingId: listing.id,
      trigger: "STALE_SWEEP",
      status: "STALE",
      source: listing.ownershipVerificationSource ?? "mock",
      failureReason: "Ownership verification is older than 24 hours.",
      checkedAt: now,
    });
  }
  return { runAt: now, staleAfter, staleListingIds: expired.map((listing) => listing.id) };
}

export function transitionDeal(dealId: string, action: "CONFIRM_TERMS" | "ACCEPT_RISK" | "UPLOAD_PAYMENT_PROOF" | "SELLER_CONFIRM_PAYMENT" | "MARK_TRADE_SENT" | "BUYER_CONFIRM_RECEIVED" | "FINALIZE", actorUserId?: string) {
  if (["UPLOAD_PAYMENT_PROOF", "MARK_TRADE_SENT", "BUYER_CONFIRM_RECEIVED"].includes(action)) {
    throw new Error("This deal boundary requires its validated evidence submission method.");
  }
  const store = getDemoStore();
  const deal = getRequiredDeal(dealId);
  const now = new Date();
  assertDemoDealReservation(deal);
  assertDealActionAllowed(deal, action, now);
  if (action === "ACCEPT_RISK") {
    const listing = getListingById(deal.listingId);
    if (!listing || !isListingOwnershipFresh(listing, DEAL_OWNERSHIP_FRESHNESS_MS, now)) {
      throw new Error("Payment details require a listing ownership check from the last 30 minutes.");
    }
  }

  if (action === "CONFIRM_TERMS") {
    const confirmation = evaluateTermsConfirmation(deal, getSellerById(deal.sellerId)!.userId, actorUserId);
    if (confirmation.duplicate) return deal;
    pushDealEvent(deal, confirmation.eventType, "CREATED", confirmation.note, now);
    if (!confirmation.complete) return deal;
    deal.termsConfirmedAt = now;
    deal.reservationExpiresAt = getDealReservationExpiresAt("TERMS_CONFIRMED", now);
    syncDemoListingReservationDeadline(deal);
    pushDealEvent(deal, "TERMS_CONFIRMED", "TERMS_CONFIRMED", "Buyer and seller independently confirmed the recorded item and INR price.", now);
  }

  if (action === "ACCEPT_RISK") {
    deal.riskAcceptedAt = now;
    deal.reservationExpiresAt = getDealReservationExpiresAt("RISK_ACCEPTED", now);
    syncDemoListingReservationDeadline(deal);
    pushDealEvent(deal, "DIRECT_UPI_RISK_ACCEPTED", "RISK_ACCEPTED", "Buyer accepted non-custodial direct UPI risk disclosure.", now);
  }

  if (action === "UPLOAD_PAYMENT_PROOF") {
    deal.paymentProofUploadedAt = now;
    deal.reservationExpiresAt = undefined;
    syncDemoListingReservationDeadline(deal);
    deal.evidence.push({
      id: `evidence-${Date.now()}`,
      dealId,
      type: "PAYMENT_PROOF",
      label: "UPI payment proof",
      metadata: "UTR captured with buyer screenshot placeholder.",
      createdAt: now,
    });
    pushDealEvent(deal, "PAYMENT_PROOF_UPLOADED", "PAYMENT_PROOF_UPLOADED", "Buyer uploaded UTR and payment screenshot evidence.", now);
  }

  if (action === "SELLER_CONFIRM_PAYMENT") {
    deal.sellerConfirmedPaymentAt = now;
    store.paymentProofReviews
      .filter((review) => review.dealId === dealId && review.status === "PENDING_SELLER")
      .forEach((review) => {
        review.status = "SELLER_CONFIRMED";
        review.reviewedAt = now;
        review.reviewNote = "Seller confirmed payment received.";
      });
    pushDealEvent(deal, "SELLER_CONFIRMED_PAYMENT", "SELLER_CONFIRMED_PAYMENT", "Seller marked direct UPI payment as received.", now);
  }

  if (action === "MARK_TRADE_SENT") {
    deal.tradeSentAt = now;
    deal.evidence.push({
      id: `evidence-${Date.now()}-trade`,
      dealId,
      type: "TRADE_PROOF",
      label: "Steam trade sent",
      metadata: "Seller marked the exact asset trade as sent.",
      createdAt: now,
    });
    pushDealEvent(deal, "STEAM_TRADE_SENT", "TRADE_SENT", "Seller sent Steam trade offer for the listed asset.", now);
  }

  if (action === "BUYER_CONFIRM_RECEIVED") {
    deal.tradeAcceptedAt = now;
    deal.finalizationAvailableAt = getFinalizationAvailableAt(now);
    pushDealEvent(deal, "BUYER_CONFIRMED_RECEIPT", "RECEIVED_TRADE_PROTECTED", "Buyer received item. Steam Trade Protection monitoring started.", now);
    pushOperationalAlert(
      {
        audience: "ADMIN",
        entityType: "Deal",
        entityId: deal.id,
        title: "Trade Protection timer started",
        body: `${deal.publicCode} entered the 8-day Steam Trade Protection monitoring window.`,
        severity: "INFO",
        actionHref: `/deal/${deal.id}`,
      },
      now,
    );
  }

  if (action === "FINALIZE") {
    deal.finalizedAt = now;
    const seller = getSellerById(deal.sellerId);
    const listing = getListingById(deal.listingId);
    if (seller) {
      seller.finalizedDeals += 1;
      recalculateDemoSellerTrust(seller.id, "DEAL_FINALIZED", now);
    }
    if (listing) {
      listing.status = "SOLD";
      listing.reservedByDealId = undefined;
      listing.reservationExpiresAt = undefined;
    }
    deal.reservationReleasedAt = now;
    pushDealEvent(deal, "DEAL_FINALIZED", "FINALIZED", "8-day protection buffer expired with no dispute. Seller reputation updated.", now);
  }

  store.deals = [...store.deals];
  return deal;
}

export function submitPaymentProof(dealId: string, proof: PaymentProofSubmission) {
  const store = getDemoStore();
  const deal = getRequiredDeal(dealId);
  const seller = getSellerById(deal.sellerId);
  const now = new Date();
  assertDemoDealReservation(deal);
  assertDealActionAllowed(deal, "UPLOAD_PAYMENT_PROOF", now);

  const normalized = validatePaymentProofInput(proof, deal);
  const duplicate = store.deals.some((candidate) =>
    candidate.evidence.some(
      (evidence) => evidence.type === "PAYMENT_PROOF" && evidence.dealId !== dealId && evidenceMetadataHasUtr(parseEvidenceMetadata(evidence.metadata), normalized.utr),
    ),
  );
  if (duplicate) {
    throw new Error("This UTR/RRN is already attached to another SkinSherpa deal.");
  }
  const duplicateProofFile = store.deals.some((candidate) =>
    candidate.evidence.some(
      (evidence) =>
        evidence.type === "PAYMENT_PROOF" &&
        evidence.dealId !== dealId &&
        evidenceMetadataHasScreenshotSha256(parseEvidenceMetadata(evidence.metadata), normalized.screenshot.sha256),
    ),
  );
  if (duplicateProofFile) {
    throw new Error("This payment proof file is already attached to another SkinSherpa deal.");
  }

  const metadata = buildPaymentProofEvidenceMetadata(normalized);
  deal.paymentProofUploadedAt = now;
  deal.reservationExpiresAt = undefined;
  syncDemoListingReservationDeadline(deal);
  const evidence: Evidence = {
    id: `evidence-${Date.now()}`,
    dealId,
    type: "PAYMENT_PROOF",
    label: "UPI payment proof",
    storageKey: normalized.screenshot.storageKey,
    metadata: JSON.stringify(metadata),
    createdAt: now,
  };
  deal.evidence.push(evidence);
  store.paymentProofReviews.unshift({
    id: `proof-review-${store.paymentProofReviews.length + 1}`,
    dealId,
    evidenceId: evidence.id,
    status: "PENDING_SELLER",
    submittedAt: now,
    createdAt: now,
  });
  pushDealEvent(
    deal,
    "PAYMENT_PROOF_UPLOADED",
    "PAYMENT_PROOF_UPLOADED",
    "Buyer submitted UTR, amount, payer details, and private payment proof for seller confirmation.",
    now,
  );
  pushOperationalAlert(
    {
      audience: "SELLER",
      userId: seller?.userId,
      entityType: "Deal",
      entityId: deal.id,
      title: "Payment proof needs seller confirmation",
      body: `${deal.publicCode} has buyer UTR and private payment proof ready for seller review.`,
      severity: "ACTION",
      actionHref: `/deal/${deal.id}`,
    },
    now,
  );
  return deal;
}

export function rejectPaymentProof(dealId: string, reason: string) {
  const store = getDemoStore();
  const deal = getRequiredDeal(dealId);
  const now = new Date();
  assertDemoDealReservation(deal);
  assertDealActionAllowed(deal, "REJECT_PAYMENT_PROOF", now);

  deal.paymentProofUploadedAt = undefined;
  store.paymentProofReviews
    .filter((review) => review.dealId === dealId && review.status === "PENDING_SELLER")
    .forEach((review) => {
      review.status = "SELLER_REJECTED";
      review.reviewedAt = now;
      review.reviewNote = normalizeReviewReason(reason);
    });
  deal.reservationExpiresAt = undefined;
  syncDemoListingReservationDeadline(deal);
  pushDealEvent(deal, "PAYMENT_PROOF_REJECTED", "PAYMENT_PROOF_REJECTED", `Seller rejected payment proof: ${normalizeReviewReason(reason)}`, now);
  pushOperationalAlert(
    {
      audience: "BUYER",
      userId: deal.buyerId,
      entityType: "Deal",
      entityId: deal.id,
      title: "Payment proof rejected",
      body: `${deal.publicCode} needs a corrected payment proof upload before the seller can continue.`,
      severity: "ACTION",
      actionHref: `/deal/${deal.id}`,
    },
    now,
  );
  store.deals = [...store.deals];
  return deal;
}

export function cancelDeal(
  dealId: string,
  input: { actorUserId?: string; actorRole: DealCancellationActorRole; reason: string; now?: Date },
) {
  const store = getDemoStore();
  const deal = getRequiredDeal(dealId);
  const now = input.now ?? new Date();
  assertDealCancellationAllowed(deal, input.actorRole, input.reason, now);
  const fromStatus = deal.status;
  const reason = input.reason.trim().slice(0, 500);

  deal.cancelledAt = now;
  deal.cancelledByUserId = input.actorUserId;
  deal.cancellationReason = reason;
  deal.reservationExpiresAt = undefined;
  deal.reservationReleasedAt = now;
  pushDealEvent(
    deal,
    input.actorRole === "SYSTEM" ? "DEAL_RESERVATION_EXPIRED" : "DEAL_CANCELLED",
    "CANCELLED",
    getDealCancellationEventNote(input.actorRole, reason),
    now,
  );

  const listing = getListingById(deal.listingId);
  if (listing?.status === "RESERVED" && listing.reservedByDealId === deal.id) {
    const fresh = isListingOwnershipFresh(listing, LISTING_STALE_AFTER_MS, now);
    listing.status = fresh ? "ACTIVE" : "STALE";
    listing.reservedByDealId = undefined;
    listing.reservationExpiresAt = undefined;
    if (!fresh) {
      listing.ownershipVerificationStatus = "STALE";
      listing.ownershipVerificationFailureReason = "Ownership must be refreshed after the deal reservation ended.";
    }
  }

  store.auditLogs.unshift({
    id: `audit-${Date.now()}-${deal.id}-cancelled`,
    actorUserId: input.actorUserId ?? "user-admin",
    action: input.actorRole === "SYSTEM" ? "DEAL_RESERVATION_EXPIRED" : "DEAL_CANCELLED",
    entityType: "Deal",
    entityId: deal.id,
    reason: `${fromStatus} -> CANCELLED: ${reason}`,
    createdAt: now,
  });
  const seller = getSellerById(deal.sellerId);
  for (const alert of [
    { audience: "BUYER" as const, userId: deal.buyerId },
    { audience: "SELLER" as const, userId: seller?.userId },
  ]) {
    pushOperationalAlert({
      ...alert,
      entityType: "Deal",
      entityId: deal.id,
      title: input.actorRole === "SYSTEM" ? "Deal room expired" : "Deal room cancelled",
      body: `${deal.publicCode} released its exact-asset reservation. Reason: ${reason}`,
      severity: "INFO",
      actionHref: `/deal/${deal.id}`,
    }, now);
  }
  return deal;
}

export function runDealExecutionReconciliationJob(now = new Date()) {
  const store = getDemoStore();
  const expirable = store.deals.filter(
    (deal) =>
      ["CREATED", "TERMS_CONFIRMED", "RISK_ACCEPTED"].includes(deal.status) &&
      Boolean(deal.reservationExpiresAt && deal.reservationExpiresAt <= now),
  );
  const expiredDealIds: string[] = [];
  for (const deal of expirable) {
    cancelDeal(deal.id, {
      actorRole: "SYSTEM",
      reason: "Reservation deadline elapsed before payment proof was submitted.",
      now,
    });
    expiredDealIds.push(deal.id);
  }

  let repairedListings = 0;
  for (const listing of store.listings.filter((candidate) => candidate.status === "RESERVED")) {
    const deal = listing.reservedByDealId
      ? store.deals.find((candidate) => candidate.id === listing.reservedByDealId)
      : undefined;
    if (!deal || ["FINALIZED", "CANCELLED"].includes(deal.status)) {
      const fresh = isListingOwnershipFresh(listing, LISTING_STALE_AFTER_MS, now);
      listing.status = fresh ? "ACTIVE" : "STALE";
      listing.reservedByDealId = undefined;
      listing.reservationExpiresAt = undefined;
      repairedListings += 1;
    }
  }

  const inconsistentDealIds = store.deals
    .filter((deal) => !["FINALIZED", "CANCELLED"].includes(deal.status))
    .filter((deal) => {
      const listing = getListingById(deal.listingId);
      return listing?.status !== "RESERVED" || listing.reservedByDealId !== deal.id || deal.expectedAssetId !== listing.item.assetId;
    })
    .map((deal) => deal.id);

  return {
    runAt: now,
    scannedDeals: store.deals.length,
    expiredDeals: expiredDealIds.length,
    expiredDealIds,
    repairedListings,
    inconsistentDealIds,
  };
}

export function submitTradeHandoff(dealId: string, input: TradeHandoffInput) {
  const deal = getRequiredDeal(dealId);
  const now = new Date();
  assertDemoDealReservation(deal);
  assertDealActionAllowed(deal, "MARK_TRADE_SENT", now);
  const handoff = validateTradeHandoffInput(input, deal);
  deal.tradeOfferUrl = handoff.tradeOfferUrl;
  deal.tradeOfferId = handoff.tradeOfferId;
  deal.tradeSubmittedAssetId = handoff.submittedAssetId;
  deal.tradeSentAt = now;
  deal.evidence.push({
    id: `evidence-${Date.now()}-trade`,
    dealId,
    type: "TRADE_PROOF",
    label: "Exact Steam trade offer submitted",
    metadata: JSON.stringify(handoff),
    createdAt: now,
  });
  pushDealEvent(
    deal,
    "STEAM_TRADE_HANDOFF_RECORDED",
    "TRADE_SENT",
    `Seller recorded Steam offer ${handoff.tradeOfferId} for reserved asset ${handoff.submittedAssetId}.`,
    now,
  );
  return deal;
}

export function confirmTradeReceipt(dealId: string, input: TradeReceiptInput) {
  const deal = getRequiredDeal(dealId);
  const listing = getListingById(deal.listingId);
  if (!listing) throw new Error("Listing not found.");
  const now = new Date();
  assertDemoDealReservation(deal);
  assertDealActionAllowed(deal, "BUYER_CONFIRM_RECEIVED", now);
  const receipt = validateTradeReceiptInput(input, deal, listing);
  deal.receivedAssetId = receipt.receivedAssetId;
  deal.tradeAcceptedAt = now;
  deal.finalizationAvailableAt = getFinalizationAvailableAt(now);
  deal.evidence.push({
    id: `evidence-${Date.now()}-receipt`,
    dealId,
    type: "TRADE_PROOF",
    label: "Buyer exact-item receipt",
    metadata: JSON.stringify(receipt),
    createdAt: now,
  });
  pushDealEvent(
    deal,
    "BUYER_CONFIRMED_EXACT_ASSET_RECEIPT",
    "RECEIVED_TRADE_PROTECTED",
    `Buyer matched Steam offer ${receipt.tradeOfferId} to received inventory asset ${receipt.receivedAssetId}.`,
    now,
  );
  pushOperationalAlert({
    audience: "ADMIN",
    entityType: "Deal",
    entityId: deal.id,
    title: "Trade Protection timer started",
    body: `${deal.publicCode} entered the 8-day Steam Trade Protection monitoring window after exact-item receipt.`,
    severity: "INFO",
    actionHref: `/deal/${deal.id}`,
  }, now);
  return deal;
}

export function reportTradeRollback(
  dealId: string,
  input: { actorUserId: string; actorRole: "BUYER" | "SELLER"; reason: string },
) {
  const store = getDemoStore();
  const deal = getRequiredDeal(dealId);
  const seller = getSellerById(deal.sellerId);
  const isActor =
    (input.actorRole === "BUYER" && input.actorUserId === deal.buyerId) ||
    (input.actorRole === "SELLER" && input.actorUserId === seller?.userId);
  if (!isActor) throw new Error("Only a buyer or seller in this deal can report a rollback.");
  if (deal.rollbackReportedAt) return deal;
  if (deal.status !== "RECEIVED_TRADE_PROTECTED") {
    throw new Error("Steam rollback reporting is available only during Trade Protection monitoring.");
  }
  assertDemoDealReservation(deal);
  const reason = input.reason.trim();
  if (reason.length < 12) throw new Error("Describe the observed Steam rollback in at least 12 characters.");
  const now = new Date();
  deal.rollbackReportedAt = now;
  deal.rollbackReportedByUserId = input.actorUserId;
  deal.rollbackReason = reason.slice(0, 500);
  deal.evidence.push({
    id: `evidence-${Date.now()}-rollback`,
    dealId,
    type: "DISPUTE_EVIDENCE",
    label: "Steam Trade Protection rollback report",
    metadata: JSON.stringify({ actorRole: input.actorRole, actorUserId: input.actorUserId, reason: deal.rollbackReason }),
    createdAt: now,
  });
  store.auditLogs.unshift({
    id: `audit-${Date.now()}-${deal.id}-rollback`,
    actorUserId: input.actorUserId,
    action: "TRADE_ROLLBACK_REPORTED",
    entityType: "Deal",
    entityId: deal.id,
    reason: deal.rollbackReason,
    createdAt: now,
  });
  raiseDispute(deal.id, "Steam Trade Protection rollback reported");
  return deal;
}

export function simulateProtectionExpiry(dealId: string) {
  const deal = getRequiredDeal(dealId);
  if (deal.status !== "RECEIVED_TRADE_PROTECTED") {
    throw new Error("Time jump is only available during Trade Protection monitoring.");
  }

  const now = new Date();
  const acceptedAt = new Date(now);
  acceptedAt.setDate(acceptedAt.getDate() - 9);
  deal.tradeAcceptedAt = acceptedAt;
  deal.finalizationAvailableAt = getFinalizationAvailableAt(acceptedAt);
  deal.events.push({
    id: `event-${Date.now()}-jump`,
    dealId,
    type: "TIME_JUMP_SIMULATED",
    fromStatus: deal.status,
    toStatus: deal.status,
    note: "Demo clock advanced beyond the 8-day Trade Protection buffer.",
    createdAt: now,
  });
  return deal;
}

function parseEvidenceMetadata(metadata: string) {
  try {
    return JSON.parse(metadata);
  } catch {
    return metadata;
  }
}

function recordDemoOfferMutation(
  offer: ListingOffer,
  action: string,
  actorUserId: string,
  reason: string,
  notificationKind: OfferNotificationKind,
  actorRole: "BUYER" | "SELLER" | "ADMIN" | "SYSTEM",
  now: Date,
  dealId?: string,
  reviewReason?: string,
) {
  const store = getDemoStore();
  const listing = store.listings.find((candidate) => candidate.id === offer.listingId);
  const seller = store.sellers.find((candidate) => candidate.id === offer.sellerId);
  if (!listing || !seller) throw new Error("Offer notification context is incomplete.");

  store.auditLogs.unshift({
    id: `audit-${Date.now()}-${offer.id}-${action.toLowerCase()}`,
    actorUserId,
    action,
    entityType: "ListingOffer",
    entityId: offer.id,
    reason,
    createdAt: now,
  });
  for (const alert of buildOfferAlerts({
    kind: notificationKind,
    offerId: offer.id,
    itemName: listing.item.marketHashName,
    amountInr: offer.currentAmountInr,
    buyerUserId: offer.buyerId,
    sellerUserId: seller.userId,
    actorRole,
    dealId,
    reviewReason,
  })) {
    pushOperationalAlert(alert, now);
  }
}

function pushOperationalAlert(input: OperationalAlertInput, createdAt = new Date()) {
  const store = getDemoStore();
  const parsed = validateOperationalAlertInput(input);
  const dedupeKey = buildOperationalAlertDedupeKey(parsed);
  const existing = store.operationalAlerts.find(
    (alert) => alert.status === "OPEN" && buildOperationalAlertDedupeKey(alert) === dedupeKey,
  );
  if (existing) return existing;

  const alert: OperationalAlert = {
    id: `alert-${store.operationalAlerts.length + 1}`,
    ...parsed,
    status: "OPEN",
    createdAt,
    deliveries: buildDemoAlertDeliveries(`alert-${store.operationalAlerts.length + 1}`, parsed, createdAt),
  };
  store.operationalAlerts.unshift(alert);
  return alert;
}

function buildDemoAlertDeliveries(alertId: string, alert: Pick<OperationalAlert, "audience" | "userId">, now = new Date()): AlertDelivery[] {
  return buildAlertDeliveryDrafts(alert, now).map((draft, index) => ({
    id: `${alertId}-delivery-${index + 1}`,
    alertId,
    channel: draft.channel,
    destination: draft.destination,
    status: draft.status,
    attemptCount: draft.attemptCount ?? 0,
    lastError: draft.lastError,
    nextAttemptAt: draft.nextAttemptAt,
    sentAt: draft.sentAt,
    createdAt: now,
    updatedAt: now,
  }));
}

export function raiseDispute(dealId: string, category = "Trade reversed during protection period") {
  const store = getDemoStore();
  const deal = getRequiredDeal(dealId);
  const now = new Date();
  assertDealActionAllowed(deal, "RAISE_DISPUTE", now);

  const dispute: Dispute = {
    id: `dispute-${store.disputes.length + 1}`,
    dealId,
    category,
    status: "OPEN",
    summary: "Evidence review needed before any trust or finalization update.",
    createdAt: now,
  };
  deal.dispute = dispute;
  deal.disputedAt = now;
  store.disputes.unshift(dispute);
  pushDealEvent(deal, "DISPUTE_OPENED", "DISPUTED", `Dispute opened: ${category}.`, now);
  pushOperationalAlert(
    {
      audience: "ADMIN",
      entityType: "Dispute",
      entityId: dispute.id,
      title: "Dispute opened",
      body: `${deal.publicCode} is blocked until operations reviews payment proof, trade proof, and timeline evidence.`,
      severity: "RISK",
      actionHref: "/admin",
    },
    now,
  );
  return dispute;
}

export function markDisputeUnderReview(disputeId: string, input: DisputeReviewInput, actorUserId = "user-admin") {
  const store = getDemoStore();
  const dispute = getRequiredDispute(disputeId);
  const review = validateDisputeReview(input);
  const deal = getRequiredDeal(dispute.dealId);
  const now = new Date();

  if (dispute.status === "RESOLVED") {
    throw new Error("Resolved disputes cannot be reopened by this action.");
  }

  dispute.status = "UNDER_REVIEW";
  dispute.summary = `Admin review: ${review.note}`;
  pushDealEvent(deal, "DISPUTE_UNDER_REVIEW", "DISPUTED", `Admin review started: ${review.note}`, now);
  store.auditLogs.unshift({
    id: `audit-${Date.now()}-dispute-review`,
    actorUserId,
    action: "DISPUTE_UNDER_REVIEW",
    entityType: "Dispute",
    entityId: disputeId,
    reason: review.note,
    createdAt: now,
  });
  return dispute;
}

export function resolveDispute(disputeId: string, input: DisputeResolutionInput, actorUserId = "user-admin") {
  const store = getDemoStore();
  const dispute = getRequiredDispute(disputeId);
  const resolution = validateDisputeResolution(input);
  const deal = getRequiredDeal(dispute.dealId);
  const listing = getListingById(deal.listingId);
  const seller = getSellerById(deal.sellerId);
  const now = new Date();

  if (dispute.status === "RESOLVED") {
    throw new Error("Dispute is already resolved.");
  }

  const nextStatus = getDisputeResolutionDealStatus(resolution.outcome, deal);
  dispute.status = "RESOLVED";
  dispute.summary = `Resolved (${getDisputeResolutionOutcomeLabel(resolution.outcome)}): ${resolution.note}`;
  dispute.resolvedAt = now;

  if (resolution.outcome === "RESUME_DEAL") {
    deal.disputedAt = undefined;
  }

  if (resolution.outcome === "SELLER_FAULT" && seller) {
    seller.disputeCount += 1;
    if (deal.rollbackReportedAt) seller.rollbackReports += 1;
    seller.badges = seller.badges.filter((badge) => badge !== "No Recent Disputes");
    if (!seller.badges.includes("Dispute Strike")) seller.badges.push("Dispute Strike");
    recalculateDemoSellerTrust(seller.id, "DISPUTE_RESOLVED", now);
  }

  if (nextStatus === "CANCELLED") {
    deal.reservationExpiresAt = undefined;
    deal.reservationReleasedAt = now;
    deal.cancelledAt = now;
    deal.cancelledByUserId = actorUserId;
    deal.cancellationReason = dispute.summary;
    if (listing?.status === "RESERVED" && listing.reservedByDealId === deal.id) {
      const fresh = isListingOwnershipFresh(listing, LISTING_STALE_AFTER_MS, now);
      listing.status = resolution.outcome === "SELLER_FAULT" ? "FROZEN" : fresh ? "ACTIVE" : "STALE";
      listing.reservedByDealId = undefined;
      listing.reservationExpiresAt = undefined;
    } else if (resolution.outcome === "SELLER_FAULT" && listing?.status === "ACTIVE") {
      listing.status = "FROZEN";
    }
  }

  pushDealEvent(deal, "DISPUTE_RESOLVED", nextStatus, dispute.summary, now);
  store.auditLogs.unshift({
    id: `audit-${Date.now()}-dispute-resolved`,
    actorUserId,
    action: "DISPUTE_RESOLVED",
    entityType: "Dispute",
    entityId: disputeId,
    reason: dispute.summary,
    createdAt: now,
  });
  pushOperationalAlert(
    {
      audience: "ADMIN",
      entityType: "Dispute",
      entityId: dispute.id,
      title: "Dispute resolved",
      body: `${deal.publicCode} resolved as ${getDisputeResolutionOutcomeLabel(resolution.outcome)}.`,
      severity: "INFO",
      actionHref: `/deal/${deal.id}`,
    },
    now,
  );
  return dispute;
}

export function freezeListing(listingId: string, actorUserId = "user-admin") {
  const store = getDemoStore();
  const listing = getListingById(listingId);
  if (!listing) throw new Error("Listing not found.");

  const before = listing.status;
  listing.status = nextListingStatus(listing.status, "FREEZE");
  store.auditLogs.unshift({
    id: `audit-${Date.now()}`,
    actorUserId,
    action: "LISTING_FREEZE",
    entityType: "Listing",
    entityId: listingId,
    reason: `Admin froze listing from ${before}.`,
    createdAt: new Date(),
  });
}

export function banSeller(sellerId: string, actorUserId = "user-admin") {
  const store = getDemoStore();
  const seller = getSellerById(sellerId);
  if (!seller) throw new Error("Seller not found.");

  seller.isBanned = true;
  seller.badges = seller.badges.filter((badge) => badge !== "No Recent Disputes");
  seller.badges.push("Suspended");
  recalculateDemoSellerTrust(seller.id, "SELLER_BANNED");
  store.auditLogs.unshift({
    id: `audit-${Date.now()}`,
    actorUserId,
    action: "SELLER_BANNED",
    entityType: "SellerProfile",
    entityId: sellerId,
    reason: "Manual trust operations action.",
    createdAt: new Date(),
  });
}

export function declareSellerUpi(
  sellerId: string,
  input: { upi: string; upiMasked: string },
  actorUserId = "user-admin",
) {
  const store = getDemoStore();
  const seller = getSellerById(sellerId);
  if (!seller) throw new Error("Seller not found.");
  if (seller.isBanned) throw new Error("A suspended seller cannot update payment identity.");

  seller.upiFull = input.upi;
  seller.upiMasked = input.upiMasked;
  seller.upiStatus = "UPI_DECLARED";
  seller.badges = Array.from(new Set([...seller.badges, "UPI Declared"]));
  recalculateDemoSellerTrust(seller.id, "PAYMENT_IDENTITY_DECLARED");

  store.auditLogs.unshift({
    id: `audit-${Date.now()}-upi`,
    actorUserId,
    action: "SELLER_UPI_DECLARED",
    entityType: "SellerProfile",
    entityId: sellerId,
    reason: `Seller declared payment identity ${input.upiMasked}; declaration is not independent verification.`,
    createdAt: new Date(),
  });
  return seller;
}

export function updateSellerTransactionLimit(
  sellerId: string,
  input: {
    transactionLimitTierOverride: string | null;
    manualMaxSingleDirectP2PInr: number | null;
    manualMaxActiveExposureInr: number | null;
    transactionLimitNote: string | null;
  },
  actorUserId = "user-admin",
) {
  const store = getDemoStore();
  const seller = getSellerById(sellerId);
  if (!seller) throw new Error("Seller not found.");

  const before = {
    transactionLimitTierOverride: seller.transactionLimitTierOverride,
    manualMaxSingleDirectP2PInr: seller.manualMaxSingleDirectP2PInr,
    manualMaxActiveExposureInr: seller.manualMaxActiveExposureInr,
    transactionLimitNote: seller.transactionLimitNote,
  };

  seller.transactionLimitTierOverride = input.transactionLimitTierOverride;
  seller.manualMaxSingleDirectP2PInr = input.manualMaxSingleDirectP2PInr;
  seller.manualMaxActiveExposureInr = input.manualMaxActiveExposureInr;
  seller.transactionLimitNote = input.transactionLimitNote;
  seller.transactionLimitReviewedAt = new Date();
  seller.adminReviewed = true;
  recalculateDemoSellerTrust(seller.id, "LIMIT_REVIEW");

  store.auditLogs.unshift({
    id: `audit-${Date.now()}-limit`,
    actorUserId,
    action: "SELLER_LIMIT_REVIEW",
    entityType: "SellerProfile",
    entityId: sellerId,
    reason: input.transactionLimitNote ?? "Manual transaction limit review.",
    createdAt: new Date(),
  });

  void before;
  return seller;
}

function getRequiredDeal(dealId: string) {
  const deal = getDealById(dealId);
  if (!deal) throw new Error("Deal not found.");
  return deal;
}

function getRequiredDispute(disputeId: string) {
  const dispute = getDemoStore().disputes.find((candidate) => candidate.id === disputeId);
  if (!dispute) throw new Error("Dispute not found.");
  return dispute;
}

function getSellerTransactionExposure(sellerId: string) {
  const store = getDemoStore();
  const activeListingValueInr = store.listings
    .filter((listing) => listing.sellerId === sellerId && listing.status === "ACTIVE")
    .reduce((sum, listing) => sum + listing.askingPriceInr, 0);
  const liveDeals = store.deals.filter((deal) => deal.sellerId === sellerId && !["FINALIZED", "CANCELLED"].includes(deal.status));
  return {
    activeListingValueInr,
    liveDealValueInr: liveDeals.reduce((sum, deal) => sum + deal.agreedPriceInr, 0),
    openDealCount: liveDeals.filter((deal) => deal.status !== "DISPUTED").length,
  };
}

function pushDealEvent(deal: Deal, type: string, toStatus: DealStatus, note: string, now: Date) {
  const fromStatus = deal.status;
  deal.status = toStatus;
  deal.events.push({
    id: `event-${Date.now()}-${deal.events.length}`,
    dealId: deal.id,
    type,
    fromStatus,
    toStatus,
    note,
    createdAt: now,
  });
}

function syncDemoListingReservationDeadline(deal: Deal) {
  const listing = getListingById(deal.listingId);
  if (listing?.reservedByDealId === deal.id && listing.status === "RESERVED") {
    listing.reservationExpiresAt = deal.reservationExpiresAt;
  }
}

function assertDemoDealReservation(deal: Deal) {
  const listing = getListingById(deal.listingId);
  if (
    !listing ||
    listing.status !== "RESERVED" ||
    listing.reservedByDealId !== deal.id ||
    listing.item.assetId !== deal.expectedAssetId
  ) {
    throw new Error("Exact-asset reservation mismatch blocks deal progression.");
  }
}

function normalizeReviewReason(value: string) {
  const trimmed = value.trim();
  if (!trimmed) {
    throw new Error("Enter a reason before rejecting payment proof.");
  }
  return trimmed.slice(0, 240);
}

function getDealStartedAt(deal: Deal) {
  return deal.events[0]?.createdAt ?? new Date(0);
}

function dealRiskInput(listing: Listing, seller: SellerProfile, askingPriceInr: number): DealRiskInput {
  return {
    sellerTrustScore: seller.trustScore,
    askingPriceInr,
    fairLowInr: listing.fairLowInr,
    fairHighInr: listing.fairHighInr,
    liquidityGrade: listing.liquidityGrade,
    paymentIdentityStatus: seller.upiStatus,
    itemComplexity: listing.liquidityGrade === "SPECIALIST" ? "SPECIALIST" : "NORMAL",
    tradeProtectionRisk: "NORMAL",
    scamFlags: seller.rollbackReports > 0 ? ["ROLLBACK_REPORTED"] : [],
    userGoal: "PLAY",
  };
}

function createSeedStore(): DemoStore {
  const now = new Date();
  const minutesAgo = (minutes: number) => new Date(now.getTime() - minutes * 60 * 1000);
  const hoursAgo = (hours: number) => new Date(now.getTime() - hours * 60 * 60 * 1000);
  const daysAgo = (days: number) => new Date(now.getTime() - days * 24 * 60 * 60 * 1000);

  const users: User[] = [
    {
      id: "user-buyer",
      displayName: "Aarav",
      steamId64: "76561199000000001",
      steamProfileUrl: "https://steamcommunity.com/profiles/76561199000000001",
      avatarUrl: "https://avatars.cloudflare.steamstatic.com/9f4b7f4a0f9a_full.jpg",
      role: "BUYER",
    },
    {
      id: "user-seller",
      displayName: "RohanSkins",
      steamId64: "76561199000000002",
      steamProfileUrl: "https://steamcommunity.com/profiles/76561199000000002",
      avatarUrl: "https://avatars.cloudflare.steamstatic.com/7d7a5f4a0f9a_full.jpg",
      role: "SELLER",
    },
    {
      id: "user-admin",
      displayName: "SkinSherpa Ops",
      steamId64: "76561199000000003",
      steamProfileUrl: "https://steamcommunity.com/profiles/76561199000000003",
      avatarUrl: "https://avatars.cloudflare.steamstatic.com/3a2b5f4a0f9a_full.jpg",
      role: "ADMIN",
    },
  ];

  const sellers: SellerProfile[] = [
    {
      id: "seller-rohan",
      userId: "user-seller",
      displayName: "RohanSkins",
      trustTier: "T3_TRUSTED_SELLER",
      trustScore: 82,
      finalizedDeals: 12,
      disputeCount: 0,
      rollbackReports: 0,
      phoneVerified: true,
      upiStatus: "UPI_DECLARED",
      upiMasked: "rohan***@oksbi",
      upiFull: "rohanskins@oksbi",
      badges: ["Steam Connected", "Item Ownership Verified", "Phone Verified", "UPI Declared", "12 Finalized Deals", "No Recent Disputes"],
      isBanned: false,
      adminReviewed: true,
    },
  ];

  const listings: Listing[] = [
    {
      id: "listing-ak-redline",
      sellerId: "seller-rohan",
      item: {
        id: "item-ak-redline",
        assetId: "A-730-884421",
        marketHashName: "AK-47 | Redline (Field-Tested)",
        wear: "Field-Tested",
        floatValue: 0.24,
        stickers: ["Copenhagen 2024", "NAVI"],
        inspectLink: "steam://rungame/730/76561202255233023/+csgo_econ_action_preview%20MdemoA",
        imageUrl: "/skins/ak-redline.svg",
        category: "Rifle",
      },
      askingPriceInr: 8500,
      fairLowInr: 7900,
      fairHighInr: 8800,
      steamReferenceInr: 11200,
      globalCashLowInr: 8700,
      globalCashHighInr: 9400,
      liquidityGrade: "A",
      confidence: "HIGH",
      priceObservedAt: minutesAgo(4),
      priceSourceCount: 3,
      priceObservationCount: 3,
      pricingRationale: ["3 fresh independent observations from 3 sources.", "HIGH confidence based on source diversity, freshness, reliability, and price agreement."],
      status: "ACTIVE",
      ownershipVerifiedAt: minutesAgo(6),
      createdAt: daysAgo(2),
    },
    {
      id: "listing-awp-asiimov",
      sellerId: "seller-rohan",
      item: {
        id: "item-awp-asiimov",
        assetId: "A-730-884422",
        marketHashName: "AWP | Asiimov (Battle-Scarred)",
        wear: "Battle-Scarred",
        floatValue: 0.51,
        stickers: ["FaZe Clan"],
        inspectLink: "steam://rungame/730/76561202255233023/+csgo_econ_action_preview%20MdemoB",
        imageUrl: "/skins/awp-asiimov.svg",
        category: "Sniper Rifle",
      },
      askingPriceInr: 10800,
      fairLowInr: 9300,
      fairHighInr: 10000,
      steamReferenceInr: 12800,
      globalCashLowInr: 10100,
      globalCashHighInr: 10700,
      liquidityGrade: "B",
      confidence: "MEDIUM",
      priceObservedAt: minutesAgo(9),
      priceSourceCount: 3,
      priceObservationCount: 3,
      pricingRationale: ["3 fresh independent observations from 3 sources.", "MEDIUM confidence based on source diversity, freshness, reliability, and price agreement."],
      status: "ACTIVE",
      ownershipVerifiedAt: minutesAgo(11),
      createdAt: daysAgo(1),
    },
    {
      id: "listing-bayonet-doppler",
      sellerId: "seller-rohan",
      item: {
        id: "item-knife-doppler",
        assetId: "A-730-884423",
        marketHashName: "Bayonet | Doppler Phase 2 (Factory New)",
        wear: "Factory New",
        floatValue: 0.018,
        pattern: "Phase 2",
        stickers: [],
        inspectLink: "steam://rungame/730/76561202255233023/+csgo_econ_action_preview%20MdemoC",
        imageUrl: "/skins/bayonet-doppler.svg",
        category: "Knife",
      },
      askingPriceInr: 47200,
      fairLowInr: 43800,
      fairHighInr: 46200,
      steamReferenceInr: 61000,
      globalCashLowInr: 49200,
      globalCashHighInr: 52000,
      liquidityGrade: "SPECIALIST",
      confidence: "LOW",
      priceObservedAt: minutesAgo(16),
      priceSourceCount: 3,
      priceObservationCount: 3,
      pricingRationale: ["3 fresh independent observations from 3 sources.", "LOW confidence because specialist-item pricing needs additional pattern and float evidence."],
      status: "ACTIVE",
      ownershipVerifiedAt: minutesAgo(18),
      createdAt: daysAgo(4),
    },
  ];

  const executionListingSeeds = [
    { source: listings[0], id: "listing-deal-demo", assetId: "A-730-DEAL-DEMO" },
    { source: listings[1], id: "listing-deal-terms", assetId: "A-730-DEAL-TERMS" },
    { source: listings[0], id: "listing-deal-protected", assetId: "A-730-DEAL-PROTECTED" },
    { source: listings[0], id: "listing-deal-finalized", assetId: "A-730-DEAL-FINALIZED" },
  ];
  listings.push(...executionListingSeeds.map(({ source, id, assetId }) => ({
    ...source,
    id,
    item: { ...source.item, id: `item-${assetId}`, assetId },
    status: "ACTIVE" as const,
    createdAt: daysAgo(5),
  })));

  const demoRisk = dealRiskInput(listings[0], sellers[0], listings[0].askingPriceInr);
  const protectedAcceptedAt = daysAgo(2);
  const finalizedAcceptedAt = daysAgo(10);
  const deals: Deal[] = [
    createDealSeed({
      id: "deal-demo-live",
      publicCode: "SS-DEMO",
      listingId: "listing-deal-demo",
      buyerId: "user-buyer",
      sellerId: "seller-rohan",
      agreedPriceInr: 8500,
      status: "CREATED",
      safetyScore: calculateDealSafetyScore(demoRisk),
      verdict: getSherpaVerdict(demoRisk),
      createdAt: minutesAgo(20),
    }),
    createDealSeed({
      id: "deal-terms",
      publicCode: "SS-TERM",
      listingId: "listing-deal-terms",
      buyerId: "user-buyer",
      sellerId: "seller-rohan",
      agreedPriceInr: 10800,
      status: "TERMS_CONFIRMED",
      safetyScore: 71,
      verdict: "NEGOTIATE",
      createdAt: daysAgo(1),
    }),
    createDealSeed({
      id: "deal-protected",
      publicCode: "SS-PROT",
      listingId: "listing-deal-protected",
      buyerId: "user-buyer",
      sellerId: "seller-rohan",
      agreedPriceInr: 8200,
      status: "RECEIVED_TRADE_PROTECTED",
      safetyScore: 84,
      verdict: "FAIR_DEAL",
      createdAt: daysAgo(3),
      tradeAcceptedAt: protectedAcceptedAt,
      finalizationAvailableAt: getFinalizationAvailableAt(protectedAcceptedAt),
    }),
    createDealSeed({
      id: "deal-finalized",
      publicCode: "SS-FIN",
      listingId: "listing-deal-finalized",
      buyerId: "user-buyer",
      sellerId: "seller-rohan",
      agreedPriceInr: 7900,
      status: "FINALIZED",
      safetyScore: 86,
      verdict: "GOOD_DEAL",
      createdAt: daysAgo(12),
      tradeAcceptedAt: finalizedAcceptedAt,
      finalizationAvailableAt: getFinalizationAvailableAt(finalizedAcceptedAt),
      finalizedAt: daysAgo(1),
    }),
  ];
  for (const deal of deals) {
    const listing = listings.find((candidate) => candidate.id === deal.listingId);
    if (!listing) continue;
    if (deal.status === "FINALIZED") {
      listing.status = "SOLD";
      deal.reservationReleasedAt = deal.finalizedAt;
      continue;
    }
    listing.status = "RESERVED";
    listing.reservedByDealId = deal.id;
    deal.reservationExpiresAt = getDealReservationExpiresAt(deal.status, now);
    listing.reservationExpiresAt = deal.reservationExpiresAt;
  }

  const disputes: Dispute[] = [
    {
      id: "dispute-sample",
      dealId: "deal-terms",
      category: "UPI name mismatch",
      status: "UNDER_REVIEW",
      summary: "Buyer reported a mismatch before payment. Deal is paused for manual review.",
      createdAt: daysAgo(1),
    },
  ];

  const paymentProofReviews: PaymentProofReview[] = [];
  const listingOwnershipVerifications: ListingOwnershipVerification[] = listings.map((listing) => ({
    id: `listing-verification-seed-${listing.id}`,
    listingId: listing.id,
    trigger: "LISTING_CREATED",
    status: "VERIFIED",
    source: "mock",
    expectedAssetId: listing.item.assetId,
    observedAssetId: listing.item.assetId,
    checkedAt: listing.ownershipVerifiedAt,
    actorSteamId64: "76561199000000002",
  }));

  const auditLogs: AuditLog[] = [
    {
      id: "audit-seed-1",
      actorUserId: "user-admin",
      action: "SELLER_TIER_REVIEW",
      entityType: "SellerProfile",
      entityId: "seller-rohan",
      reason: "Seeded admin review for trusted seller demo.",
      createdAt: daysAgo(2),
    },
  ];

  const consultationRequests: HighValueConsultationRequest[] = [
    {
      id: "consult-demo-bayonet",
      listingId: "listing-bayonet-doppler",
      sellerId: "seller-rohan",
      requesterRole: "BUYER",
      requesterName: "Aarav",
      contact: "aarav@telegram",
      steamProfileUrl: "https://steamcommunity.com/profiles/76561199000000001",
      itemName: "Bayonet | Doppler Phase 2 (Factory New)",
      estimatedValueInr: 47200,
      serviceType: "REPRESENTATIVE_ASSISTED_ESCROW_CONSULTATION",
      status: "ACCEPTED",
      notes: "Wants representative-assisted high-value trade guidance before paying directly.",
      adminNote: "Representative-assisted session accepted after both parties, exact asset, payment route, release sequence, and custody scope were reviewed.",
      representativeName: "SkinSherpa Ops",
      serviceFeeInr: 999,
      representativeChecklist: [
        "identity_verified",
        "asset_verified",
        "limits_reviewed",
        "payment_route_approved",
        "release_plan_agreed",
        "custody_scope_signed_off",
      ],
      createdAt: daysAgo(1),
    },
  ];

  const representativeTradeSessions: RepresentativeTradeSession[] = [
    {
      id: "session-demo-bayonet",
      consultationRequestId: "consult-demo-bayonet",
      listingId: "listing-bayonet-doppler",
      sellerId: "seller-rohan",
      itemName: "Bayonet | Doppler Phase 2 (Factory New)",
      estimatedValueInr: 47200,
      representativeName: "SkinSherpa Ops",
      serviceFeeInr: 999,
      status: "PARTIES_INVITED",
      completedSteps: ["parties_confirmed", "asset_reverified", "payment_route_locked", "release_sequence_locked", "custody_scope_reconfirmed"],
      paymentRoute: "Buyer pays only through the representative-approved route after final asset recheck.",
      releasePlan: "Representative coordinates payment proof, seller trade offer, buyer receipt, and cancellation evidence in order.",
      adminNote: "Seeded active representative session for the high-value desk demo.",
      openedAt: hoursAgo(18),
      createdAt: hoursAgo(18),
    },
  ];

  const operationalAlertSeeds: Array<Omit<OperationalAlert, "deliveries">> = [
    {
      id: "alert-seed-dispute",
      audience: "ADMIN",
      entityType: "Dispute",
      entityId: "dispute-sample",
      title: "Dispute under review",
      body: "UPI name mismatch needs evidence review before this deal can continue.",
      severity: "RISK",
      status: "OPEN",
      actionHref: "/admin",
      createdAt: daysAgo(1),
    },
    {
      id: "alert-seed-representative-session",
      audience: "REPRESENTATIVE",
      entityType: "RepresentativeTradeSession",
      entityId: "session-demo-bayonet",
      title: "Representative session active",
      body: "Bayonet | Doppler Phase 2 has parties invited and needs session progression.",
      severity: "ACTION",
      status: "OPEN",
      actionHref: "/concierge/session/session-demo-bayonet",
      createdAt: hoursAgo(18),
    },
    {
      id: "alert-seed-seller-payment-proof",
      audience: "SELLER",
      userId: "user-seller",
      entityType: "Deal",
      entityId: "deal-demo-live",
      title: "Payment proof needs seller confirmation",
      body: "SS-DEMO has buyer UTR and private payment proof ready for seller review.",
      severity: "ACTION",
      status: "OPEN",
      actionHref: "/deal/deal-demo-live",
      createdAt: hoursAgo(6),
    },
    {
      id: "alert-seed-buyer-payment-proof",
      audience: "BUYER",
      userId: "user-buyer",
      entityType: "Deal",
      entityId: "deal-terms",
      title: "Payment proof rejected",
      body: "SS-TERMS needs a corrected payment proof upload before the seller can continue.",
      severity: "ACTION",
      status: "OPEN",
      actionHref: "/deal/deal-terms",
      createdAt: hoursAgo(4),
    },
  ];
  const operationalAlerts: OperationalAlert[] = operationalAlertSeeds.map((alert) => ({
    ...alert,
    deliveries: buildDemoAlertDeliveries(alert.id, alert, alert.createdAt),
  }));

  const priceCoverageRequests: PriceCoverageRequest[] = [];
  const initialTrustEvaluation = evaluateSellerTrust(sellers[0], true);
  sellers[0].trustScore = initialTrustEvaluation.score;
  const trustScoreSnapshots: TrustScoreSnapshot[] = [{
    id: "trust-seller-rohan-seed",
    sellerId: sellers[0].id,
    score: initialTrustEvaluation.score,
    modelVersion: initialTrustEvaluation.modelVersion,
    trigger: "BACKFILL",
    reasons: initialTrustEvaluation.reasons,
    inputFingerprint: initialTrustEvaluation.inputFingerprint,
    createdAt: daysAgo(2),
  }];
  const listingShortlist: ListingShortlistEntry[] = [
    {
      id: "shortlist-buyer-redline",
      userId: "user-buyer",
      listingId: "listing-ak-redline",
      askingPriceInrSnapshot: listings[0].askingPriceInr,
      listingStatusSnapshot: listings[0].status,
      ownershipVerificationStatusSnapshot: listings[0].ownershipVerificationStatus ?? "VERIFIED",
      ownershipVerifiedAtSnapshot: listings[0].ownershipVerifiedAt,
      createdAt: daysAgo(1),
      updatedAt: daysAgo(1),
    },
  ];
  const listingOffers: ListingOffer[] = [
    {
      id: "offer-seed-expired",
      listingId: "listing-awp-asiimov",
      buyerId: "user-buyer",
      sellerId: "seller-rohan",
      status: "EXPIRED",
      currentAmountInr: 9_800,
      expiresAt: daysAgo(2),
      createdAt: daysAgo(4),
      updatedAt: daysAgo(2),
      events: [
        {
          id: "offer-event-seed-submitted",
          offerId: "offer-seed-expired",
          actorUserId: "user-buyer",
          actorRole: "BUYER",
          type: "BUYER_SUBMITTED",
          toStatus: "OPEN",
          amountInr: 9_800,
          note: "Seeded negotiation history.",
          createdAt: daysAgo(4),
        },
        {
          id: "offer-event-seed-expired",
          offerId: "offer-seed-expired",
          actorRole: "SYSTEM",
          type: "OFFER_EXPIRED",
          fromStatus: "OPEN",
          toStatus: "EXPIRED",
          createdAt: daysAgo(2),
        },
      ],
    },
  ];
  return { users, sellers, listings, listingShortlist, listingOffers, listingOwnershipVerifications, deals, disputes, paymentProofReviews, auditLogs, operationalAlerts, consultationRequests, representativeTradeSessions, priceCoverageRequests, trustScoreSnapshots };

  function createDealSeed(input: Omit<Deal, "events" | "evidence" | "expectedAssetId"> & { createdAt: Date }): Deal {
    const { createdAt, ...dealInput } = input;
    const listing = listings.find((candidate) => candidate.id === input.listingId);
    if (!listing) throw new Error(`Seed deal ${input.id} references a missing listing.`);
    const events: DealEvent[] = [
      {
        id: `event-${input.id}-created`,
        dealId: input.id,
        type: "DEAL_CREATED",
        toStatus: "CREATED",
        note: "Deal room opened for verified listing.",
        createdAt,
      },
      ...(input.status !== "CREATED"
        ? [
            {
              id: `event-${input.id}-current`,
              dealId: input.id,
              type: `SEEDED_${input.status}`,
              fromStatus: "CREATED" as DealStatus,
              toStatus: input.status,
              note: `Seeded demo deal in ${input.status}.`,
              createdAt,
            },
          ]
        : []),
    ];
    const evidence: Evidence[] =
      input.status === "RECEIVED_TRADE_PROTECTED" || input.status === "FINALIZED"
        ? [
            {
              id: `evidence-${input.id}-payment`,
              dealId: input.id,
              type: "PAYMENT_PROOF",
              label: "UPI UTR captured",
              metadata: "UTR: 612845990123",
              createdAt,
            },
          ]
        : [];

    return {
      ...dealInput,
      expectedAssetId: listing.item.assetId,
      events,
      evidence,
    };
  }
}
