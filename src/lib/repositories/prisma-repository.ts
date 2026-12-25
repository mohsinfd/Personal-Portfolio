import type { Prisma } from "@prisma/client";
import { evaluateTermsConfirmation } from "@/lib/deals/terms";
import type {
  AuditLog,
  ConsultationStatus,
  Deal,
  DealEvent,
  DealStatus,
  Dispute,
  Evidence,
  HighValueConsultationRequest,
  Listing,
  ListingOffer,
  ListingShortlistEntry,
  ListingOwnershipVerification,
  OperationalAlert,
  PaymentProofReview,
  RepresentativeTradeSession,
  SellerProfile,
  TrustScoreSnapshot,
  TrustScoreSnapshotTrigger,
  User,
} from "@/lib/domain";
import { getPrisma } from "@/lib/db";
import { buildAlertDeliveryDrafts } from "@/lib/services/alert-delivery";
import {
  getDisputeResolutionDealStatus,
  getDisputeResolutionOutcomeLabel,
  validateDisputeResolution,
  validateDisputeReview,
} from "@/lib/services/dispute-resolution";
import {
  buildConsultationAuditReason,
  validateHighValueConsultationRequest,
} from "@/lib/services/high-value-consultation";
import {
  validateOperationalAlertInput,
  type OperationalAlertInput,
} from "@/lib/services/operational-alerts";
import { buildTradeProtectionReminderAlerts } from "@/lib/services/trade-protection-reminders";
import {
  getInitialRepresentativeTradeSessionSteps,
  validateRepresentativeTradeSessionUpdate,
} from "@/lib/services/representative-trade-session";
import {
  buildPaymentProofEvidenceMetadata,
  evidenceMetadataHasScreenshotSha256,
  evidenceMetadataHasUtr,
  formatPaymentProofEvidence,
  validatePaymentProofInput,
} from "@/lib/payments/payment-proof";
import { buildRiskRadar, calculateDealSafetyScore, getSherpaVerdict, type DealRiskInput } from "@/lib/risk/scoring";
import { demoRepository } from "@/lib/repositories/demo-repository";
import type { DealAction, DealContext, SkinCheckPricing, SkinSherpaRepository } from "@/lib/repositories/types";
import { decryptSellerUpi } from "@/lib/security/sensitive-data";
import {
  assertDealActionAllowed,
  assertDealCancellationAllowed,
  getDealCancellationEventNote,
  getDealReservationExpiresAt,
  getFinalizationAvailableAt,
} from "@/lib/state-machines/deals";
import { nextListingStatus } from "@/lib/state-machines/listings";
import { canSellerCreateListing, canSellerOpenDeal, evaluateSellerTrust, type SellerTrustReason } from "@/lib/trust/scoring";
import { createDealId, createDealPublicCode } from "@/lib/deals/identifiers";
import {
  estimateObservationFairValue,
  type IndependentPriceObservation,
} from "@/lib/pricing/observation-fair-value";
import {
  PRICE_COVERAGE_RETENTION_MS,
  PRICE_COVERAGE_COOLDOWN_MS,
  normalizePriceCoverageKey,
  validatePriceCoverageMarketHashName,
  type PriceCoverageRequest,
} from "@/lib/pricing/price-coverage";
import {
  DEAL_OWNERSHIP_FRESHNESS_MS,
  LISTING_STALE_AFTER_MS,
  isListingOwnershipFresh,
} from "@/lib/services/listing-ownership-verification";
import {
  buildCheckedMarketHashName,
  evaluateSkinCheck,
  isExactVerifiedListingMatch,
  normalizeSkinCheckInput,
} from "@/lib/services/skin-check-evaluator";
import { buildMarketplace, buildMarketplaceListing, buildMarketplaceSellerSummary } from "@/lib/services/marketplace";
import { evaluateShortlistChange } from "@/lib/services/shortlist-alerts";
import { assertOfferAcceptanceAllowed, getOfferTransition } from "@/lib/offers/state-machine";
import { validateCounterOfferTerms, validateManualReviewReason, validateNewOfferTerms } from "@/lib/offers/validation";
import { buildOfferAlerts, type OfferNotificationKind } from "@/lib/offers/notifications";
import { validateTradeHandoffInput, validateTradeReceiptInput } from "@/lib/deals/trade-handoff";
import { buildDealExecutionIssues } from "@/lib/services/deal-execution-reconciliation";

const dealInclude = {
  buyer: true,
  seller: { include: { user: true } },
  listing: true,
  events: { orderBy: { createdAt: "asc" as const } },
  evidence: { orderBy: { createdAt: "asc" as const } },
  dispute: true,
} satisfies Prisma.DealInclude;

const adminDisputeInclude = {
  deal: { include: dealInclude },
} satisfies Prisma.DisputeInclude;

const operationalAlertInclude = {
  deliveries: { orderBy: { createdAt: "asc" as const } },
} satisfies Prisma.OperationalAlertInclude;

const listingOfferInclude = {
  listing: true,
  buyer: true,
  seller: { include: { user: true } },
  events: { orderBy: { createdAt: "asc" as const } },
} satisfies Prisma.ListingOfferInclude;

type ListingRecord = Prisma.ListingGetPayload<object>;
type ListingOwnershipVerificationRecord = Prisma.ListingOwnershipVerificationGetPayload<object>;
type SellerRecord = Prisma.SellerProfileGetPayload<{ include: { user: true } }>;
type DealRecord = Prisma.DealGetPayload<{ include: typeof dealInclude }>;
type AdminDisputeRecord = Prisma.DisputeGetPayload<{ include: typeof adminDisputeInclude }>;
type AuditRecord = Prisma.AuditLogGetPayload<object>;
type OperationalAlertRecord = Prisma.OperationalAlertGetPayload<{ include: typeof operationalAlertInclude }>;
type AlertDeliveryRecord = Prisma.AlertDeliveryGetPayload<object>;
type ConsultationRecord = Prisma.HighValueConsultationRequestGetPayload<object>;
type RepresentativeTradeSessionRecord = Prisma.RepresentativeTradeSessionGetPayload<object>;
type TrustScoreSnapshotRecord = Prisma.TrustScoreSnapshotGetPayload<object>;
type ListingOfferRecord = Prisma.ListingOfferGetPayload<{ include: typeof listingOfferInclude }>;

const adminPaymentProofReviewInclude = {
  deal: { include: dealInclude },
  evidence: true,
} satisfies Prisma.PaymentProofReviewInclude;

type AdminPaymentProofReviewRecord = Prisma.PaymentProofReviewGetPayload<{ include: typeof adminPaymentProofReviewInclude }>;

export const prismaRepository: SkinSherpaRepository = {
  async getActiveListings() {
    const listings = await getPrisma().listing.findMany({
      where: {
        status: "ACTIVE",
        ownershipVerificationStatus: "VERIFIED",
        ownershipVerifiedAt: { gte: new Date(Date.now() - LISTING_STALE_AFTER_MS) },
      },
      orderBy: { createdAt: "desc" },
    });
    return listings.map(mapListingWithStaleness);
  },

  async getMarketplace(query = {}, session) {
    const prisma = getPrisma();
    const [listingRecords, sellerRecords, user] = await Promise.all([
      prisma.listing.findMany({ orderBy: { createdAt: "desc" } }),
      prisma.sellerProfile.findMany({ include: { user: true } }),
      session ? prisma.user.findUnique({ where: { steamId64: session.steamId64 } }) : Promise.resolve(null),
    ]);
    const shortlist = user
      ? await prisma.listingShortlist.findMany({ where: { userId: user.id }, select: { listingId: true } })
      : [];
    return buildMarketplace(
      listingRecords.map(mapListingWithStaleness),
      sellerRecords.map(mapSeller),
      new Set(shortlist.map((entry) => entry.listingId)),
      query,
    );
  },

  async getShortlistForSession(session) {
    const user = await getPrisma().user.findUnique({ where: { steamId64: session.steamId64 } });
    if (!user) return [];
    const entries = await getPrisma().listingShortlist.findMany({
      where: { userId: user.id },
      include: { listing: { include: { seller: { include: { user: true } } } } },
      orderBy: { createdAt: "desc" },
    });
    return entries.map((entry) =>
      buildMarketplaceListing(mapListingWithStaleness(entry.listing), mapSeller(entry.listing.seller), true),
    );
  },

  async setListingShortlisted(listingId, session, shortlisted) {
    const prisma = getPrisma();
    const listing = await prisma.listing.findUnique({
      where: { id: listingId },
      include: { seller: { include: { user: true } } },
    });
    if (!listing) throw new Error("Listing not found.");
    if (listing.seller.user.steamId64 === session.steamId64) throw new Error("You cannot shortlist your own listing.");

    const user = await prisma.user.upsert({
      where: { steamId64: session.steamId64 },
      create: {
        displayName: session.displayName,
        role: session.role,
        steamId64: session.steamId64,
        steamProfileUrl: session.profileUrl,
      },
      update: {
        displayName: session.displayName,
        steamProfileUrl: session.profileUrl,
      },
    });
    if (!shortlisted) {
      await prisma.listingShortlist.deleteMany({ where: { userId: user.id, listingId } });
      return false;
    }

    await prisma.listingShortlist.upsert({
      where: { userId_listingId: { userId: user.id, listingId } },
      create: {
        userId: user.id,
        listingId,
        askingPriceInrSnapshot: listing.askingPriceInr,
        listingStatusSnapshot: listing.status,
        ownershipVerificationStatusSnapshot: listing.ownershipVerificationStatus,
        ownershipVerifiedAtSnapshot: listing.ownershipVerifiedAt,
      },
      update: {},
    });
    return true;
  },

  async runShortlistAlertJob(now = new Date()) {
    const prisma = getPrisma();
    const entries = await prisma.listingShortlist.findMany({ include: { listing: true } });
    let createdAlerts = 0;
    let unchangedEntries = 0;

    for (const entry of entries) {
      const domainEntry: ListingShortlistEntry = {
        id: entry.id,
        userId: entry.userId,
        listingId: entry.listingId,
        askingPriceInrSnapshot: entry.askingPriceInrSnapshot,
        listingStatusSnapshot: entry.listingStatusSnapshot,
        ownershipVerificationStatusSnapshot: entry.ownershipVerificationStatusSnapshot,
        ownershipVerifiedAtSnapshot: entry.ownershipVerifiedAtSnapshot,
        lastAlertFingerprint: entry.lastAlertFingerprint ?? undefined,
        createdAt: entry.createdAt,
        updatedAt: entry.updatedAt,
      };
      const evaluation = evaluateShortlistChange(domainEntry, mapListingWithStaleness(entry.listing, now), entry.userId);
      await prisma.$transaction(async (tx) => {
        if (evaluation.alert) {
          await createOperationalAlertIfMissing(tx, evaluation.alert);
          createdAlerts += 1;
        } else {
          unchangedEntries += 1;
        }
        await tx.listingShortlist.update({
          where: { id: entry.id },
          data: {
            ...evaluation.nextSnapshot,
            lastAlertFingerprint: evaluation.fingerprint ?? entry.lastAlertFingerprint,
          },
        });
      });
    }

    return { runAt: now, scannedEntries: entries.length, createdAlerts, unchangedEntries };
  },

  async getOfferContext(id) {
    const record = await getPrisma().listingOffer.findUnique({ where: { id }, include: listingOfferInclude });
    return record ? mapOfferContext(record) : undefined;
  },

  async getOffersForSession(session) {
    const prisma = getPrisma();
    const user = await prisma.user.findUnique({ where: { steamId64: session.steamId64 }, include: { sellerProfile: true } });
    if (!user) return [];
    const records = await prisma.listingOffer.findMany({
      where: { OR: [{ buyerId: user.id }, ...(user.sellerProfile ? [{ sellerId: user.sellerProfile.id }] : [])] },
      include: listingOfferInclude,
      orderBy: { updatedAt: "desc" },
      take: 50,
    });
    return records.map(mapOfferContext);
  },

  async createListingOffer(listingId, buyerId, input) {
    const prisma = getPrisma();
    try {
      return await prisma.$transaction(async (tx) => {
        const [listing, buyer] = await Promise.all([
          tx.listing.findUnique({ where: { id: listingId }, include: { seller: { include: { user: true } } } }),
          tx.user.findUnique({ where: { id: buyerId } }),
        ]);
        if (!listing) throw new Error("Listing not found.");
        if (!buyer) throw new Error("Buyer not found.");
        if (listing.seller.userId === buyer.id) throw new Error("You cannot make an offer on your own listing.");
        const duplicate = await tx.listingOffer.findFirst({
          where: { listingId, buyerId, status: { in: ["OPEN", "AWAITING_BUYER", "MANUAL_REVIEW"] } },
        });
        if (duplicate) throw new Error("An active offer thread already exists for this listing.");
        const now = new Date();
        const terms = validateNewOfferTerms(input, mapListingWithStaleness(listing, now), now);
        const record = await tx.listingOffer.create({
          data: {
            listingId,
            buyerId,
            sellerId: listing.sellerId,
            currentAmountInr: terms.amountInr,
            expiresAt: terms.expiresAt,
            events: {
              create: {
                actorUserId: buyerId,
                actorRole: "BUYER",
                type: "BUYER_SUBMITTED",
                toStatus: "OPEN",
                amountInr: terms.amountInr,
                note: terms.note,
              },
            },
          },
          include: listingOfferInclude,
        });
        await tx.auditLog.create({
          data: {
            actorUserId: buyerId,
            action: "OFFER_SUBMITTED",
            entityType: "ListingOffer",
            entityId: record.id,
            afterJson: { status: record.status, amountInr: record.currentAmountInr, expiresAt: record.expiresAt },
            reason: "Buyer submitted an offer.",
          },
        });
        await createOfferAlerts(tx, record, "SUBMITTED", { actorRole: "BUYER" });
        return mapListingOffer(record);
      });
    } catch (error) {
      if (isPrismaUniqueConstraintError(error)) {
        throw new Error("An active offer thread already exists for this listing.");
      }
      throw error;
    }
  },

  async counterListingOffer(offerId, actorUserId, input) {
    return getPrisma().$transaction(async (tx) => {
      let record = await tx.listingOffer.findUnique({ where: { id: offerId }, include: listingOfferInclude });
      if (!record) throw new Error("Offer not found.");
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${record.listingId}))`;
      record = await tx.listingOffer.findUnique({ where: { id: offerId }, include: listingOfferInclude });
      if (!record) throw new Error("Offer not found.");
      if (record.seller.userId !== actorUserId) throw new Error("Only the listing seller can counter this offer.");
      const now = new Date();
      const offer = mapListingOffer(record);
      const transition = getOfferTransition(offer, "SELLER_COUNTER", "SELLER", now);
      const terms = validateCounterOfferTerms(input, mapListingWithStaleness(record.listing, now), offer.currentAmountInr, now);
      const updated = await tx.listingOffer.update({
        where: { id: offerId },
        data: {
          status: transition.status,
          currentAmountInr: terms.amountInr,
          expiresAt: terms.expiresAt,
          events: { create: {
            actorUserId,
            actorRole: "SELLER",
            type: transition.eventType,
            fromStatus: record.status,
            toStatus: transition.status,
            amountInr: terms.amountInr,
            note: terms.note,
          } },
        },
        include: listingOfferInclude,
      });
      await tx.auditLog.create({
        data: {
          actorUserId,
          action: "OFFER_COUNTERED",
          entityType: "ListingOffer",
          entityId: offerId,
          beforeJson: { status: record.status, amountInr: record.currentAmountInr },
          afterJson: { status: updated.status, amountInr: updated.currentAmountInr, expiresAt: updated.expiresAt },
          reason: "Seller submitted a counteroffer.",
        },
      });
      await createOfferAlerts(tx, updated, "COUNTERED", { actorRole: "SELLER" });
      return mapListingOffer(updated);
    });
  },

  async transitionListingOffer(offerId, actorUserId, action) {
    return getPrisma().$transaction(async (tx) => {
      let record = await tx.listingOffer.findUnique({ where: { id: offerId }, include: listingOfferInclude });
      if (!record) throw new Error("Offer not found.");
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${record.listingId}))`;
      record = await tx.listingOffer.findUnique({ where: { id: offerId }, include: listingOfferInclude });
      if (!record) throw new Error("Offer not found.");
      const actorRole = actorUserId === record.buyerId ? "BUYER" : actorUserId === record.seller.userId ? "SELLER" : undefined;
      if (!actorRole) throw new Error("You are not part of this offer.");
      const now = new Date();
      const transition = getOfferTransition(mapListingOffer(record), action, actorRole, now);
      const updated = await tx.listingOffer.update({
        where: { id: offerId },
        data: {
          status: transition.status,
          events: { create: {
            actorUserId,
            actorRole,
            type: transition.eventType,
            fromStatus: record.status,
            toStatus: transition.status,
          } },
        },
        include: listingOfferInclude,
      });
      const notificationKind = action === "BUYER_WITHDRAW" ? "WITHDRAWN" : "REJECTED";
      await tx.auditLog.create({
        data: {
          actorUserId,
          action: transition.eventType,
          entityType: "ListingOffer",
          entityId: offerId,
          beforeJson: { status: record.status, amountInr: record.currentAmountInr },
          afterJson: { status: updated.status, amountInr: updated.currentAmountInr },
          reason: `Offer moved from ${record.status} to ${updated.status}.`,
        },
      });
      await createOfferAlerts(tx, updated, notificationKind, { actorRole });
      return mapListingOffer(updated);
    });
  },

  async acceptListingOffer(offerId, actorUserId) {
    const prisma = getPrisma();
    try {
      return await prisma.$transaction(async (tx) => {
        let record = await tx.listingOffer.findUnique({ where: { id: offerId }, include: listingOfferInclude });
        if (!record) throw new Error("Offer not found.");
        await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${record.listingId}))`;
        record = await tx.listingOffer.findUnique({ where: { id: offerId }, include: listingOfferInclude });
        if (!record) throw new Error("Offer not found.");
        if (record.status === "CONVERTED" && record.dealId) {
          const deal = await tx.deal.findUnique({ where: { id: record.dealId }, include: dealInclude });
          if (!deal) throw new Error("Converted offer deal was not found.");
          return { offer: mapListingOffer(record), outcome: "DEAL_CREATED" as const, deal: mapDeal(deal) };
        }
        if (record.status === "MANUAL_REVIEW") {
          return {
            offer: mapListingOffer(record),
            outcome: "MANUAL_REVIEW" as const,
            reason: "Transaction policy review is pending.",
          };
        }

        const actorRole = actorUserId === record.buyerId ? "BUYER" : actorUserId === record.seller.userId ? "SELLER" : undefined;
        if (!actorRole) throw new Error("You are not part of this offer.");
        const now = new Date();
        const offer = mapListingOffer(record);
        assertOfferAcceptanceAllowed(offer, actorRole, now);
        const listing = mapListingWithStaleness(record.listing, now);
        if (listing.status !== "ACTIVE") throw new Error("Listing is not available.");
        if (!isListingOwnershipFresh(listing, DEAL_OWNERSHIP_FRESHNESS_MS, now)) {
          throw new Error("Listing ownership must be verified within 30 minutes before accepting an offer.");
        }
        const seller = mapSeller(record.seller);
        if (seller.isBanned) throw new Error("Banned seller cannot transact.");

        const activeDeal = await tx.deal.findFirst({
          where: { listingId: record.listingId, status: { notIn: ["FINALIZED", "CANCELLED"] } },
          select: { id: true },
        });
        if (activeDeal) throw new Error("This listing already has an active deal room.");

        const canOpenDeal = canSellerOpenDeal(
          seller,
          record.currentAmountInr,
          await getSellerTransactionExposure(seller.id, tx),
        );
        if (!canOpenDeal.allowed) {
          const changed = await tx.listingOffer.updateMany({
            where: { id: offerId, status: record.status },
            data: { status: "MANUAL_REVIEW", acceptedAt: now },
          });
          if (changed.count !== 1) throw new Error("Offer changed while it was being accepted. Refresh and try again.");
          await tx.listingOfferEvent.create({
            data: {
              offerId,
              actorUserId,
              actorRole,
              type: "OFFER_ACCEPTED_FOR_REVIEW",
              fromStatus: record.status,
              toStatus: "MANUAL_REVIEW",
              amountInr: record.currentAmountInr,
              note: canOpenDeal.reason,
            },
          });
          await tx.auditLog.create({
            data: {
              actorUserId,
              action: "OFFER_ROUTED_TO_MANUAL_REVIEW",
              entityType: "ListingOffer",
              entityId: offerId,
              beforeJson: { status: record.status, amountInr: record.currentAmountInr },
              afterJson: { status: "MANUAL_REVIEW", amountInr: record.currentAmountInr },
              reason: canOpenDeal.reason,
            },
          });
          await createOfferAlerts(tx, record, "MANUAL_REVIEW", { actorRole, reviewReason: canOpenDeal.reason });
          const updated = await tx.listingOffer.findUniqueOrThrow({ where: { id: offerId }, include: listingOfferInclude });
          return { offer: mapListingOffer(updated), outcome: "MANUAL_REVIEW" as const, reason: canOpenDeal.reason };
        }

        const riskInput = dealRiskInput(listing, seller, record.currentAmountInr);
        const dealId = createDealId();
        const reservationExpiresAt = getDealReservationExpiresAt("CREATED", now);
        await reservePrismaListingForDeal(tx, record.listing, dealId, reservationExpiresAt, actorUserId, offerId);
        const deal = await tx.deal.create({
          data: {
            id: dealId,
            publicCode: createDealPublicCode(),
            listingId: record.listingId,
            buyerId: record.buyerId,
            sellerId: record.sellerId,
            agreedPriceInr: record.currentAmountInr,
            expectedAssetId: record.listing.assetId,
            reservationExpiresAt,
            status: "CREATED",
            safetyScore: calculateDealSafetyScore(riskInput),
            verdict: getSherpaVerdict(riskInput),
            events: {
              create: {
                type: "DEAL_CREATED_FROM_OFFER",
                toStatus: "CREATED",
                note: `Offer ${offerId} accepted after exact-asset and transaction-limit checks.`,
              },
            },
          },
          include: dealInclude,
        });
        const changed = await tx.listingOffer.updateMany({
          where: { id: offerId, status: record.status },
          data: { status: "CONVERTED", dealId: deal.id, acceptedAt: now },
        });
        if (changed.count !== 1) throw new Error("Offer changed while it was being accepted. Refresh and try again.");
        await tx.listingOfferEvent.create({
          data: {
            offerId,
            actorUserId,
            actorRole,
            type: "OFFER_ACCEPTED_AND_CONVERTED",
            fromStatus: record.status,
            toStatus: "CONVERTED",
            amountInr: record.currentAmountInr,
            note: `Created deal ${deal.publicCode}.`,
          },
        });
        await tx.auditLog.create({
          data: {
            actorUserId,
            action: "OFFER_CONVERTED_TO_DEAL",
            entityType: "ListingOffer",
            entityId: offerId,
            beforeJson: { status: record.status, amountInr: record.currentAmountInr },
            afterJson: { status: "CONVERTED", dealId: deal.id, amountInr: record.currentAmountInr },
            reason: `Created ${deal.publicCode} at the negotiated price.`,
          },
        });
        await createOfferAlerts(tx, record, "CONVERTED", { actorRole, dealId: deal.id });
        const updated = await tx.listingOffer.findUniqueOrThrow({ where: { id: offerId }, include: listingOfferInclude });
        return { offer: mapListingOffer(updated), outcome: "DEAL_CREATED" as const, deal: mapDeal(deal) };
      });
    } catch (error) {
      if (!isPrismaUniqueConstraintError(error)) throw error;
      const current = await prisma.listingOffer.findUnique({ where: { id: offerId }, include: listingOfferInclude });
      if (current?.status === "CONVERTED" && current.dealId) {
        const deal = await prisma.deal.findUnique({ where: { id: current.dealId }, include: dealInclude });
        if (deal) return { offer: mapListingOffer(current), outcome: "DEAL_CREATED" as const, deal: mapDeal(deal) };
      }
      throw new Error("This listing already has an active deal room.");
    }
  },

  async resolveManualReviewOffer(offerId, actorUserId, outcome, reason) {
    const prisma = getPrisma();
    const reviewReason = validateManualReviewReason(reason);
    try {
      return await prisma.$transaction(async (tx) => {
        const actor = await tx.user.findUnique({ where: { id: actorUserId } });
        if (!actor || actor.role !== "ADMIN") throw new Error("Admin access required.");
        let record = await tx.listingOffer.findUnique({ where: { id: offerId }, include: listingOfferInclude });
        if (!record) throw new Error("Offer not found.");
        await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${record.listingId}))`;
        record = await tx.listingOffer.findUnique({ where: { id: offerId }, include: listingOfferInclude });
        if (!record) throw new Error("Offer not found.");

        if (outcome === "REJECT") {
          if (record.status === "REJECTED") return { offer: mapListingOffer(record), outcome: "REJECTED" as const };
          if (record.status !== "MANUAL_REVIEW") throw new Error("Only an offer in manual review can be rejected.");
          const changed = await tx.listingOffer.updateMany({
            where: { id: offerId, status: "MANUAL_REVIEW" },
            data: { status: "REJECTED" },
          });
          if (changed.count !== 1) throw new Error("Offer changed during review. Refresh and try again.");
          await tx.listingOfferEvent.create({
            data: {
              offerId,
              actorUserId,
              actorRole: "ADMIN",
              type: "ADMIN_REJECTED_REVIEW",
              fromStatus: "MANUAL_REVIEW",
              toStatus: "REJECTED",
              amountInr: record.currentAmountInr,
              note: reviewReason,
            },
          });
          await tx.auditLog.create({
            data: {
              actorUserId,
              action: "OFFER_REVIEW_REJECTED",
              entityType: "ListingOffer",
              entityId: offerId,
              beforeJson: { status: "MANUAL_REVIEW", amountInr: record.currentAmountInr },
              afterJson: { status: "REJECTED", amountInr: record.currentAmountInr },
              reason: reviewReason,
            },
          });
          await createOfferAlerts(tx, record, "MANUAL_REJECTED", { actorRole: "ADMIN", reviewReason });
          const updated = await tx.listingOffer.findUniqueOrThrow({ where: { id: offerId }, include: listingOfferInclude });
          return { offer: mapListingOffer(updated), outcome: "REJECTED" as const };
        }

        if (record.status === "CONVERTED" && record.dealId) {
          const deal = await tx.deal.findUnique({ where: { id: record.dealId }, include: dealInclude });
          if (!deal) throw new Error("Converted offer deal was not found.");
          return { offer: mapListingOffer(record), outcome: "DEAL_CREATED" as const, deal: mapDeal(deal) };
        }
        if (record.status !== "MANUAL_REVIEW") throw new Error("Only an offer in manual review can be approved.");

        const now = new Date();
        const listing = mapListingWithStaleness(record.listing, now);
        if (listing.status !== "ACTIVE") throw new Error("Listing is not available.");
        if (!isListingOwnershipFresh(listing, DEAL_OWNERSHIP_FRESHNESS_MS, now)) {
          throw new Error("Listing ownership must be verified within 30 minutes before review approval.");
        }
        const seller = mapSeller(record.seller);
        if (seller.isBanned) throw new Error("Banned seller cannot transact.");
        const canOpenDeal = canSellerOpenDeal(
          seller,
          record.currentAmountInr,
          await getSellerTransactionExposure(seller.id, tx),
        );
        if (!canOpenDeal.allowed) {
          throw new Error(`Review approval blocked: ${canOpenDeal.reason} Apply a reviewed seller limit before approving.`);
        }
        const activeDeal = await tx.deal.findFirst({
          where: { listingId: record.listingId, status: { notIn: ["FINALIZED", "CANCELLED"] } },
          select: { id: true },
        });
        if (activeDeal) throw new Error("This listing already has an active deal room.");

        const riskInput = dealRiskInput(listing, seller, record.currentAmountInr);
        const dealId = createDealId();
        const reservationExpiresAt = getDealReservationExpiresAt("CREATED", now);
        await reservePrismaListingForDeal(tx, record.listing, dealId, reservationExpiresAt, actorUserId, offerId);
        const deal = await tx.deal.create({
          data: {
            id: dealId,
            publicCode: createDealPublicCode(),
            listingId: record.listingId,
            buyerId: record.buyerId,
            sellerId: record.sellerId,
            agreedPriceInr: record.currentAmountInr,
            expectedAssetId: record.listing.assetId,
            reservationExpiresAt,
            status: "CREATED",
            safetyScore: calculateDealSafetyScore(riskInput),
            verdict: getSherpaVerdict(riskInput),
            events: {
              create: {
                type: "DEAL_CREATED_FROM_REVIEWED_OFFER",
                toStatus: "CREATED",
                note: `Admin approved offer ${offerId}: ${reviewReason}`,
              },
            },
          },
          include: dealInclude,
        });
        const changed = await tx.listingOffer.updateMany({
          where: { id: offerId, status: "MANUAL_REVIEW" },
          data: { status: "CONVERTED", dealId: deal.id },
        });
        if (changed.count !== 1) throw new Error("Offer changed during review. Refresh and try again.");
        await tx.listingOfferEvent.create({
          data: {
            offerId,
            actorUserId,
            actorRole: "ADMIN",
            type: "ADMIN_APPROVED_AND_CONVERTED",
            fromStatus: "MANUAL_REVIEW",
            toStatus: "CONVERTED",
            amountInr: record.currentAmountInr,
            note: reviewReason,
          },
        });
        await tx.auditLog.create({
          data: {
            actorUserId,
            action: "OFFER_REVIEW_APPROVED",
            entityType: "ListingOffer",
            entityId: offerId,
            beforeJson: { status: "MANUAL_REVIEW", amountInr: record.currentAmountInr },
            afterJson: { status: "CONVERTED", dealId: deal.id, amountInr: record.currentAmountInr },
            reason: reviewReason,
          },
        });
        await createOfferAlerts(tx, record, "CONVERTED", { actorRole: "ADMIN", dealId: deal.id });
        const updated = await tx.listingOffer.findUniqueOrThrow({ where: { id: offerId }, include: listingOfferInclude });
        return { offer: mapListingOffer(updated), outcome: "DEAL_CREATED" as const, deal: mapDeal(deal) };
      });
    } catch (error) {
      if (!isPrismaUniqueConstraintError(error)) throw error;
      throw new Error("This listing already has an active deal room.");
    }
  },

  async runOfferExpiryJob(now = new Date()) {
    const prisma = getPrisma();
    const candidates = await prisma.listingOffer.findMany({
      where: { status: { in: ["OPEN", "AWAITING_BUYER"] }, expiresAt: { lte: now } },
      include: listingOfferInclude,
      orderBy: { expiresAt: "asc" },
      take: 250,
    });
    const expiredOfferIds: string[] = [];
    for (const record of candidates) {
      const expired = await prisma.$transaction(async (tx) => {
        const changed = await tx.listingOffer.updateMany({
          where: { id: record.id, status: record.status, expiresAt: { lte: now } },
          data: { status: "EXPIRED" },
        });
        if (changed.count !== 1) return false;
        await tx.listingOfferEvent.create({
          data: {
            offerId: record.id,
            actorRole: "SYSTEM",
            type: "OFFER_EXPIRED",
            fromStatus: record.status,
            toStatus: "EXPIRED",
          },
        });
        await tx.auditLog.create({
          data: {
            action: "OFFER_EXPIRED",
            entityType: "ListingOffer",
            entityId: record.id,
            beforeJson: { status: record.status },
            afterJson: { status: "EXPIRED" },
            reason: "Offer expiry window elapsed.",
          },
        });
        await createOfferAlerts(tx, record, "EXPIRED", { actorRole: "SYSTEM" });
        return true;
      });
      if (expired) expiredOfferIds.push(record.id);
    }
    return {
      runAt: now,
      scannedOffers: candidates.length,
      expiredOffers: expiredOfferIds.length,
      expiredOfferIds,
    };
  },

  async getListingById(id) {
    const listing = await getPrisma().listing.findUnique({ where: { id } });
    return listing ? mapListingWithStaleness(listing) : undefined;
  },

  async getSellerById(id) {
    const seller = await getPrisma().sellerProfile.findUnique({
      where: { id },
      include: { user: true },
    });
    return seller ? mapSeller(seller) : undefined;
  },

  async getSellerBySteamId(steamId64) {
    const seller = await getPrisma().sellerProfile.findFirst({
      where: { user: { steamId64 } },
      include: { user: true },
    });
    return seller ? mapSeller(seller) : undefined;
  },

  async getListingsForSeller(sellerId) {
    const listings = await getPrisma().listing.findMany({
      where: { sellerId },
      orderBy: { createdAt: "desc" },
    });
    return listings.map(mapListingWithStaleness);
  },

  async getTrustScoreSnapshots(sellerId, limit = 12) {
    const snapshots = await getPrisma().trustScoreSnapshot.findMany({
      where: { sellerId },
      orderBy: { createdAt: "desc" },
      take: Math.max(1, Math.min(limit, 50)),
    });
    return snapshots.map(mapTrustScoreSnapshot);
  },

  async getDealContext(id) {
    const deal = await getPrisma().deal.findUnique({ where: { id }, include: dealInclude });
    if (!deal) return undefined;

    return mapDealContext(deal);
  },

  async getUserDashboard(session) {
    const prisma = getPrisma();
    const userRecord = await prisma.user.findUnique({ where: { steamId64: session.steamId64 } });
    const sellerRecord = userRecord
      ? await prisma.sellerProfile.findUnique({
          where: { userId: userRecord.id },
          include: { user: true },
        })
      : null;

    const [listings, dealRecords, alerts, shortlist, offers] = await Promise.all([
      sellerRecord
        ? prisma.listing.findMany({
            where: { sellerId: sellerRecord.id },
            orderBy: { createdAt: "desc" },
          })
        : Promise.resolve([]),
      userRecord
        ? prisma.deal.findMany({
            where: {
              OR: [{ buyerId: userRecord.id }, ...(sellerRecord ? [{ sellerId: sellerRecord.id }] : [])],
            },
            include: dealInclude,
            orderBy: { createdAt: "desc" },
            take: 25,
          })
        : Promise.resolve([]),
      this.getOperationalAlertsForSession(session),
      this.getShortlistForSession(session),
      this.getOffersForSession(session),
    ]);

    return {
      user: userRecord ? mapUser(userRecord) : undefined,
      seller: sellerRecord ? mapSeller(sellerRecord) : undefined,
      listings: listings.map(mapListingWithStaleness),
      dealContexts: dealRecords.map(mapDealContext),
      alerts,
      shortlist,
      offers,
    };
  },

  async getDemoDeal() {
    const deal =
      (await getPrisma().deal.findUnique({ where: { id: "deal-demo-live" }, include: dealInclude })) ??
      (await getPrisma().deal.findFirst({ orderBy: { createdAt: "asc" }, include: dealInclude }));

    if (!deal) return demoRepository.getDemoDeal();
    return mapDeal(deal);
  },

  async getAdminOverview() {
    const prisma = getPrisma();
    const [activeUsers, activeSellers, activeListings, liveDealRooms, protectionDeals, openDisputes, sellers, highRiskListings, auditLogCount] =
      await Promise.all([
        prisma.user.count(),
        prisma.sellerProfile.count({ where: { isBanned: false } }),
        prisma.listing.count({ where: { status: "ACTIVE" } }),
        prisma.deal.count({ where: { status: { notIn: ["FINALIZED", "CANCELLED"] } } }),
        prisma.deal.count({ where: { status: "RECEIVED_TRADE_PROTECTED" } }),
        prisma.dispute.count({ where: { status: { not: "RESOLVED" } } }),
        prisma.sellerProfile.findMany({ select: { rollbackReports: true } }),
        prisma.listing.count({
          where: {
            status: "ACTIVE",
            askingPriceInr: { gt: 0 },
          },
        }),
        prisma.auditLog.count(),
      ]);

    return {
      activeUsers,
      activeSellers,
      activeListings,
      liveDealRooms,
      protectionDeals,
      openDisputes,
      rollbackReports: sellers.reduce((sum, seller) => sum + seller.rollbackReports, 0),
      highRiskListings,
      auditLogCount,
    };
  },

  async getAdminSnapshot() {
    const prisma = getPrisma();
    const [overview, listings, sellers, disputes, paymentProofReviews, operationalAlerts, manualReviewOffers, consultationRequests, representativeTradeSessions, auditLogs, listingOwnershipVerifications, trustScoreSnapshots, executionDeals] = await Promise.all([
      this.getAdminOverview(),
      prisma.listing.findMany({ orderBy: { createdAt: "desc" } }),
      prisma.sellerProfile.findMany({ include: { user: true }, orderBy: { createdAt: "desc" } }),
      prisma.dispute.findMany({
        where: { status: { not: "RESOLVED" } },
        include: adminDisputeInclude,
        orderBy: { createdAt: "desc" },
        take: 25,
      }),
      prisma.paymentProofReview.findMany({
        where: { status: { in: ["PENDING_SELLER", "ADMIN_REVIEW"] } },
        include: adminPaymentProofReviewInclude,
        orderBy: { submittedAt: "desc" },
        take: 25,
      }),
      prisma.operationalAlert.findMany({
        where: { status: "OPEN" },
        include: operationalAlertInclude,
        orderBy: { createdAt: "desc" },
        take: 25,
      }),
      prisma.listingOffer.findMany({
        where: { status: "MANUAL_REVIEW" },
        include: listingOfferInclude,
        orderBy: { updatedAt: "desc" },
        take: 25,
      }),
      prisma.highValueConsultationRequest.findMany({ orderBy: { createdAt: "desc" }, take: 25 }),
      prisma.representativeTradeSession.findMany({ orderBy: { createdAt: "desc" }, take: 25 }),
      prisma.auditLog.findMany({ orderBy: { createdAt: "desc" }, take: 25 }),
      prisma.listingOwnershipVerification.findMany({ orderBy: { checkedAt: "desc" }, take: 50 }),
      prisma.trustScoreSnapshot.findMany({ orderBy: { createdAt: "desc" }, take: 100 }),
      prisma.deal.findMany({
        where: { status: { notIn: ["FINALIZED", "CANCELLED"] } },
        include: dealInclude,
        orderBy: { updatedAt: "asc" },
        take: 100,
      }),
    ]);

    return {
      overview,
      listings: listings.map(mapListingWithStaleness),
      sellers: sellers.map(mapSeller),
      disputes: disputes.map(mapAdminDisputeCase),
      paymentProofReviews: paymentProofReviews.map(mapAdminPaymentProofReview),
      operationalAlerts: operationalAlerts.map(mapOperationalAlert),
      manualReviewOffers: manualReviewOffers.map(mapOfferContext),
      consultationRequests: consultationRequests.map(mapConsultationRequest),
      representativeTradeSessions: representativeTradeSessions.map(mapRepresentativeTradeSession),
      auditLogs: auditLogs.map(mapAuditLog),
      listingOwnershipVerifications: listingOwnershipVerifications.map(mapListingOwnershipVerification),
      trustScoreSnapshots: trustScoreSnapshots.map(mapTrustScoreSnapshot),
      executionIssues: buildDealExecutionIssues(executionDeals.map(mapDealContext)),
    };
  },

  async createOperationalAlert(input) {
    return mapOperationalAlert(await createOperationalAlertIfMissing(getPrisma(), input));
  },

  async acknowledgeOperationalAlert(id, actorUserId = "user-admin") {
    const prisma = getPrisma();
    const actorId = await safeActorId(actorUserId);
    const alert = await prisma.$transaction(async (tx) => {
      const current = await tx.operationalAlert.findUniqueOrThrow({ where: { id }, include: operationalAlertInclude });
      const updated =
        current.status === "OPEN"
          ? await tx.operationalAlert.update({
              where: { id },
              data: {
                status: "ACKNOWLEDGED",
                acknowledgedAt: new Date(),
              },
              include: operationalAlertInclude,
            })
          : current;

      await tx.auditLog.create({
        data: {
          actorUserId: actorId,
          action: "OPERATIONAL_ALERT_ACKNOWLEDGED",
          entityType: "OperationalAlert",
          entityId: id,
          reason: current.title,
        },
      });

      return updated;
    });

    return mapOperationalAlert(alert);
  },

  async getOperationalAlertsForSession(session) {
    const prisma = getPrisma();
    if (session.role === "ADMIN") {
      const alerts = await prisma.operationalAlert.findMany({
        where: { status: "OPEN" },
        include: operationalAlertInclude,
        orderBy: { createdAt: "desc" },
        take: 50,
      });
      return alerts.map(mapOperationalAlert);
    }

    const user = await prisma.user.findUnique({ where: { steamId64: session.steamId64 } });
    const alerts = await prisma.operationalAlert.findMany({
      where: {
        status: "OPEN",
        OR: [
          ...(user ? [{ userId: user.id }] : []),
          {
            userId: null,
            audience: session.role,
          },
        ],
      },
      include: operationalAlertInclude,
      orderBy: { createdAt: "desc" },
      take: 50,
    });
    return alerts.map(mapOperationalAlert);
  },

  async acknowledgeOperationalAlertForSession(id, session) {
    const prisma = getPrisma();
    const actorId = await safeActorId(session.steamId64);
    const user = session.role === "ADMIN" ? null : await prisma.user.findUnique({ where: { steamId64: session.steamId64 } });

    const alert = await prisma.$transaction(async (tx) => {
      const current = await tx.operationalAlert.findFirst({
        where: {
          id,
          status: "OPEN",
          ...(session.role === "ADMIN"
            ? {}
            : {
                OR: [
                  ...(user ? [{ userId: user.id }] : []),
                  {
                    userId: null,
                    audience: session.role,
                  },
                ],
              }),
        },
        include: operationalAlertInclude,
      });
      if (!current) {
        throw new Error("Alert is not available for this session.");
      }

      const updated = await tx.operationalAlert.update({
        where: { id },
        data: {
          status: "ACKNOWLEDGED",
          acknowledgedAt: new Date(),
        },
        include: operationalAlertInclude,
      });

      await tx.auditLog.create({
        data: {
          actorUserId: actorId,
          action: "OPERATIONAL_ALERT_ACKNOWLEDGED",
          entityType: "OperationalAlert",
          entityId: id,
          reason: current.title,
        },
      });

      return updated;
    });

    return mapOperationalAlert(alert);
  },

  async runTradeProtectionReminderJob(now = new Date()) {
    const prisma = getPrisma();
    const deals = await prisma.deal.findMany({
      where: { status: "RECEIVED_TRADE_PROTECTED" },
      include: dealInclude,
      orderBy: { finalizationAvailableAt: "asc" },
      take: 100,
    });
    const ensuredAlerts: OperationalAlert[] = [];
    const eligibleDealIds = new Set<string>();

    for (const deal of deals) {
      const inputs = buildTradeProtectionReminderAlerts(mapDealContext(deal), now);
      if (inputs.length > 0) eligibleDealIds.add(deal.id);

      for (const input of inputs) {
        ensuredAlerts.push(mapOperationalAlert(await createOperationalAlertIfMissing(prisma, input)));
      }
    }

    return {
      runAt: now,
      scannedDeals: deals.length,
      eligibleDeals: eligibleDealIds.size,
      ensuredAlerts,
    };
  },

  async getRepresentativeTradeSession(id) {
    const session = await getPrisma().representativeTradeSession.findUnique({
      where: { id },
      include: {
        consultationRequest: true,
        listing: true,
        seller: { include: { user: true } },
      },
    });
    if (!session) return undefined;

    return {
      session: mapRepresentativeTradeSession(session),
      request: mapConsultationRequest(session.consultationRequest),
      listing: session.listing ? mapListing(session.listing) : undefined,
      seller: session.seller ? mapSeller(session.seller) : undefined,
    };
  },

  async getSkinCheckResult(input) {
    const normalizedInput = normalizeSkinCheckInput(input);
    const checkedMarketHashName = buildCheckedMarketHashName(
      normalizedInput.marketHashName,
      normalizedInput.wear,
    );
    const candidates = await findListingsForSkinCheck(checkedMarketHashName);
    const exactRecord = candidates.find((candidate) =>
      isExactVerifiedListingMatch(
        normalizedInput,
        mapListingWithStaleness(candidate),
        candidate.seller.user.steamProfileUrl,
      ),
    );
    const pricingReference = exactRecord ?? candidates[0];
    const observedPricing = await getObservationPricing(
      checkedMarketHashName,
      normalizedInput.askingPriceInr,
      pricingReference?.liquidityGrade as Listing["liquidityGrade"] | undefined,
    );
    return evaluateSkinCheck({
      input: normalizedInput,
      pricing: observedPricing ? mapSkinCheckPricing(checkedMarketHashName, observedPricing) : undefined,
      listing: exactRecord ? mapListingWithStaleness(exactRecord) : pricingReference ? mapListingWithStaleness(pricingReference) : undefined,
      seller: exactRecord ? mapSeller(exactRecord.seller) : undefined,
      sellerSteamProfileUrl: exactRecord?.seller.user.steamProfileUrl,
    });
  },

  async requestPriceCoverage(marketHashNameInput, now = new Date()) {
    const marketHashName = validatePriceCoverageMarketHashName(marketHashNameInput);
    const normalizedMarketHashName = normalizePriceCoverageKey(marketHashName);
    const cooldownStartedAt = new Date(now.getTime() - PRICE_COVERAGE_COOLDOWN_MS);
    const prisma = getPrisma();
    const renewed = await prisma.priceCoverageRequest.updateMany({
      where: { normalizedMarketHashName, lastRequestedAt: { lt: cooldownStartedAt } },
      data: {
        marketHashName,
        status: "PENDING",
        requestCount: { increment: 1 },
        lastRequestedAt: now,
        lastError: null,
        expiresAt: new Date(now.getTime() + PRICE_COVERAGE_RETENTION_MS),
      },
    });
    if (renewed.count > 0) {
      return mapPriceCoverageRequest(await prisma.priceCoverageRequest.findUniqueOrThrow({ where: { normalizedMarketHashName } }));
    }

    try {
      const request = await prisma.priceCoverageRequest.create({
        data: {
          marketHashName,
          normalizedMarketHashName,
          firstRequestedAt: now,
          lastRequestedAt: now,
          expiresAt: new Date(now.getTime() + PRICE_COVERAGE_RETENTION_MS),
        },
      });
      return mapPriceCoverageRequest(request);
    } catch (error) {
      const concurrentOrCoolingDown = await prisma.priceCoverageRequest.findUnique({ where: { normalizedMarketHashName } });
      if (concurrentOrCoolingDown) return mapPriceCoverageRequest(concurrentOrCoolingDown);
      throw error;
    }
  },

  async getPriceCoverageRequest(marketHashName) {
    const request = await getPrisma().priceCoverageRequest.findUnique({
      where: { normalizedMarketHashName: normalizePriceCoverageKey(marketHashName) },
    });
    return request ? mapPriceCoverageRequest(request) : undefined;
  },

  async listPriceCoverageRequests(limit = 50) {
    const requests = await getPrisma().priceCoverageRequest.findMany({
      orderBy: { lastRequestedAt: "desc" },
      take: Math.max(1, Math.min(limit, 100)),
    });
    return requests.map(mapPriceCoverageRequest);
  },

  async upsertSteamSellerSession(session) {
    const prisma = getPrisma();
    const user = await prisma.user.upsert({
      where: { steamId64: session.steamId64 },
      update: {
        displayName: session.displayName,
        steamProfileUrl: session.profileUrl,
        role: "SELLER",
      },
      create: {
        id: session.steamId64 === "76561199000000002" ? "user-seller" : undefined,
        displayName: session.displayName,
        role: "SELLER",
        steamId64: session.steamId64,
        steamProfileUrl: session.profileUrl,
      },
    });

    const existingSeller = await prisma.sellerProfile.findUnique({
      where: { userId: user.id },
      include: { user: true },
    });
    const seller = existingSeller
      ? await prisma.sellerProfile.update({
          where: { id: existingSeller.id },
          data: {
            badgesJson: uniqueStrings([...jsonStringArray(existingSeller.badgesJson), "Steam Connected"]),
          },
          include: { user: true },
        })
      : await prisma.sellerProfile.create({
          data: {
            id: session.steamId64 === "76561199000000002" ? "seller-rohan" : undefined,
            userId: user.id,
            trustTier: session.steamId64 === "76561199000000002" ? "T3_TRUSTED_SELLER" : "T0_UNVERIFIED",
            trustScore: session.steamId64 === "76561199000000002" ? 82 : 35,
            finalizedDeals: session.steamId64 === "76561199000000002" ? 12 : 0,
            upiMasked: session.steamId64 === "76561199000000002" ? "rohan***@oksbi" : "Not declared",
            upiEncrypted: session.steamId64 === "76561199000000002" ? "rohanskins@oksbi" : null,
            upiStatus: session.steamId64 === "76561199000000002" ? "UPI_DECLARED" : "NOT_DECLARED",
            adminReviewed: session.steamId64 === "76561199000000002",
            badgesJson:
              session.steamId64 === "76561199000000002"
                ? ["Steam Connected", "Item Ownership Verified", "Phone Verified", "UPI Declared", "12 Finalized Deals", "No Recent Disputes"]
                : ["Steam Connected"],
          },
          include: { user: true },
        });

    await recalculatePrismaSellerTrust(seller.id, "SELLER_CONNECTED");
    const refreshedSeller = await prisma.sellerProfile.findUniqueOrThrow({ where: { id: seller.id }, include: { user: true } });
    return { user: mapUser(user), seller: mapSeller(refreshedSeller) };
  },

  async createListingFromInventoryItem(input) {
    const prisma = getPrisma();
    const { seller } = await this.upsertSteamSellerSession(input.session);
    const canList = canSellerCreateListing(seller, input.askingPriceInr, await getSellerTransactionExposure(seller.id));
    if (!canList.allowed) throw new Error(canList.reason);

    const pricing = await getObservationPricing(
      input.item.marketHashName,
      input.askingPriceInr,
      specialistLiquidityHint(input.item.category),
    );
    if (!pricing) {
      throw new Error("No fresh independent market observations are available for this item. Listing creation is paused rather than estimating from the seller ask.");
    }

    const listing = await prisma.$transaction(async (tx) => {
      const persistedListing = await tx.listing.upsert({
      where: {
        sellerId_assetId: {
          sellerId: seller.id,
          assetId: input.item.assetId,
        },
      },
      update: {
        askingPriceInr: input.askingPriceInr,
        fairLowInr: pricing.indiaCashRangeInr.low,
        fairHighInr: pricing.indiaCashRangeInr.high,
        steamReferenceInr: pricing.steamReferenceInr,
        globalCashLowInr: pricing.globalCashRangeInr.low,
        globalCashHighInr: pricing.globalCashRangeInr.high,
        liquidityGrade: pricing.liquidityGrade,
        confidence: pricing.confidence,
        priceObservedAt: pricing.observedAt,
        priceSourceCount: pricing.sourceCount,
        priceObservationCount: pricing.observationCount,
        pricingRationaleJson: pricing.rationale,
        ownershipVerifiedAt: new Date(),
        ownershipVerificationStatus: "VERIFIED",
        ownershipVerificationFailureReason: null,
        ownershipVerificationSource: input.verificationSource ?? "steam-public",
        tradable: input.item.tradable,
        marketable: input.item.marketable,
        status: "ACTIVE",
      },
      create: {
        id: input.item.assetId.startsWith("A-730-") ? `listing-${input.item.assetId.replace("A-730-", "").toLowerCase()}` : undefined,
        sellerId: seller.id,
        assetId: input.item.assetId,
        assetClassId: input.item.classId,
        assetInstanceId: input.item.instanceId,
        marketHashName: input.item.marketHashName,
        wear: input.item.wear,
        floatValue: input.item.floatValue,
        pattern: input.item.pattern,
        stickersJson: input.item.stickers,
        inspectLink: input.item.inspectLink,
        imageUrl: input.item.imageUrl,
        category: input.item.category,
        askingPriceInr: input.askingPriceInr,
        fairLowInr: pricing.indiaCashRangeInr.low,
        fairHighInr: pricing.indiaCashRangeInr.high,
        steamReferenceInr: pricing.steamReferenceInr,
        globalCashLowInr: pricing.globalCashRangeInr.low,
        globalCashHighInr: pricing.globalCashRangeInr.high,
        liquidityGrade: pricing.liquidityGrade,
        confidence: pricing.confidence,
        priceObservedAt: pricing.observedAt,
        priceSourceCount: pricing.sourceCount,
        priceObservationCount: pricing.observationCount,
        pricingRationaleJson: pricing.rationale,
        tradable: input.item.tradable,
        marketable: input.item.marketable,
        status: "ACTIVE",
        ownershipVerifiedAt: new Date(),
        ownershipVerificationStatus: "VERIFIED",
        ownershipVerificationSource: input.verificationSource ?? "steam-public",
      },
      });

      await tx.listingOwnershipVerification.create({
        data: {
          listingId: persistedListing.id,
          trigger: "LISTING_CREATED",
          status: "VERIFIED",
          source: input.verificationSource ?? "steam-public",
          expectedAssetId: input.item.assetId,
          observedAssetId: input.item.assetId,
          actorSteamId64: input.session.steamId64,
          checkedAt: persistedListing.ownershipVerifiedAt,
        },
      });

      return persistedListing;
    });

    await ensureSellerBadge(seller.id, "Item Ownership Verified");
    await recalculatePrismaSellerTrust(seller.id, "OWNERSHIP_VERIFIED");
    return mapListing(listing);
  },

  async getListingOwnershipContext(listingId) {
    const listing = await getPrisma().listing.findUnique({
      where: { id: listingId },
      include: { seller: { include: { user: true } } },
    });
    if (!listing) return undefined;
    return {
      listing: mapListingWithStaleness(listing),
      sellerSteamId64: listing.seller.user.steamId64,
    };
  },

  async recordListingOwnershipVerification(input) {
    const listing = await getPrisma().$transaction(async (tx) => {
      const current = await tx.listing.findUnique({ where: { id: input.listingId } });
      if (!current) throw new Error("Listing not found.");

      const verified = input.status === "VERIFIED";
      await tx.listingOwnershipVerification.create({
        data: {
          listingId: current.id,
          trigger: input.trigger,
          status: input.status,
          source: input.source,
          expectedAssetId: current.assetId,
          observedAssetId: input.observedItem?.assetId,
          failureReason: input.failureReason,
          actorSteamId64: input.actorSteamId64,
          checkedAt: input.checkedAt,
        },
      });

      const mayChangeAvailability = current.status === "ACTIVE" || current.status === "STALE";
      return tx.listing.update({
        where: { id: current.id },
        data: {
          status: mayChangeAvailability ? (verified ? "ACTIVE" : "STALE") : current.status,
          ownershipVerifiedAt: verified ? input.checkedAt : current.ownershipVerifiedAt,
          ownershipVerificationStatus: input.status,
          ownershipVerificationFailureReason: input.failureReason ?? null,
          ownershipVerificationSource: input.source,
          ...(input.observedItem
            ? {
                tradable: input.observedItem.tradable,
                marketable: input.observedItem.marketable,
              }
            : {}),
        },
      });
    });
    await recalculatePrismaSellerTrust(listing.sellerId, "OWNERSHIP_VERIFIED");
    return mapListing(listing);
  },

  async markExpiredListingOwnerships(now = new Date()) {
    const prisma = getPrisma();
    const staleAfter = new Date(now.getTime() - LISTING_STALE_AFTER_MS);
    const staleListingIds = await prisma.$transaction(async (tx) => {
      const expired = await tx.listing.findMany({
        where: { status: "ACTIVE", ownershipVerifiedAt: { lt: staleAfter } },
        select: { id: true, assetId: true, ownershipVerificationSource: true },
      });
      if (expired.length === 0) return [];

      await tx.listing.updateMany({
        where: { id: { in: expired.map((listing) => listing.id) } },
        data: {
          status: "STALE",
          ownershipVerificationStatus: "STALE",
          ownershipVerificationFailureReason: "Ownership verification is older than 24 hours.",
        },
      });
      await tx.listingOwnershipVerification.createMany({
        data: expired.map((listing) => ({
          listingId: listing.id,
          trigger: "STALE_SWEEP" as const,
          status: "STALE" as const,
          source: listing.ownershipVerificationSource ?? "steam-public",
          expectedAssetId: listing.assetId,
          failureReason: "Ownership verification is older than 24 hours.",
          checkedAt: now,
        })),
      });
      return expired.map((listing) => listing.id);
    });

    if (staleListingIds.length > 0) {
      const affectedSellers = await prisma.listing.findMany({
        where: { id: { in: staleListingIds } },
        distinct: ["sellerId"],
        select: { sellerId: true },
      });
      await Promise.all(affectedSellers.map(({ sellerId }) => recalculatePrismaSellerTrust(sellerId, "OWNERSHIP_VERIFIED")));
    }

    return { runAt: now, staleAfter, staleListingIds };
  },

  async createDealFromListing(listingId, buyerId) {
    const prisma = getPrisma();
    const now = new Date();
    const dealId = createDealId();
    const deal = await prisma.$transaction(async (tx) => {
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${listingId}))`;
      const listing = await tx.listing.findUnique({ where: { id: listingId } });
      if (!listing) throw new Error("Listing not found.");
      if (listing.status !== "ACTIVE" || listing.reservedByDealId) throw new Error("Listing is not available.");
      if (!isListingOwnershipFresh(mapListing(listing), DEAL_OWNERSHIP_FRESHNESS_MS, now)) {
        throw new Error("Listing ownership must be verified within 30 minutes before opening a deal.");
      }

      const sellerRecord = await tx.sellerProfile.findUnique({ where: { id: listing.sellerId }, include: { user: true } });
      if (!sellerRecord) throw new Error("Seller not found.");
      const buyer = await tx.user.findUnique({ where: { id: buyerId } });
      if (!buyer) throw new Error("Buyer not found.");
      if (sellerRecord.userId === buyer.id) throw new Error("You cannot open a deal for your own listing.");

      const seller = mapSeller(sellerRecord);
      const canOpenDeal = canSellerOpenDeal(seller, listing.askingPriceInr, await getSellerTransactionExposure(seller.id, tx));
      if (!canOpenDeal.allowed) throw new Error(canOpenDeal.reason);
      const reservationExpiresAt = getDealReservationExpiresAt("CREATED", now);
      await reservePrismaListingForDeal(tx, listing, dealId, reservationExpiresAt, buyer.id);
      const riskInput = dealRiskInput(mapListing(listing), seller, listing.askingPriceInr);
      return tx.deal.create({
        data: {
          id: dealId,
          publicCode: createDealPublicCode(),
          listingId: listing.id,
          buyerId: buyer.id,
          sellerId: seller.id,
          agreedPriceInr: listing.askingPriceInr,
          expectedAssetId: listing.assetId,
          reservationExpiresAt,
          status: "CREATED",
          safetyScore: calculateDealSafetyScore(riskInput),
          verdict: getSherpaVerdict(riskInput),
          events: {
            create: {
              type: "DEAL_CREATED",
              toStatus: "CREATED",
              note: "Deal room opened and the exact Steam asset was reserved.",
            },
          },
        },
        include: dealInclude,
      });
    });
    return mapDeal(deal);
  },

  async transitionDeal(dealId, action, actorUserId) {
    if (["UPLOAD_PAYMENT_PROOF", "MARK_TRADE_SENT", "BUYER_CONFIRM_RECEIVED"].includes(action)) {
      throw new Error("This deal boundary requires its validated evidence submission method.");
    }
    const prisma = getPrisma();
    const updated = await prisma.$transaction(async (tx) => {
      const current = await getLockedPrismaDeal(tx, dealId);

      const now = new Date();
      const domainDeal = mapDeal(current);
      assertDealActionAllowed(domainDeal, action, now);
      assertPrismaDealReservation(current);
      if (action === "CONFIRM_TERMS") {
        const confirmation = evaluateTermsConfirmation(domainDeal, current.seller.userId, actorUserId);
        if (confirmation.duplicate) return current;
        await tx.dealEvent.create({ data: {
          dealId,
          type: confirmation.eventType,
          fromStatus: "CREATED",
          toStatus: "CREATED",
          note: confirmation.note,
        } });
        if (!confirmation.complete) {
          return tx.deal.findUniqueOrThrow({ where: { id: dealId }, include: dealInclude });
        }
      }
      if (
        action === "ACCEPT_RISK" &&
        !isListingOwnershipFresh(mapListing(current.listing), DEAL_OWNERSHIP_FRESHNESS_MS, now)
      ) {
        throw new Error("Payment details require a listing ownership check from the last 30 minutes.");
      }

      const transition = getDealTransitionUpdate(action, now);
      await tx.deal.update({
        where: { id: dealId },
        data: transition.dealData,
      });
      if (["CONFIRM_TERMS", "ACCEPT_RISK", "UPLOAD_PAYMENT_PROOF"].includes(action)) {
        await tx.listing.updateMany({
          where: { id: current.listingId, reservedByDealId: dealId, status: "RESERVED" },
          data: { reservationExpiresAt: transition.dealData.reservationExpiresAt ?? null },
        });
      }

      if (transition.evidenceData) {
        await tx.evidence.create({
          data: {
            dealId,
            ...transition.evidenceData,
          },
        });
      }

      if (action === "FINALIZE") {
        await tx.sellerProfile.update({
          where: { id: current.sellerId },
          data: {
            finalizedDeals: { increment: 1 },
          },
        });
        await tx.listing.update({
          where: { id: current.listingId },
          data: { status: "SOLD", reservedByDealId: null, reservationExpiresAt: null },
        });
      }

      if (action === "SELLER_CONFIRM_PAYMENT") {
        await tx.paymentProofReview.updateMany({
          where: { dealId, status: "PENDING_SELLER" },
          data: {
            status: "SELLER_CONFIRMED",
            reviewedAt: now,
            reviewNote: "Seller confirmed payment received.",
          },
        });
      }

      await tx.dealEvent.create({
        data: {
          dealId,
          type: transition.eventType,
          fromStatus: current.status,
          toStatus: transition.toStatus,
          note: transition.note,
        },
      });

      if (action === "BUYER_CONFIRM_RECEIVED") {
        await createOperationalAlertIfMissing(tx, {
          audience: "ADMIN",
          entityType: "Deal",
          entityId: dealId,
          title: "Trade Protection timer started",
          body: `${current.publicCode} entered the 8-day Steam Trade Protection monitoring window.`,
          severity: "INFO",
          actionHref: `/deal/${dealId}`,
        });
      }

      return tx.deal.findUniqueOrThrow({ where: { id: dealId }, include: dealInclude });
    });

    if (action === "FINALIZE") await recalculatePrismaSellerTrust(updated.sellerId, "DEAL_FINALIZED");
    return mapDeal(updated);
  },

  async cancelDeal(dealId, input) {
    const prisma = getPrisma();
    const updated = await prisma.$transaction(async (tx) => {
      let current = await tx.deal.findUnique({ where: { id: dealId }, include: dealInclude });
      if (!current) throw new Error("Deal not found.");
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${current.listingId}))`;
      current = await tx.deal.findUnique({ where: { id: dealId }, include: dealInclude });
      if (!current) throw new Error("Deal not found.");
      return cancelPrismaDeal(tx, current, input);
    });
    return mapDeal(updated);
  },

  async runDealExecutionReconciliationJob(now = new Date()) {
    const prisma = getPrisma();
    const candidates = await prisma.deal.findMany({
      where: {
        status: { in: ["CREATED", "TERMS_CONFIRMED", "RISK_ACCEPTED"] },
        reservationExpiresAt: { lte: now },
      },
      include: dealInclude,
      orderBy: { reservationExpiresAt: "asc" },
      take: 250,
    });
    const expiredDealIds: string[] = [];
    for (const candidate of candidates) {
      const expired = await prisma.$transaction(async (tx) => {
        await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${candidate.listingId}))`;
        const current = await tx.deal.findUnique({ where: { id: candidate.id }, include: dealInclude });
        if (
          !current ||
          !["CREATED", "TERMS_CONFIRMED", "RISK_ACCEPTED"].includes(current.status) ||
          !current.reservationExpiresAt ||
          current.reservationExpiresAt > now
        ) return false;
        await cancelPrismaDeal(tx, current, {
          actorRole: "SYSTEM",
          reason: "Reservation deadline elapsed before payment proof was submitted.",
          now,
        });
        return true;
      });
      if (expired) expiredDealIds.push(candidate.id);
    }

    const reservedListings = await prisma.listing.findMany({
      where: { status: "RESERVED" },
      orderBy: { updatedAt: "asc" },
      take: 500,
    });
    let repairedListings = 0;
    for (const listing of reservedListings) {
      const reservedDeal = listing.reservedByDealId
        ? await prisma.deal.findUnique({ where: { id: listing.reservedByDealId }, select: { status: true } })
        : null;
      if (!reservedDeal || ["FINALIZED", "CANCELLED"].includes(reservedDeal.status)) {
        const fresh = isListingOwnershipFresh(mapListing(listing), LISTING_STALE_AFTER_MS, now);
        const repaired = await prisma.listing.updateMany({
          where: { id: listing.id, status: "RESERVED", reservedByDealId: listing.reservedByDealId },
          data: {
            status: fresh ? "ACTIVE" : "STALE",
            reservedByDealId: null,
            reservationExpiresAt: null,
            ...(!fresh
              ? {
                  ownershipVerificationStatus: "STALE" as const,
                  ownershipVerificationFailureReason: "Ownership must be refreshed after the deal reservation ended.",
                }
              : {}),
          },
        });
        repairedListings += repaired.count;
      }
    }

    const liveDeals = await prisma.deal.findMany({
      where: { status: { notIn: ["FINALIZED", "CANCELLED"] } },
      include: { listing: true },
      orderBy: { updatedAt: "asc" },
      take: 500,
    });
    const inconsistentDealIds = liveDeals
      .filter(
        (deal) =>
          deal.listing.status !== "RESERVED" ||
          deal.listing.reservedByDealId !== deal.id ||
          deal.expectedAssetId !== deal.listing.assetId,
      )
      .map((deal) => deal.id);
    if (inconsistentDealIds.length > 0) {
      await Promise.all(inconsistentDealIds.map((dealId) => createOperationalAlertIfMissing(prisma, {
        audience: "ADMIN",
        entityType: "Deal",
        entityId: dealId,
        title: "Deal reservation mismatch",
        body: "A live deal does not exclusively reserve its expected exact asset. Reconcile before payment or trade handoff.",
        severity: "RISK",
        actionHref: `/deal/${dealId}`,
      })));
    }

    return {
      runAt: now,
      scannedDeals: candidates.length,
      expiredDeals: expiredDealIds.length,
      expiredDealIds,
      repairedListings,
      inconsistentDealIds,
    };
  },

  async submitTradeHandoff(dealId, input) {
    const prisma = getPrisma();
    const updated = await prisma.$transaction(async (tx) => {
      const current = await getLockedPrismaDeal(tx, dealId);
      const now = new Date();
      const deal = mapDeal(current);
      assertDealActionAllowed(deal, "MARK_TRADE_SENT", now);
      assertPrismaDealReservation(current);
      if (!isListingOwnershipFresh(mapListing(current.listing), DEAL_OWNERSHIP_FRESHNESS_MS, now)) {
        throw new Error("Steam handoff requires an ownership check from the last 30 minutes.");
      }
      const handoff = validateTradeHandoffInput(input, deal);
      await tx.deal.update({
        where: { id: dealId },
        data: {
          status: "TRADE_SENT",
          tradeSentAt: now,
          tradeOfferUrl: handoff.tradeOfferUrl,
          tradeOfferId: handoff.tradeOfferId,
          tradeSubmittedAssetId: handoff.submittedAssetId,
        },
      });
      await tx.evidence.create({
        data: {
          dealId,
          type: "TRADE_PROOF",
          label: "Exact Steam trade offer submitted",
          metadataJson: handoff,
        },
      });
      await tx.dealEvent.create({
        data: {
          dealId,
          type: "STEAM_TRADE_HANDOFF_RECORDED",
          fromStatus: current.status,
          toStatus: "TRADE_SENT",
          note: `Seller recorded Steam offer ${handoff.tradeOfferId} for reserved asset ${handoff.submittedAssetId}.`,
          metadataJson: handoff,
        },
      });
      await createOperationalAlertIfMissing(tx, {
        audience: "BUYER",
        userId: current.buyerId,
        entityType: "Deal",
        entityId: dealId,
        title: "Verify the exact Steam trade offer",
        body: `${current.publicCode} recorded offer ${handoff.tradeOfferId}. Check the item in Steam before accepting and confirm the received inventory asset here.`,
        severity: "ACTION",
        actionHref: `/deal/${dealId}`,
      });
      return tx.deal.findUniqueOrThrow({ where: { id: dealId }, include: dealInclude });
    });
    return mapDeal(updated);
  },

  async confirmTradeReceipt(dealId, input) {
    const prisma = getPrisma();
    const updated = await prisma.$transaction(async (tx) => {
      const current = await getLockedPrismaDeal(tx, dealId);
      const now = new Date();
      const deal = mapDeal(current);
      assertDealActionAllowed(deal, "BUYER_CONFIRM_RECEIVED", now);
      assertPrismaDealReservation(current);
      const receipt = validateTradeReceiptInput(input, deal, mapListing(current.listing));
      const finalizationAvailableAt = getFinalizationAvailableAt(now);
      await tx.deal.update({
        where: { id: dealId },
        data: {
          status: "RECEIVED_TRADE_PROTECTED",
          tradeAcceptedAt: now,
          finalizationAvailableAt,
          receivedAssetId: receipt.receivedAssetId,
        },
      });
      await tx.evidence.create({
        data: {
          dealId,
          type: "TRADE_PROOF",
          label: "Buyer exact-item receipt",
          metadataJson: receipt,
        },
      });
      await tx.dealEvent.create({
        data: {
          dealId,
          type: "BUYER_CONFIRMED_EXACT_ASSET_RECEIPT",
          fromStatus: current.status,
          toStatus: "RECEIVED_TRADE_PROTECTED",
          note: `Buyer matched Steam offer ${receipt.tradeOfferId} to received inventory asset ${receipt.receivedAssetId}.`,
          metadataJson: receipt,
        },
      });
      await createOperationalAlertIfMissing(tx, {
        audience: "ADMIN",
        entityType: "Deal",
        entityId: dealId,
        title: "Trade Protection timer started",
        body: `${current.publicCode} entered the 8-day Steam Trade Protection monitoring window after exact-item receipt.`,
        severity: "INFO",
        actionHref: `/deal/${dealId}`,
      });
      return tx.deal.findUniqueOrThrow({ where: { id: dealId }, include: dealInclude });
    });
    return mapDeal(updated);
  },

  async reportTradeRollback(dealId, input) {
    const prisma = getPrisma();
    const updated = await prisma.$transaction(async (tx) => {
      const current = await getLockedPrismaDeal(tx, dealId);
      const isActor =
        (input.actorRole === "BUYER" && input.actorUserId === current.buyerId) ||
        (input.actorRole === "SELLER" && input.actorUserId === current.seller.userId);
      if (!isActor) throw new Error("Only a buyer or seller in this deal can report a rollback.");
      if (current.rollbackReportedAt) return current;
      if (current.status !== "RECEIVED_TRADE_PROTECTED") {
        throw new Error("Steam rollback reporting is available only during Trade Protection monitoring.");
      }
      assertPrismaDealReservation(current);
      const reason = input.reason.trim();
      if (reason.length < 12) throw new Error("Describe the observed Steam rollback in at least 12 characters.");
      const now = new Date();
      const normalizedReason = reason.slice(0, 500);
      await tx.deal.update({
        where: { id: dealId },
        data: {
          status: "DISPUTED",
          disputedAt: now,
          rollbackReportedAt: now,
          rollbackReportedByUserId: input.actorUserId,
          rollbackReason: normalizedReason,
        },
      });
      const dispute = await tx.dispute.create({
        data: {
          dealId,
          category: "Steam Trade Protection rollback reported",
          status: "OPEN",
          summary: `Reported by ${input.actorRole.toLowerCase()}: ${normalizedReason}`,
        },
      });
      await tx.evidence.create({
        data: {
          dealId,
          type: "DISPUTE_EVIDENCE",
          label: "Steam Trade Protection rollback report",
          metadataJson: { actorRole: input.actorRole, actorUserId: input.actorUserId, reason: normalizedReason },
        },
      });
      await tx.dealEvent.create({
        data: {
          dealId,
          type: "TRADE_ROLLBACK_REPORTED",
          fromStatus: current.status,
          toStatus: "DISPUTED",
          note: `${input.actorRole} reported a Steam rollback: ${normalizedReason}`,
          metadataJson: { actorRole: input.actorRole, actorUserId: input.actorUserId, reason: normalizedReason },
        },
      });
      await tx.auditLog.create({
        data: {
          actorUserId: input.actorUserId,
          action: "TRADE_ROLLBACK_REPORTED",
          entityType: "Deal",
          entityId: dealId,
          beforeJson: { status: current.status },
          afterJson: { status: "DISPUTED", disputeId: dispute.id, rollbackReportedAt: now },
          reason: normalizedReason,
        },
      });
      for (const alert of [
        { audience: "ADMIN" as const, userId: undefined },
        { audience: "BUYER" as const, userId: current.buyerId },
        { audience: "SELLER" as const, userId: current.seller.userId },
      ]) {
        await createOperationalAlertIfMissing(tx, {
          ...alert,
          entityType: "Dispute",
          entityId: dispute.id,
          title: "Steam rollback reported",
          body: `${current.publicCode} is frozen for evidence review. SkinSherpa has not determined fault or recovered funds/items.`,
          severity: "RISK",
          actionHref: alert.audience === "ADMIN" ? "/admin" : `/deal/${dealId}`,
        });
      }
      return tx.deal.findUniqueOrThrow({ where: { id: dealId }, include: dealInclude });
    });
    return mapDeal(updated);
  },

  async submitPaymentProof(dealId, proof) {
    const prisma = getPrisma();
    const updated = await prisma.$transaction(async (tx) => {
      const current = await getLockedPrismaDeal(tx, dealId);

      const now = new Date();
      const domainDeal = mapDeal(current);
      assertDealActionAllowed(domainDeal, "UPLOAD_PAYMENT_PROOF", now);
      assertPrismaDealReservation(current);

      const normalized = validatePaymentProofInput(proof, domainDeal);
      const paymentEvidence = await tx.evidence.findMany({
        where: {
          type: "PAYMENT_PROOF",
          dealId: { not: dealId },
        },
        select: { metadataJson: true },
      });
      const duplicate = paymentEvidence.some((evidence) => evidenceMetadataHasUtr(evidence.metadataJson, normalized.utr));
      if (duplicate) {
        throw new Error("This UTR/RRN is already attached to another SkinSherpa deal.");
      }
      const duplicateProofFile = paymentEvidence.some((evidence) => evidenceMetadataHasScreenshotSha256(evidence.metadataJson, normalized.screenshot.sha256));
      if (duplicateProofFile) {
        throw new Error("This payment proof file is already attached to another SkinSherpa deal.");
      }

      await tx.deal.update({
        where: { id: dealId },
        data: {
          status: "PAYMENT_PROOF_UPLOADED",
          paymentProofUploadedAt: now,
          reservationExpiresAt: null,
        },
      });
      await tx.listing.updateMany({
        where: { id: current.listingId, reservedByDealId: dealId, status: "RESERVED" },
        data: { reservationExpiresAt: null },
      });
      const evidence = await tx.evidence.create({
        data: {
          dealId,
          type: "PAYMENT_PROOF",
          label: "UPI payment proof",
          storageKey: normalized.screenshot.storageKey,
          metadataJson: buildPaymentProofEvidenceMetadata(normalized),
        },
      });
      await tx.paymentProofReview.create({
        data: {
          dealId,
          evidenceId: evidence.id,
          status: "PENDING_SELLER",
          submittedAt: now,
        },
      });
      await tx.dealEvent.create({
        data: {
          dealId,
          type: "PAYMENT_PROOF_UPLOADED",
          fromStatus: current.status,
          toStatus: "PAYMENT_PROOF_UPLOADED",
          note: "Buyer submitted UTR, amount, payer details, and private payment proof for seller confirmation.",
        },
      });
      await createOperationalAlertIfMissing(tx, {
        audience: "SELLER",
        userId: current.seller.userId,
        entityType: "Deal",
        entityId: dealId,
        title: "Payment proof needs seller confirmation",
        body: `${current.publicCode} has buyer UTR and private payment proof ready for seller review.`,
        severity: "ACTION",
        actionHref: `/deal/${dealId}`,
      });

      return tx.deal.findUniqueOrThrow({ where: { id: dealId }, include: dealInclude });
    });

    return mapDeal(updated);
  },

  async rejectPaymentProof(dealId, reason) {
    const prisma = getPrisma();
    const reviewReason = normalizePaymentProofReviewReason(reason);
    const updated = await prisma.$transaction(async (tx) => {
      const current = await getLockedPrismaDeal(tx, dealId);

      const now = new Date();
      assertDealActionAllowed(mapDeal(current), "REJECT_PAYMENT_PROOF", now);
      assertPrismaDealReservation(current);

      await tx.deal.update({
        where: { id: dealId },
        data: {
          status: "PAYMENT_PROOF_REJECTED",
          paymentProofUploadedAt: null,
          reservationExpiresAt: null,
        },
      });
      await tx.dealEvent.create({
        data: {
          dealId,
          type: "PAYMENT_PROOF_REJECTED",
          fromStatus: current.status,
          toStatus: "PAYMENT_PROOF_REJECTED",
          note: `Seller rejected payment proof: ${reviewReason}`,
        },
      });
      await tx.paymentProofReview.updateMany({
        where: { dealId, status: "PENDING_SELLER" },
        data: {
          status: "SELLER_REJECTED",
          reviewedAt: now,
          reviewNote: reviewReason,
        },
      });
      await createOperationalAlertIfMissing(tx, {
        audience: "BUYER",
        userId: current.buyerId,
        entityType: "Deal",
        entityId: dealId,
        title: "Payment proof rejected",
        body: `${current.publicCode} needs a corrected payment proof upload before the seller can continue.`,
        severity: "ACTION",
        actionHref: `/deal/${dealId}`,
      });

      return tx.deal.findUniqueOrThrow({ where: { id: dealId }, include: dealInclude });
    });

    return mapDeal(updated);
  },

  async simulateProtectionExpiry(dealId) {
    const prisma = getPrisma();
    const now = new Date();
    const acceptedAt = new Date(now);
    acceptedAt.setDate(acceptedAt.getDate() - 9);
    const releaseAt = getFinalizationAvailableAt(acceptedAt);

    const updated = await prisma.$transaction(async (tx) => {
      const current = await tx.deal.findUniqueOrThrow({ where: { id: dealId }, include: dealInclude });
      if (current.status !== "RECEIVED_TRADE_PROTECTED") {
        throw new Error("Time jump is only available during Trade Protection monitoring.");
      }

      await tx.deal.update({
        where: { id: dealId },
        data: {
          tradeAcceptedAt: acceptedAt,
          finalizationAvailableAt: releaseAt,
        },
      });
      await tx.dealEvent.create({
        data: {
          dealId,
          type: "TIME_JUMP_SIMULATED",
          fromStatus: current.status,
          toStatus: current.status,
          note: "Demo clock advanced beyond the 8-day Trade Protection buffer.",
        },
      });
      return tx.deal.findUniqueOrThrow({ where: { id: dealId }, include: dealInclude });
    });

    return mapDeal(updated);
  },

  async raiseDispute(dealId, category = "Trade reversed during protection period") {
    const prisma = getPrisma();
    await prisma.$transaction(async (tx) => {
      const current = await getLockedPrismaDeal(tx, dealId);
      assertDealActionAllowed(mapDeal(current), "RAISE_DISPUTE", new Date());

      await tx.deal.update({
        where: { id: dealId },
        data: {
          status: "DISPUTED",
          disputedAt: new Date(),
        },
      });
      const dispute = await tx.dispute.create({
        data: {
          dealId,
          category,
          status: "OPEN",
          summary: "Evidence review needed before any trust or finalization update.",
        },
      });
      await tx.dealEvent.create({
        data: {
          dealId,
          type: "DISPUTE_OPENED",
          fromStatus: current.status,
          toStatus: "DISPUTED",
          note: `Dispute opened: ${category}.`,
        },
      });
      await createOperationalAlertIfMissing(tx, {
        audience: "ADMIN",
        entityType: "Dispute",
        entityId: dispute.id,
        title: "Dispute opened",
        body: `${current.publicCode} is blocked until operations reviews payment proof, trade proof, and timeline evidence.`,
        severity: "RISK",
        actionHref: "/admin",
      });
    });
  },

  async markDisputeUnderReview(disputeId, input, actorUserId = "user-admin") {
    const prisma = getPrisma();
    const actorId = await safeActorId(actorUserId);
    const review = validateDisputeReview(input);
    const updated = await prisma.$transaction(async (tx) => {
      const current = await tx.dispute.findUniqueOrThrow({
        where: { id: disputeId },
        include: adminDisputeInclude,
      });
      if (current.status === "RESOLVED") {
        throw new Error("Resolved disputes cannot be reopened by this action.");
      }

      const dispute = await tx.dispute.update({
        where: { id: disputeId },
        data: {
          status: "UNDER_REVIEW",
          summary: `Admin review: ${review.note}`,
        },
      });
      await tx.dealEvent.create({
        data: {
          dealId: current.dealId,
          type: "DISPUTE_UNDER_REVIEW",
          fromStatus: current.deal.status,
          toStatus: "DISPUTED",
          note: `Admin review started: ${review.note}`,
        },
      });
      await tx.auditLog.create({
        data: {
          actorUserId: actorId,
          action: "DISPUTE_UNDER_REVIEW",
          entityType: "Dispute",
          entityId: disputeId,
          reason: review.note,
        },
      });
      return dispute;
    });

    return mapDispute(updated);
  },

  async resolveDispute(disputeId, input, actorUserId = "user-admin") {
    const prisma = getPrisma();
    const actorId = await safeActorId(actorUserId);
    const resolution = validateDisputeResolution(input);
    const updated = await prisma.$transaction(async (tx) => {
      let current = await tx.dispute.findUniqueOrThrow({
        where: { id: disputeId },
        include: adminDisputeInclude,
      });
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${current.deal.listingId}))`;
      current = await tx.dispute.findUniqueOrThrow({
        where: { id: disputeId },
        include: adminDisputeInclude,
      });
      if (current.status === "RESOLVED") {
        throw new Error("Dispute is already resolved.");
      }

      const mappedDeal = mapDeal(current.deal);
      const nextStatus = getDisputeResolutionDealStatus(resolution.outcome, mappedDeal);
      const summary = `Resolved (${getDisputeResolutionOutcomeLabel(resolution.outcome)}): ${resolution.note}`;
      const now = new Date();

      const dispute = await tx.dispute.update({
        where: { id: disputeId },
        data: {
          status: "RESOLVED",
          summary,
          resolvedAt: now,
        },
      });
      await tx.deal.update({
        where: { id: current.dealId },
        data: {
          status: nextStatus,
          disputedAt: resolution.outcome === "RESUME_DEAL" ? null : current.deal.disputedAt,
          ...(nextStatus === "CANCELLED"
            ? {
                reservationExpiresAt: null,
                reservationReleasedAt: now,
                cancelledAt: now,
                cancelledByUserId: actorId,
                cancellationReason: summary,
              }
            : {}),
        },
      });

      if (resolution.outcome === "SELLER_FAULT") {
        const badges = jsonStringArray(current.deal.seller.badgesJson).filter((badge) => badge !== "No Recent Disputes");
        if (!badges.includes("Dispute Strike")) badges.push("Dispute Strike");

        await tx.sellerProfile.update({
          where: { id: current.deal.sellerId },
          data: {
            disputeCount: { increment: 1 },
            ...(current.deal.rollbackReportedAt ? { rollbackReports: { increment: 1 } } : {}),
            badgesJson: badges,
          },
        });

        if (["ACTIVE", "RESERVED"].includes(current.deal.listing.status)) {
          await tx.listing.update({
            where: { id: current.deal.listingId },
            data: { status: "FROZEN", reservedByDealId: null, reservationExpiresAt: null },
          });
        }
      } else if (nextStatus === "CANCELLED" && current.deal.listing.status === "RESERVED" && current.deal.listing.reservedByDealId === current.dealId) {
        const fresh = isListingOwnershipFresh(mapListing(current.deal.listing), LISTING_STALE_AFTER_MS, now);
        await tx.listing.update({
          where: { id: current.deal.listingId },
          data: {
            status: fresh ? "ACTIVE" : "STALE",
            reservedByDealId: null,
            reservationExpiresAt: null,
          },
        });
      }

      await tx.dealEvent.create({
        data: {
          dealId: current.dealId,
          type: "DISPUTE_RESOLVED",
          fromStatus: current.deal.status,
          toStatus: nextStatus,
          note: summary,
        },
      });
      await tx.auditLog.create({
        data: {
          actorUserId: actorId,
          action: "DISPUTE_RESOLVED",
          entityType: "Dispute",
          entityId: disputeId,
          afterJson: {
            outcome: resolution.outcome,
            dealStatus: nextStatus,
            sellerPenalized: resolution.outcome === "SELLER_FAULT",
          },
          reason: summary,
        },
      });
      await createOperationalAlertIfMissing(tx, {
        audience: "ADMIN",
        entityType: "Dispute",
        entityId: disputeId,
        title: "Dispute resolved",
        body: `${current.deal.publicCode} resolved as ${getDisputeResolutionOutcomeLabel(resolution.outcome)}.`,
        severity: "INFO",
        actionHref: `/deal/${current.dealId}`,
      });

      return dispute;
    });

    if (resolution.outcome === "SELLER_FAULT") {
      const dispute = await prisma.dispute.findUniqueOrThrow({ where: { id: disputeId }, select: { deal: { select: { sellerId: true } } } });
      await recalculatePrismaSellerTrust(dispute.deal.sellerId, "DISPUTE_RESOLVED");
    }
    return mapDispute(updated);
  },

  async freezeListing(listingId, actorUserId = "user-admin") {
    const prisma = getPrisma();
    const listing = await prisma.listing.findUniqueOrThrow({ where: { id: listingId } });
    const nextStatus = nextListingStatus(listing.status as Listing["status"], "FREEZE");
    await prisma.listing.update({
      where: { id: listingId },
      data: { status: nextStatus },
    });
    await prisma.auditLog.create({
      data: {
        actorUserId: await safeActorId(actorUserId),
        action: "LISTING_FREEZE",
        entityType: "Listing",
        entityId: listingId,
        reason: `Admin froze listing from ${listing.status}.`,
      },
    });
  },

  async banSeller(sellerId, actorUserId = "user-admin") {
    const prisma = getPrisma();
    const seller = await prisma.sellerProfile.findUniqueOrThrow({ where: { id: sellerId }, include: { user: true } });
    const badges = jsonStringArray(seller.badgesJson).filter((badge) => badge !== "No Recent Disputes");
    if (!badges.includes("Suspended")) badges.push("Suspended");

    await prisma.sellerProfile.update({
      where: { id: sellerId },
      data: {
        isBanned: true,
        badgesJson: badges,
      },
    });
    await prisma.auditLog.create({
      data: {
        actorUserId: await safeActorId(actorUserId),
        action: "SELLER_BANNED",
        entityType: "SellerProfile",
        entityId: sellerId,
        reason: "Manual trust operations action.",
      },
    });
    await recalculatePrismaSellerTrust(sellerId, "SELLER_BANNED");
  },

  async declareSellerUpi(sellerId, input, actorUserId = "user-admin") {
    if (!input.upiEncrypted) throw new Error("Encrypted seller UPI data is required for the Prisma repository.");
    const prisma = getPrisma();
    const actorId = await safeActorId(actorUserId);

    await prisma.$transaction(async (tx) => {
      const seller = await tx.sellerProfile.findUniqueOrThrow({ where: { id: sellerId } });
      if (seller.isBanned) throw new Error("A suspended seller cannot update payment identity.");
      const badges = uniqueStrings([...jsonStringArray(seller.badgesJson), "UPI Declared"]);

      await tx.sellerProfile.update({
        where: { id: sellerId },
        data: {
          upiEncrypted: input.upiEncrypted,
          upiMasked: input.upiMasked,
          upiStatus: "UPI_DECLARED",
          badgesJson: badges,
        },
      });
      await tx.auditLog.create({
        data: {
          actorUserId: actorId,
          action: "SELLER_UPI_DECLARED",
          entityType: "SellerProfile",
          entityId: sellerId,
          beforeJson: { upiStatus: seller.upiStatus, upiMasked: seller.upiMasked },
          afterJson: { upiStatus: "UPI_DECLARED", upiMasked: input.upiMasked },
          reason: "Seller declared a direct UPI payment identity; declaration is not independent verification.",
        },
      });
    });

    await recalculatePrismaSellerTrust(sellerId, "PAYMENT_IDENTITY_DECLARED");
    const refreshed = await prisma.sellerProfile.findUniqueOrThrow({ where: { id: sellerId }, include: { user: true } });
    return mapSeller(refreshed);
  },

  async updateSellerTransactionLimit(sellerId, input, actorUserId = "user-admin") {
    const prisma = getPrisma();
    const actorId = await safeActorId(actorUserId);
    await prisma.$transaction(async (tx) => {
      const seller = await tx.sellerProfile.findUniqueOrThrow({
        where: { id: sellerId },
        include: { user: true },
      });
      const before = {
        transactionLimitTierOverride: seller.transactionLimitTierOverride,
        manualMaxSingleDirectP2PInr: seller.manualMaxSingleDirectP2PInr,
        manualMaxActiveExposureInr: seller.manualMaxActiveExposureInr,
        transactionLimitNote: seller.transactionLimitNote,
      };
      const updatedSeller = await tx.sellerProfile.update({
        where: { id: sellerId },
        data: {
          transactionLimitTierOverride: input.transactionLimitTierOverride,
          manualMaxSingleDirectP2PInr: input.manualMaxSingleDirectP2PInr,
          manualMaxActiveExposureInr: input.manualMaxActiveExposureInr,
          transactionLimitNote: input.transactionLimitNote,
          transactionLimitReviewedAt: new Date(),
          adminReviewed: true,
        },
        include: { user: true },
      });

      await tx.auditLog.create({
        data: {
          actorUserId: actorId,
          action: "SELLER_LIMIT_REVIEW",
          entityType: "SellerProfile",
          entityId: sellerId,
          beforeJson: before,
          afterJson: {
            transactionLimitTierOverride: input.transactionLimitTierOverride,
            manualMaxSingleDirectP2PInr: input.manualMaxSingleDirectP2PInr,
            manualMaxActiveExposureInr: input.manualMaxActiveExposureInr,
            transactionLimitNote: input.transactionLimitNote,
          },
          reason: input.transactionLimitNote ?? "Manual transaction limit review.",
        },
      });

      return updatedSeller;
    });

    await recalculatePrismaSellerTrust(sellerId, "LIMIT_REVIEW");
    const refreshed = await prisma.sellerProfile.findUniqueOrThrow({ where: { id: sellerId }, include: { user: true } });
    return mapSeller(refreshed);
  },

  async createHighValueConsultationRequest(input) {
    const parsed = validateHighValueConsultationRequest(input);
    const prisma = getPrisma();
    const request = await prisma.highValueConsultationRequest.create({
      data: {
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
      },
    });

    await prisma.auditLog.create({
      data: {
        action: "HIGH_VALUE_CONSULTATION_REQUESTED",
        entityType: "HighValueConsultationRequest",
        entityId: request.id,
        reason: buildConsultationAuditReason(mapConsultationRequest(request)),
      },
    });
    await createOperationalAlertIfMissing(prisma, {
      audience: "ADMIN",
      entityType: "HighValueConsultationRequest",
      entityId: request.id,
      title: "High-value consultation requested",
      body: `${request.requesterName} requested representative help for ${request.itemName} at INR ${request.estimatedValueInr}.`,
      severity: "ACTION",
      actionHref: "/admin",
    });

    return mapConsultationRequest(request);
  },

  async updateHighValueConsultationRequest(id, input, actorUserId = "user-admin") {
    const prisma = getPrisma();
    const actorId = await safeActorId(actorUserId);
    const request = await prisma.highValueConsultationRequest.update({
      where: { id },
      data: {
        status: input.status,
        adminNote: input.adminNote,
        representativeName: input.representativeName,
        serviceFeeInr: input.serviceFeeInr,
        representativeChecklistJson: input.representativeChecklist,
        reviewedAt: new Date(),
      },
    });

    await prisma.auditLog.create({
      data: {
        actorUserId: actorId,
        action: "HIGH_VALUE_CONSULTATION_REVIEW",
        entityType: "HighValueConsultationRequest",
        entityId: request.id,
        reason: input.adminNote ?? buildConsultationAuditReason(mapConsultationRequest(request)),
      },
    });

    if (input.status === "ACCEPTED") {
      await this.ensureRepresentativeTradeSession(id, actorUserId);
    }

    return mapConsultationRequest(request);
  },

  async ensureRepresentativeTradeSession(requestId, actorUserId = "user-admin") {
    const prisma = getPrisma();
    const actorId = await safeActorId(actorUserId);
    const session = await prisma.$transaction(async (tx) => {
      const request = await tx.highValueConsultationRequest.findUniqueOrThrow({
        where: { id: requestId },
      });
      if (request.status !== "ACCEPTED") {
        throw new Error("Consultation request must be accepted before opening a representative session.");
      }

      const existing = await tx.representativeTradeSession.findUnique({
        where: { consultationRequestId: requestId },
      });
      if (existing) return existing;

      const created = await tx.representativeTradeSession.create({
        data: {
          consultationRequestId: request.id,
          listingId: request.listingId,
          sellerId: request.sellerId,
          itemName: request.itemName,
          estimatedValueInr: request.estimatedValueInr,
          representativeName: request.representativeName ?? "SkinSherpa Ops",
          serviceFeeInr: request.serviceFeeInr,
          status: "DRAFT",
          completedStepsJson: getInitialRepresentativeTradeSessionSteps(jsonStringArray(request.representativeChecklistJson)),
          paymentRoute: jsonStringArray(request.representativeChecklistJson).includes("payment_route_approved")
            ? "Payment route approved during consultation review."
            : null,
          releasePlan: jsonStringArray(request.representativeChecklistJson).includes("release_plan_agreed")
            ? "Release sequence agreed during consultation review."
            : null,
          adminNote: request.adminNote,
        },
      });

      await tx.auditLog.create({
        data: {
          actorUserId: actorId,
          action: "REPRESENTATIVE_TRADE_SESSION_OPENED",
          entityType: "RepresentativeTradeSession",
          entityId: created.id,
          reason: `Opened representative session for ${request.itemName}.`,
        },
      });
      await createOperationalAlertIfMissing(tx, {
        audience: "REPRESENTATIVE",
        entityType: "RepresentativeTradeSession",
        entityId: created.id,
        title: "Representative session opened",
        body: `${created.itemName} is ready for assisted escrow coordination.`,
        severity: "ACTION",
        actionHref: `/concierge/session/${created.id}`,
      });

      return created;
    });

    return mapRepresentativeTradeSession(session);
  },

  async updateRepresentativeTradeSession(id, input, actorUserId = "user-admin") {
    const prisma = getPrisma();
    const actorId = await safeActorId(actorUserId);
    const update = validateRepresentativeTradeSessionUpdate(input);
    const updated = await prisma.$transaction(async (tx) => {
      const session = await tx.representativeTradeSession.update({
        where: { id },
        data: {
          status: update.status,
          completedStepsJson: update.completedSteps,
          paymentRoute: update.paymentRoute,
          releasePlan: update.releasePlan,
          adminNote: update.adminNote,
          completedAt: update.status === "COMPLETED" || update.status === "CANCELLED" ? new Date() : null,
        },
      });

      await tx.auditLog.create({
        data: {
          actorUserId: actorId,
          action: "REPRESENTATIVE_TRADE_SESSION_UPDATED",
          entityType: "RepresentativeTradeSession",
          entityId: session.id,
          afterJson: {
            status: update.status,
            completedSteps: update.completedSteps,
          },
          reason: update.adminNote ?? `Representative session moved to ${update.status}.`,
        },
      });
      if (update.status === "READY_TO_EXECUTE") {
        await createOperationalAlertIfMissing(tx, {
          audience: "ADMIN",
          entityType: "RepresentativeTradeSession",
          entityId: session.id,
          title: "Representative session ready to execute",
          body: `${session.itemName} has all required representative checklist steps complete.`,
          severity: "ACTION",
          actionHref: `/concierge/session/${session.id}`,
        });
      }
      if (update.status === "COMPLETED") {
        await createOperationalAlertIfMissing(tx, {
          audience: "ADMIN",
          entityType: "RepresentativeTradeSession",
          entityId: session.id,
          title: "Representative session completed",
          body: `${session.itemName} was completed with representative coordination.`,
          severity: "INFO",
          actionHref: `/concierge/session/${session.id}`,
        });
      }

      return session;
    });

    return mapRepresentativeTradeSession(updated);
  },
};

function mapUser(user: { id: string; displayName: string; steamId64: string; steamProfileUrl: string; avatarUrl: string | null; role: string }): User {
  return {
    id: user.id,
    displayName: user.displayName,
    steamId64: user.steamId64,
    steamProfileUrl: user.steamProfileUrl,
    avatarUrl: user.avatarUrl ?? "",
    role: user.role as User["role"],
  };
}

function mapSeller(seller: SellerRecord): SellerProfile {
  return {
    id: seller.id,
    userId: seller.userId,
    displayName: seller.user.displayName,
    trustTier: seller.trustTier as SellerProfile["trustTier"],
    trustScore: seller.trustScore,
    finalizedDeals: seller.finalizedDeals,
    disputeCount: seller.disputeCount,
    rollbackReports: seller.rollbackReports,
    phoneVerified: jsonStringArray(seller.badgesJson).includes("Phone Verified"),
    upiStatus: seller.upiStatus as SellerProfile["upiStatus"],
    upiMasked: seller.upiMasked ?? "Not declared",
    upiFull: seller.upiEncrypted ? decryptSellerUpi(seller.upiEncrypted) : seller.upiMasked ?? "Not declared",
    badges: jsonStringArray(seller.badgesJson),
    isBanned: seller.isBanned,
    adminReviewed: seller.adminReviewed,
    transactionLimitTierOverride: seller.transactionLimitTierOverride,
    manualMaxSingleDirectP2PInr: seller.manualMaxSingleDirectP2PInr,
    manualMaxActiveExposureInr: seller.manualMaxActiveExposureInr,
    transactionLimitNote: seller.transactionLimitNote,
    transactionLimitReviewedAt: seller.transactionLimitReviewedAt,
  };
}

function mapListing(listing: ListingRecord): Listing {
  return {
    id: listing.id,
    sellerId: listing.sellerId,
    item: {
      id: `item-${listing.assetId}`,
      assetId: listing.assetId,
      classId: listing.assetClassId ?? undefined,
      instanceId: listing.assetInstanceId ?? undefined,
      marketHashName: listing.marketHashName,
      wear: listing.wear,
      floatValue: listing.floatValue ?? undefined,
      pattern: listing.pattern ?? undefined,
      stickers: jsonStringArray(listing.stickersJson),
      inspectLink: listing.inspectLink,
      imageUrl: listing.imageUrl ?? "/skins/ak-redline.svg",
      category: listing.category,
      tradable: listing.tradable ?? undefined,
      marketable: listing.marketable ?? undefined,
    },
    askingPriceInr: listing.askingPriceInr,
    fairLowInr: listing.fairLowInr,
    fairHighInr: listing.fairHighInr,
    steamReferenceInr: listing.steamReferenceInr,
    globalCashLowInr: listing.globalCashLowInr,
    globalCashHighInr: listing.globalCashHighInr,
    liquidityGrade: listing.liquidityGrade as Listing["liquidityGrade"],
    confidence: listing.confidence as Listing["confidence"],
    priceObservedAt: listing.priceObservedAt ?? undefined,
    priceSourceCount: listing.priceSourceCount,
    priceObservationCount: listing.priceObservationCount,
    pricingRationale: jsonStringArray(listing.pricingRationaleJson),
    status: listing.status as Listing["status"],
    ownershipVerifiedAt: listing.ownershipVerifiedAt,
    ownershipVerificationStatus: listing.ownershipVerificationStatus as Listing["ownershipVerificationStatus"],
    ownershipVerificationFailureReason: listing.ownershipVerificationFailureReason ?? undefined,
    ownershipVerificationSource: listing.ownershipVerificationSource ?? undefined,
    reservedByDealId: listing.reservedByDealId ?? undefined,
    reservationExpiresAt: listing.reservationExpiresAt ?? undefined,
    createdAt: listing.createdAt,
  };
}

function mapListingWithStaleness(listing: ListingRecord, nowInput?: Date | number): Listing {
  const now = nowInput instanceof Date ? nowInput : new Date();
  const mapped = mapListing(listing);
  if (mapped.status === "ACTIVE" && !isListingOwnershipFresh(mapped, LISTING_STALE_AFTER_MS, now)) {
    return {
      ...mapped,
      status: "STALE",
      ownershipVerificationStatus: "STALE",
      ownershipVerificationFailureReason: "Ownership verification is older than 24 hours.",
    };
  }
  return mapped;
}

function mapListingOffer(record: ListingOfferRecord): ListingOffer {
  return {
    id: record.id,
    listingId: record.listingId,
    buyerId: record.buyerId,
    sellerId: record.sellerId,
    status: record.status,
    currentAmountInr: record.currentAmountInr,
    expiresAt: record.expiresAt,
    dealId: record.dealId ?? undefined,
    acceptedAt: record.acceptedAt ?? undefined,
    createdAt: record.createdAt,
    updatedAt: record.updatedAt,
    events: record.events.map((event) => ({
      id: event.id,
      offerId: event.offerId,
      actorUserId: event.actorUserId ?? undefined,
      actorRole: event.actorRole,
      type: event.type,
      fromStatus: event.fromStatus ?? undefined,
      toStatus: event.toStatus,
      amountInr: event.amountInr ?? undefined,
      note: event.note ?? undefined,
      createdAt: event.createdAt,
    })),
  };
}

function mapOfferContext(record: ListingOfferRecord) {
  return {
    offer: mapListingOffer(record),
    listing: mapListingWithStaleness(record.listing),
    seller: buildMarketplaceSellerSummary(mapSeller(record.seller)),
    buyer: mapUser(record.buyer),
  };
}

function mapListingOwnershipVerification(
  verification: ListingOwnershipVerificationRecord,
): ListingOwnershipVerification {
  return {
    id: verification.id,
    listingId: verification.listingId,
    trigger: verification.trigger as ListingOwnershipVerification["trigger"],
    status: verification.status as ListingOwnershipVerification["status"],
    source: verification.source,
    expectedAssetId: verification.expectedAssetId,
    observedAssetId: verification.observedAssetId ?? undefined,
    failureReason: verification.failureReason ?? undefined,
    checkedAt: verification.checkedAt,
    actorSteamId64: verification.actorSteamId64 ?? undefined,
  };
}

function mapDeal(deal: DealRecord): Deal {
  return {
    id: deal.id,
    publicCode: deal.publicCode,
    listingId: deal.listingId,
    buyerId: deal.buyerId,
    sellerId: deal.sellerId,
    agreedPriceInr: deal.agreedPriceInr,
    expectedAssetId: deal.expectedAssetId,
    status: deal.status as DealStatus,
    safetyScore: deal.safetyScore,
    verdict: deal.verdict as Deal["verdict"],
    riskAcceptedAt: deal.riskAcceptedAt ?? undefined,
    termsConfirmedAt: deal.termsConfirmedAt ?? undefined,
    paymentProofUploadedAt: deal.paymentProofUploadedAt ?? undefined,
    sellerConfirmedPaymentAt: deal.sellerConfirmedPaymentAt ?? undefined,
    tradeSentAt: deal.tradeSentAt ?? undefined,
    tradeAcceptedAt: deal.tradeAcceptedAt ?? undefined,
    finalizationAvailableAt: deal.finalizationAvailableAt ?? undefined,
    finalizedAt: deal.finalizedAt ?? undefined,
    disputedAt: deal.disputedAt ?? undefined,
    reservationExpiresAt: deal.reservationExpiresAt ?? undefined,
    reservationReleasedAt: deal.reservationReleasedAt ?? undefined,
    cancelledAt: deal.cancelledAt ?? undefined,
    cancelledByUserId: deal.cancelledByUserId ?? undefined,
    cancellationReason: deal.cancellationReason ?? undefined,
    tradeOfferUrl: deal.tradeOfferUrl ?? undefined,
    tradeOfferId: deal.tradeOfferId ?? undefined,
    tradeSubmittedAssetId: deal.tradeSubmittedAssetId ?? undefined,
    receivedAssetId: deal.receivedAssetId ?? undefined,
    rollbackReportedAt: deal.rollbackReportedAt ?? undefined,
    rollbackReportedByUserId: deal.rollbackReportedByUserId ?? undefined,
    rollbackReason: deal.rollbackReason ?? undefined,
    events: deal.events.map(mapDealEvent),
    evidence: deal.evidence.map(mapEvidence),
    dispute: deal.dispute ? mapDispute(deal.dispute) : undefined,
  };
}

function mapDealContext(record: DealRecord): DealContext {
  const deal = mapDeal(record);
  const listing = mapListing(record.listing);
  const seller = mapSeller(record.seller);
  const buyer = mapUser(record.buyer);
  return {
    deal,
    listing,
    seller,
    buyer,
    radar: buildRiskRadar(dealRiskInput(listing, seller, deal.agreedPriceInr)),
  };
}

function mapDealEvent(event: { id: string; dealId: string; type: string; fromStatus: string | null; toStatus: string; note: string; createdAt: Date }): DealEvent {
  return {
    id: event.id,
    dealId: event.dealId,
    type: event.type,
    fromStatus: event.fromStatus ? (event.fromStatus as DealStatus) : undefined,
    toStatus: event.toStatus as DealStatus,
    note: event.note,
    createdAt: event.createdAt,
  };
}

function mapEvidence(evidence: {
  id: string;
  dealId: string;
  type: string;
  label: string;
  storageKey: string | null;
  metadataJson: Prisma.JsonValue | null;
  createdAt: Date;
}): Evidence {
  return {
    id: evidence.id,
    dealId: evidence.dealId,
    type: evidence.type as Evidence["type"],
    label: evidence.label,
    storageKey: evidence.storageKey ?? undefined,
    metadata: typeof evidence.metadataJson === "string" ? evidence.metadataJson : formatPaymentProofEvidence(evidence.metadataJson),
    createdAt: evidence.createdAt,
  };
}

function mapAdminDisputeCase(record: AdminDisputeRecord) {
  return {
    dispute: mapDispute(record),
    deal: mapDeal(record.deal),
    listing: mapListing(record.deal.listing),
    seller: mapSeller(record.deal.seller),
    buyer: mapUser(record.deal.buyer),
  };
}

function mapAdminPaymentProofReview(record: AdminPaymentProofReviewRecord) {
  const deal = mapDeal(record.deal);
  return {
    review: mapPaymentProofReview(record),
    deal,
    listing: mapListing(record.deal.listing),
    seller: mapSeller(record.deal.seller),
    buyer: mapUser(record.deal.buyer),
    evidence: record.evidence ? mapEvidence(record.evidence) : undefined,
  };
}

function mapPaymentProofReview(review: {
  id: string;
  dealId: string;
  evidenceId: string | null;
  status: string;
  submittedAt: Date;
  reviewedAt: Date | null;
  reviewerUserId: string | null;
  reviewNote: string | null;
  createdAt: Date;
}): PaymentProofReview {
  return {
    id: review.id,
    dealId: review.dealId,
    evidenceId: review.evidenceId ?? undefined,
    status: review.status as PaymentProofReview["status"],
    submittedAt: review.submittedAt,
    reviewedAt: review.reviewedAt ?? undefined,
    reviewerUserId: review.reviewerUserId ?? undefined,
    reviewNote: review.reviewNote ?? undefined,
    createdAt: review.createdAt,
  };
}

function mapDispute(dispute: { id: string; dealId: string; category: string; status: string; summary: string; createdAt: Date; resolvedAt?: Date | null }): Dispute {
  return {
    id: dispute.id,
    dealId: dispute.dealId,
    category: dispute.category,
    status: dispute.status as Dispute["status"],
    summary: dispute.summary,
    createdAt: dispute.createdAt,
    resolvedAt: dispute.resolvedAt ?? undefined,
  };
}

function mapAuditLog(log: AuditRecord): AuditLog {
  return {
    id: log.id,
    actorUserId: log.actorUserId ?? "",
    action: log.action,
    entityType: log.entityType,
    entityId: log.entityId,
    reason: log.reason ?? "",
    createdAt: log.createdAt,
  };
}

function mapOperationalAlert(alert: OperationalAlertRecord): OperationalAlert {
  return {
    id: alert.id,
    audience: alert.audience as OperationalAlert["audience"],
    userId: alert.userId ?? undefined,
    entityType: alert.entityType,
    entityId: alert.entityId,
    title: alert.title,
    body: alert.body,
    severity: alert.severity as OperationalAlert["severity"],
    status: alert.status as OperationalAlert["status"],
    actionHref: alert.actionHref ?? undefined,
    createdAt: alert.createdAt,
    acknowledgedAt: alert.acknowledgedAt ?? undefined,
    resolvedAt: alert.resolvedAt ?? undefined,
    deliveries: alert.deliveries.map(mapAlertDelivery),
  };
}

function mapAlertDelivery(delivery: AlertDeliveryRecord) {
  return {
    id: delivery.id,
    alertId: delivery.alertId,
    channel: delivery.channel as OperationalAlert["deliveries"][number]["channel"],
    destination: delivery.destination,
    status: delivery.status as OperationalAlert["deliveries"][number]["status"],
    attemptCount: delivery.attemptCount,
    lastError: delivery.lastError ?? undefined,
    nextAttemptAt: delivery.nextAttemptAt ?? undefined,
    sentAt: delivery.sentAt ?? undefined,
    createdAt: delivery.createdAt,
    updatedAt: delivery.updatedAt,
  };
}

function mapConsultationRequest(request: ConsultationRecord): HighValueConsultationRequest {
  return {
    id: request.id,
    listingId: request.listingId ?? undefined,
    sellerId: request.sellerId ?? undefined,
    requesterRole: request.requesterRole as HighValueConsultationRequest["requesterRole"],
    requesterName: request.requesterName,
    contact: request.contact,
    steamProfileUrl: request.steamProfileUrl ?? undefined,
    itemName: request.itemName,
    estimatedValueInr: request.estimatedValueInr,
    serviceType: request.serviceType as HighValueConsultationRequest["serviceType"],
    status: request.status as ConsultationStatus,
    notes: request.notes ?? undefined,
    adminNote: request.adminNote ?? undefined,
    representativeName: request.representativeName ?? undefined,
    serviceFeeInr: request.serviceFeeInr ?? undefined,
    representativeChecklist: jsonStringArray(request.representativeChecklistJson),
    reviewedAt: request.reviewedAt ?? undefined,
    createdAt: request.createdAt,
  };
}

function mapRepresentativeTradeSession(session: RepresentativeTradeSessionRecord): RepresentativeTradeSession {
  return {
    id: session.id,
    consultationRequestId: session.consultationRequestId,
    listingId: session.listingId ?? undefined,
    sellerId: session.sellerId ?? undefined,
    itemName: session.itemName,
    estimatedValueInr: session.estimatedValueInr,
    representativeName: session.representativeName,
    serviceFeeInr: session.serviceFeeInr ?? undefined,
    status: session.status as RepresentativeTradeSession["status"],
    completedSteps: jsonStringArray(session.completedStepsJson),
    paymentRoute: session.paymentRoute ?? undefined,
    releasePlan: session.releasePlan ?? undefined,
    adminNote: session.adminNote ?? undefined,
    openedAt: session.openedAt,
    completedAt: session.completedAt ?? undefined,
    createdAt: session.createdAt,
  };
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

async function findListingsForSkinCheck(marketHashName: string) {
  return getPrisma().listing.findMany({
    where: {
      marketHashName: { equals: marketHashName, mode: "insensitive" },
      status: "ACTIVE",
    },
    include: { seller: { include: { user: true } } },
    orderBy: { createdAt: "desc" },
    take: 25,
  });
}

async function getObservationPricing(
  marketHashName: string,
  askingPriceInr: number,
  liquidityHint?: Listing["liquidityGrade"],
) {
  const observations = await getPrisma().priceObservation.findMany({
    where: {
      marketHashName: { equals: marketHashName, mode: "insensitive" },
    },
    orderBy: { observedAt: "desc" },
    take: 100,
  });

  return estimateObservationFairValue({
    marketHashName,
    askingPriceInr,
    liquidityHint,
    observations: observations.map(
      (observation): IndependentPriceObservation => ({
        marketHashName: observation.marketHashName,
        priceInr: observation.priceInr,
        source: observation.source,
        market: observation.market,
        reliability: observation.reliability,
        liquidityGrade: observation.liquidityGrade,
        confidence: observation.confidence,
        observedAt: observation.observedAt,
      }),
    ),
  });
}

function mapSkinCheckPricing(
  marketHashName: string,
  pricing: NonNullable<Awaited<ReturnType<typeof getObservationPricing>>>,
): SkinCheckPricing {
  return {
    marketHashName,
    fairLowInr: pricing.indiaCashRangeInr.low,
    fairHighInr: pricing.indiaCashRangeInr.high,
    negotiationTargetInr: pricing.negotiationTargetInr,
    steamReferenceInr: pricing.steamReferenceInr,
    globalCashLowInr: pricing.globalCashRangeInr.low,
    globalCashHighInr: pricing.globalCashRangeInr.high,
    liquidityGrade: pricing.liquidityGrade,
    confidence: pricing.confidence,
    observedAt: pricing.observedAt,
    sourceCount: pricing.sourceCount,
    observationCount: pricing.observationCount,
    sourceNames: pricing.sourceNames,
    rationale: pricing.rationale,
  };
}

function specialistLiquidityHint(category: string): Listing["liquidityGrade"] | undefined {
  return /knife|glove/i.test(category) ? "SPECIALIST" : undefined;
}

async function ensureSellerBadge(sellerId: string, badge: string) {
  const prisma = getPrisma();
  const seller = await prisma.sellerProfile.findUnique({ where: { id: sellerId } });
  if (!seller) return;

  const badges = jsonStringArray(seller.badgesJson);
  if (badges.includes(badge)) return;

  await prisma.sellerProfile.update({
    where: { id: sellerId },
    data: { badgesJson: [...badges, badge] },
  });
}

async function safeActorId(actorUserId: string) {
  const actor = await getPrisma().user.findFirst({
    where: {
      OR: [{ id: actorUserId }, { steamId64: actorUserId }],
    },
  });
  return actor?.id;
}

type OperationalAlertWriter = Pick<Prisma.TransactionClient, "operationalAlert" | "alertDelivery">;

async function createOperationalAlertIfMissing(client: OperationalAlertWriter, input: OperationalAlertInput) {
  const parsed = validateOperationalAlertInput(input);
  const existing = await client.operationalAlert.findFirst({
    where: {
      audience: parsed.audience,
      entityType: parsed.entityType,
      entityId: parsed.entityId,
      title: parsed.title,
      status: "OPEN",
    },
    include: operationalAlertInclude,
  });
  if (existing) {
    await ensureAlertDeliveryOutbox(client, existing);
    return client.operationalAlert.findUniqueOrThrow({ where: { id: existing.id }, include: operationalAlertInclude });
  }

  const created = await client.operationalAlert.create({
    data: {
      audience: parsed.audience,
      userId: parsed.userId,
      entityType: parsed.entityType,
      entityId: parsed.entityId,
      title: parsed.title,
      body: parsed.body,
      severity: parsed.severity,
      actionHref: parsed.actionHref,
    },
  });
  await ensureAlertDeliveryOutbox(client, { ...created, deliveries: [] });
  return client.operationalAlert.findUniqueOrThrow({ where: { id: created.id }, include: operationalAlertInclude });
}

async function ensureAlertDeliveryOutbox(client: OperationalAlertWriter, alert: Pick<OperationalAlertRecord, "id" | "audience" | "userId" | "deliveries">) {
  if (alert.deliveries.length > 0) return;

  const now = new Date();
  await client.alertDelivery.createMany({
    data: buildAlertDeliveryDrafts(
      {
        audience: alert.audience as OperationalAlert["audience"],
        userId: alert.userId ?? undefined,
      },
      now,
    ).map((draft) => ({
      alertId: alert.id,
      channel: draft.channel,
      destination: draft.destination,
      status: draft.status,
      attemptCount: draft.attemptCount ?? 0,
      lastError: draft.lastError,
      nextAttemptAt: draft.nextAttemptAt,
      sentAt: draft.sentAt,
    })),
  });
}

type SellerExposureReader = Pick<Prisma.TransactionClient, "listing" | "deal">;

async function getSellerTransactionExposure(sellerId: string, prisma: SellerExposureReader = getPrisma()) {
  const [activeListings, liveDeals, openDealCount] = await Promise.all([
    prisma.listing.aggregate({
      where: { sellerId, status: "ACTIVE" },
      _sum: { askingPriceInr: true },
    }),
    prisma.deal.aggregate({
      where: {
        sellerId,
        status: { notIn: ["FINALIZED", "CANCELLED"] },
      },
      _sum: { agreedPriceInr: true },
    }),
    prisma.deal.count({
      where: {
        sellerId,
        status: { notIn: ["FINALIZED", "CANCELLED", "DISPUTED"] },
      },
    }),
  ]);

  return {
    activeListingValueInr: activeListings._sum.askingPriceInr ?? 0,
    liveDealValueInr: liveDeals._sum.agreedPriceInr ?? 0,
    openDealCount,
  };
}

async function createOfferAlerts(
  client: OperationalAlertWriter,
  record: ListingOfferRecord,
  kind: OfferNotificationKind,
  options: {
    actorRole?: "BUYER" | "SELLER" | "ADMIN" | "SYSTEM";
    dealId?: string;
    reviewReason?: string;
  } = {},
) {
  const alerts = buildOfferAlerts({
    kind,
    offerId: record.id,
    itemName: record.listing.marketHashName,
    amountInr: record.currentAmountInr,
    buyerUserId: record.buyerId,
    sellerUserId: record.seller.userId,
    actorRole: options.actorRole,
    dealId: options.dealId,
    reviewReason: options.reviewReason,
  });
  for (const alert of alerts) await createOperationalAlertIfMissing(client, alert);
}

async function reservePrismaListingForDeal(
  tx: Prisma.TransactionClient,
  listing: ListingRecord,
  dealId: string,
  reservationExpiresAt: Date | undefined,
  actorUserId: string,
  excludedOfferId?: string,
) {
  const reserved = await tx.listing.updateMany({
    where: { id: listing.id, status: "ACTIVE", reservedByDealId: null },
    data: {
      status: "RESERVED",
      reservedByDealId: dealId,
      reservationExpiresAt,
    },
  });
  if (reserved.count !== 1) throw new Error("Listing was reserved by another deal. Refresh and try again.");

  const competingOffers = await tx.listingOffer.findMany({
    where: {
      listingId: listing.id,
      id: excludedOfferId ? { not: excludedOfferId } : undefined,
      status: { in: ["OPEN", "AWAITING_BUYER"] },
    },
    include: listingOfferInclude,
  });
  if (competingOffers.length > 0) {
    await tx.listingOffer.updateMany({
      where: { id: { in: competingOffers.map((offer) => offer.id) }, status: { in: ["OPEN", "AWAITING_BUYER"] } },
      data: { status: "CLOSED_LISTING_RESERVED" },
    });
    await tx.listingOfferEvent.createMany({
      data: competingOffers.map((offer) => ({
        offerId: offer.id,
        actorRole: "SYSTEM" as const,
        type: "OFFER_CLOSED_LISTING_RESERVED",
        fromStatus: offer.status,
        toStatus: "CLOSED_LISTING_RESERVED" as const,
        amountInr: offer.currentAmountInr,
        note: `Exact asset reserved by deal ${dealId}.`,
      })),
    });
    for (const offer of competingOffers) {
      await createOperationalAlertIfMissing(tx, {
        audience: "BUYER",
        userId: offer.buyerId,
        entityType: "ListingOffer",
        entityId: offer.id,
        title: "Offer closed: item reserved",
        body: `${listing.marketHashName} was reserved for another agreed deal.`,
        severity: "INFO",
        actionHref: "/dashboard?view=offers",
      });
    }
  }

  await tx.auditLog.create({
    data: {
      actorUserId,
      action: "LISTING_RESERVED_FOR_DEAL",
      entityType: "Listing",
      entityId: listing.id,
      beforeJson: { status: listing.status, reservedByDealId: listing.reservedByDealId },
      afterJson: { status: "RESERVED", reservedByDealId: dealId, reservationExpiresAt },
      reason: `Reserved exact asset ${listing.assetId} for one deal room.`,
    },
  });
}

async function getLockedPrismaDeal(tx: Prisma.TransactionClient, dealId: string) {
  let current = await tx.deal.findUnique({ where: { id: dealId }, include: dealInclude });
  if (!current) throw new Error("Deal not found.");
  await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${current.listingId}))`;
  current = await tx.deal.findUnique({ where: { id: dealId }, include: dealInclude });
  if (!current) throw new Error("Deal not found.");
  return current;
}

function assertPrismaDealReservation(current: DealRecord) {
  if (
    current.listing.status !== "RESERVED" ||
    current.listing.reservedByDealId !== current.id ||
    current.listing.assetId !== current.expectedAssetId
  ) {
    throw new Error("Exact-asset reservation mismatch blocks deal progression.");
  }
}

async function cancelPrismaDeal(
  tx: Prisma.TransactionClient,
  current: DealRecord,
  input: {
    actorUserId?: string;
    actorRole: "BUYER" | "SELLER" | "ADMIN" | "SYSTEM";
    reason: string;
    now?: Date;
  },
) {
  const now = input.now ?? new Date();
  const domainDeal = mapDeal(current);
  assertDealCancellationAllowed(domainDeal, input.actorRole, input.reason, now);
  const reason = input.reason.trim().slice(0, 500);
  const fresh = isListingOwnershipFresh(mapListing(current.listing), LISTING_STALE_AFTER_MS, now);

  await tx.listing.updateMany({
    where: { id: current.listingId, status: "RESERVED", reservedByDealId: current.id },
    data: {
      status: fresh ? "ACTIVE" : "STALE",
      reservedByDealId: null,
      reservationExpiresAt: null,
      ...(!fresh
        ? {
            ownershipVerificationStatus: "STALE" as const,
            ownershipVerificationFailureReason: "Ownership must be refreshed after the deal reservation ended.",
          }
        : {}),
    },
  });
  await tx.deal.update({
    where: { id: current.id },
    data: {
      status: "CANCELLED",
      reservationExpiresAt: null,
      reservationReleasedAt: now,
      cancelledAt: now,
      cancelledByUserId: input.actorUserId,
      cancellationReason: reason,
    },
  });
  await tx.dealEvent.create({
    data: {
      dealId: current.id,
      type: input.actorRole === "SYSTEM" ? "DEAL_RESERVATION_EXPIRED" : "DEAL_CANCELLED",
      fromStatus: current.status,
      toStatus: "CANCELLED",
      note: getDealCancellationEventNote(input.actorRole, reason),
      metadataJson: { actorRole: input.actorRole, actorUserId: input.actorUserId ?? null, reason },
    },
  });
  await tx.auditLog.create({
    data: {
      actorUserId: input.actorUserId,
      action: input.actorRole === "SYSTEM" ? "DEAL_RESERVATION_EXPIRED" : "DEAL_CANCELLED",
      entityType: "Deal",
      entityId: current.id,
      beforeJson: { status: current.status, reservationExpiresAt: current.reservationExpiresAt },
      afterJson: { status: "CANCELLED", reservationReleasedAt: now },
      reason,
    },
  });
  for (const alert of [
    { audience: "BUYER" as const, userId: current.buyerId },
    { audience: "SELLER" as const, userId: current.seller.userId },
  ]) {
    await createOperationalAlertIfMissing(tx, {
      ...alert,
      entityType: "Deal",
      entityId: current.id,
      title: input.actorRole === "SYSTEM" ? "Deal room expired" : "Deal room cancelled",
      body: `${current.publicCode} released its exact-asset reservation. Reason: ${reason}`,
      severity: "INFO",
      actionHref: `/deal/${current.id}`,
    });
  }
  return tx.deal.findUniqueOrThrow({ where: { id: current.id }, include: dealInclude });
}

function isPrismaUniqueConstraintError(error: unknown) {
  return typeof error === "object" && error !== null && "code" in error && error.code === "P2002";
}

function jsonStringArray(value: Prisma.JsonValue | null | undefined) {
  if (!Array.isArray(value)) return [];
  return value.filter((item): item is string => typeof item === "string");
}

function uniqueStrings(values: string[]) {
  return Array.from(new Set(values));
}

async function recalculatePrismaSellerTrust(sellerId: string, trigger: TrustScoreSnapshotTrigger) {
  const prisma = getPrisma();
  const [seller, verifiedOwnershipCount] = await Promise.all([
    prisma.sellerProfile.findUniqueOrThrow({ where: { id: sellerId }, include: { user: true } }),
    prisma.listing.count({ where: { sellerId, ownershipVerificationStatus: "VERIFIED" } }),
  ]);
  const evaluation = evaluateSellerTrust(mapSeller(seller), verifiedOwnershipCount > 0);

  const [, snapshot] = await prisma.$transaction([
    prisma.sellerProfile.update({ where: { id: sellerId }, data: { trustScore: evaluation.score } }),
    prisma.trustScoreSnapshot.upsert({
      where: { sellerId_inputFingerprint: { sellerId, inputFingerprint: evaluation.inputFingerprint } },
      update: {},
      create: {
        sellerId,
        score: evaluation.score,
        modelVersion: evaluation.modelVersion,
        trigger,
        reasonsJson: evaluation.reasons as Prisma.InputJsonValue,
        inputsJson: evaluation.inputs as Prisma.InputJsonValue,
        inputFingerprint: evaluation.inputFingerprint,
      },
    }),
  ]);
  return mapTrustScoreSnapshot(snapshot);
}

function mapTrustScoreSnapshot(record: TrustScoreSnapshotRecord): TrustScoreSnapshot {
  return {
    id: record.id,
    sellerId: record.sellerId,
    score: record.score,
    modelVersion: record.modelVersion,
    trigger: trustSnapshotTrigger(record.trigger),
    reasons: parseTrustReasons(record.reasonsJson),
    inputFingerprint: record.inputFingerprint,
    createdAt: record.createdAt,
  };
}

function parseTrustReasons(value: Prisma.JsonValue): SellerTrustReason[] {
  if (!Array.isArray(value)) return [];
  return value.flatMap((entry) => {
    if (!entry || Array.isArray(entry) || typeof entry !== "object") return [];
    if (typeof entry.code !== "string" || typeof entry.label !== "string" || typeof entry.detail !== "string" || typeof entry.points !== "number") return [];
    if (entry.tone !== "POSITIVE" && entry.tone !== "CAUTION" && entry.tone !== "RISK") return [];
    return [{ code: entry.code, label: entry.label, detail: entry.detail, points: entry.points, tone: entry.tone }];
  });
}

function trustSnapshotTrigger(value: string): TrustScoreSnapshotTrigger {
  if (value === "SELLER_CONNECTED" || value === "OWNERSHIP_VERIFIED" || value === "DEAL_FINALIZED" || value === "DISPUTE_RESOLVED" || value === "SELLER_BANNED" || value === "PAYMENT_IDENTITY_DECLARED" || value === "LIMIT_REVIEW") return value;
  return "BACKFILL";
}

function mapPriceCoverageRequest(record: Prisma.PriceCoverageRequestGetPayload<object>): PriceCoverageRequest {
  return {
    id: record.id,
    marketHashName: record.marketHashName,
    normalizedMarketHashName: record.normalizedMarketHashName,
    status: record.status,
    requestCount: record.requestCount,
    firstRequestedAt: record.firstRequestedAt,
    lastRequestedAt: record.lastRequestedAt,
    lastSyncAttemptAt: record.lastSyncAttemptAt ?? undefined,
    lastObservedAt: record.lastObservedAt ?? undefined,
    lastError: record.lastError ?? undefined,
    expiresAt: record.expiresAt,
  };
}

function normalizePaymentProofReviewReason(value: string) {
  const reason = value.trim();
  if (!reason) {
    throw new Error("Enter a reason before rejecting payment proof.");
  }
  return reason.slice(0, 240);
}

function getDealTransitionUpdate(action: DealAction, now: Date) {
  if (action === "CONFIRM_TERMS") {
    return {
      toStatus: "TERMS_CONFIRMED" as DealStatus,
      eventType: "TERMS_CONFIRMED",
      note: "Buyer and seller independently confirmed the recorded item and INR price.",
      dealData: {
        status: "TERMS_CONFIRMED" as const,
        termsConfirmedAt: now,
        reservationExpiresAt: getDealReservationExpiresAt("TERMS_CONFIRMED", now),
      },
    };
  }

  if (action === "ACCEPT_RISK") {
    return {
      toStatus: "RISK_ACCEPTED" as DealStatus,
      eventType: "DIRECT_UPI_RISK_ACCEPTED",
      note: "Buyer accepted non-custodial direct UPI risk disclosure.",
      dealData: {
        status: "RISK_ACCEPTED" as const,
        riskAcceptedAt: now,
        reservationExpiresAt: getDealReservationExpiresAt("RISK_ACCEPTED", now),
      },
    };
  }

  if (action === "UPLOAD_PAYMENT_PROOF") {
    return {
      toStatus: "PAYMENT_PROOF_UPLOADED" as DealStatus,
      eventType: "PAYMENT_PROOF_UPLOADED",
      note: "Buyer uploaded UTR and payment screenshot evidence.",
      dealData: {
        status: "PAYMENT_PROOF_UPLOADED" as const,
        paymentProofUploadedAt: now,
        reservationExpiresAt: null,
      },
      evidenceData: {
        type: "PAYMENT_PROOF" as const,
        label: "UPI payment proof",
        metadataJson: "UTR captured with buyer screenshot placeholder.",
      },
    };
  }

  if (action === "SELLER_CONFIRM_PAYMENT") {
    return {
      toStatus: "SELLER_CONFIRMED_PAYMENT" as DealStatus,
      eventType: "SELLER_CONFIRMED_PAYMENT",
      note: "Seller marked direct UPI payment as received.",
      dealData: { status: "SELLER_CONFIRMED_PAYMENT" as const, sellerConfirmedPaymentAt: now },
    };
  }

  if (action === "MARK_TRADE_SENT") {
    return {
      toStatus: "TRADE_SENT" as DealStatus,
      eventType: "STEAM_TRADE_SENT",
      note: "Seller sent Steam trade offer for the listed asset.",
      dealData: { status: "TRADE_SENT" as const, tradeSentAt: now },
      evidenceData: {
        type: "TRADE_PROOF" as const,
        label: "Steam trade sent",
        metadataJson: "Seller marked the exact asset trade as sent.",
      },
    };
  }

  if (action === "BUYER_CONFIRM_RECEIVED") {
    return {
      toStatus: "RECEIVED_TRADE_PROTECTED" as DealStatus,
      eventType: "BUYER_CONFIRMED_RECEIPT",
      note: "Buyer received item. Steam Trade Protection monitoring started.",
      dealData: {
        status: "RECEIVED_TRADE_PROTECTED" as const,
        tradeAcceptedAt: now,
        finalizationAvailableAt: getFinalizationAvailableAt(now),
      },
    };
  }

  return {
    toStatus: "FINALIZED" as DealStatus,
    eventType: "DEAL_FINALIZED",
    note: "8-day protection buffer expired with no dispute. Seller reputation updated.",
    dealData: { status: "FINALIZED" as const, finalizedAt: now, reservationReleasedAt: now },
  };
}
