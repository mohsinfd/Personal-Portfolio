import { PrismaClient, type Prisma } from "@prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";
import type { SellerProfile } from "../src/lib/domain";
import { evaluateSellerTrust } from "../src/lib/trust/scoring";

const adapter = new PrismaPg({
  connectionString: process.env.DATABASE_URL ?? "postgresql://postgres:postgres@localhost:5432/skinsherpa?schema=public",
});
const prisma = new PrismaClient({ adapter });
const seedObservedAt = new Date();

type ListingSeed = Omit<Prisma.ListingUncheckedCreateInput, "sellerId">;

const listingSeeds: ListingSeed[] = [
  {
    id: "listing-ak-redline",
    assetId: "A-730-884421",
    assetClassId: "310777608",
    assetInstanceId: "188530139",
    marketHashName: "AK-47 | Redline (Field-Tested)",
    wear: "Field-Tested",
    floatValue: 0.24,
    stickersJson: ["Copenhagen 2024", "NAVI"],
    inspectLink: "steam://rungame/730/76561202255233023/+csgo_econ_action_preview%20MdemoA",
    imageUrl: "/skins/ak-redline.svg",
    category: "Rifle",
    askingPriceInr: 8500,
    fairLowInr: 7900,
    fairHighInr: 8800,
    steamReferenceInr: 11200,
    globalCashLowInr: 8700,
    globalCashHighInr: 9400,
    liquidityGrade: "A",
    confidence: "HIGH",
    tradable: true,
    marketable: true,
    status: "ACTIVE",
    ownershipVerifiedAt: new Date(),
  },
  {
    id: "listing-awp-asiimov",
    assetId: "A-730-884422",
    assetClassId: "310777609",
    assetInstanceId: "188530140",
    marketHashName: "AWP | Asiimov (Battle-Scarred)",
    wear: "Battle-Scarred",
    floatValue: 0.51,
    stickersJson: ["FaZe Clan"],
    inspectLink: "steam://rungame/730/76561202255233023/+csgo_econ_action_preview%20MdemoB",
    imageUrl: "/skins/awp-asiimov.svg",
    category: "Sniper Rifle",
    askingPriceInr: 10800,
    fairLowInr: 9300,
    fairHighInr: 10000,
    steamReferenceInr: 12800,
    globalCashLowInr: 10100,
    globalCashHighInr: 10700,
    liquidityGrade: "B",
    confidence: "MEDIUM",
    tradable: true,
    marketable: true,
    status: "ACTIVE",
    ownershipVerifiedAt: new Date(),
  },
  {
    id: "listing-bayonet-doppler",
    assetId: "A-730-884423",
    assetClassId: "310777610",
    assetInstanceId: "188530141",
    marketHashName: "Bayonet | Doppler Phase 2 (Factory New)",
    wear: "Factory New",
    floatValue: 0.018,
    pattern: "Phase 2",
    stickersJson: [],
    inspectLink: "steam://rungame/730/76561202255233023/+csgo_econ_action_preview%20MdemoC",
    imageUrl: "/skins/bayonet-doppler.svg",
    category: "Knife",
    askingPriceInr: 47200,
    fairLowInr: 43800,
    fairHighInr: 46200,
    steamReferenceInr: 61000,
    globalCashLowInr: 49200,
    globalCashHighInr: 52000,
    liquidityGrade: "SPECIALIST",
    confidence: "LOW",
    tradable: true,
    marketable: true,
    status: "ACTIVE",
    ownershipVerifiedAt: new Date(),
  },
];

const dealStatuses = ["CREATED", "DISPUTED", "RECEIVED_TRADE_PROTECTED", "FINALIZED"] as const;

async function main() {
  const buyer = await prisma.user.upsert({
    where: { steamId64: "76561199000000001" },
    update: {
      displayName: "Aarav",
      role: "BUYER",
      steamProfileUrl: "https://steamcommunity.com/profiles/76561199000000001",
    },
    create: {
      id: "user-buyer",
      displayName: "Aarav",
      role: "BUYER",
      steamId64: "76561199000000001",
      steamProfileUrl: "https://steamcommunity.com/profiles/76561199000000001",
    },
  });

  const sellerUser = await prisma.user.upsert({
    where: { steamId64: "76561199000000002" },
    update: {
      displayName: "RohanSkins",
      role: "SELLER",
      steamProfileUrl: "https://steamcommunity.com/profiles/76561199000000002",
    },
    create: {
      id: "user-seller",
      displayName: "RohanSkins",
      role: "SELLER",
      steamId64: "76561199000000002",
      steamProfileUrl: "https://steamcommunity.com/profiles/76561199000000002",
    },
  });

  const admin = await prisma.user.upsert({
    where: { steamId64: "76561199000000003" },
    update: {
      displayName: "SkinSherpa Ops",
      role: "ADMIN",
      steamProfileUrl: "https://steamcommunity.com/profiles/76561199000000003",
    },
    create: {
      id: "user-admin",
      displayName: "SkinSherpa Ops",
      role: "ADMIN",
      steamId64: "76561199000000003",
      steamProfileUrl: "https://steamcommunity.com/profiles/76561199000000003",
    },
  });

  const seller = await prisma.sellerProfile.upsert({
    where: { userId: sellerUser.id },
    update: {
      trustTier: "T3_TRUSTED_SELLER",
      trustScore: 82,
      finalizedDeals: 12,
      upiEncrypted: "rohanskins@oksbi",
      upiMasked: "rohan***@oksbi",
      upiStatus: "UPI_DECLARED",
      adminReviewed: true,
      isBanned: false,
      badgesJson: ["Steam Connected", "Item Ownership Verified", "Phone Verified", "UPI Declared", "12 Finalized Deals", "No Recent Disputes"],
    },
    create: {
      id: "seller-rohan",
      userId: sellerUser.id,
      trustTier: "T3_TRUSTED_SELLER",
      trustScore: 82,
      finalizedDeals: 12,
      upiEncrypted: "rohanskins@oksbi",
      upiMasked: "rohan***@oksbi",
      upiStatus: "UPI_DECLARED",
      adminReviewed: true,
      badgesJson: ["Steam Connected", "Item Ownership Verified", "Phone Verified", "UPI Declared", "12 Finalized Deals", "No Recent Disputes"],
    },
  });

  const listings = await Promise.all(
    listingSeeds.map(({ assetId, ...seed }) =>
      prisma.listing.upsert({
        where: {
          sellerId_assetId: {
            sellerId: seller.id,
            assetId,
          },
        },
        update: {
          ...seed,
          assetId,
          sellerId: seller.id,
          priceObservedAt: seedObservedAt,
          priceSourceCount: 3,
          priceObservationCount: 3,
          pricingRationaleJson: ["Seeded independent observations for local development."],
        },
        create: {
          ...seed,
          assetId,
          sellerId: seller.id,
          priceObservedAt: seedObservedAt,
          priceSourceCount: 3,
          priceObservationCount: 3,
          pricingRationaleJson: ["Seeded independent observations for local development."],
        },
      }),
    ),
  );

  await prisma.listingShortlist.upsert({
    where: { userId_listingId: { userId: buyer.id, listingId: listings[0].id } },
    update: {},
    create: {
      id: "shortlist-buyer-redline",
      userId: buyer.id,
      listingId: listings[0].id,
      askingPriceInrSnapshot: listings[0].askingPriceInr,
      listingStatusSnapshot: listings[0].status,
      ownershipVerificationStatusSnapshot: listings[0].ownershipVerificationStatus,
      ownershipVerifiedAtSnapshot: listings[0].ownershipVerifiedAt,
    },
  });

  await prisma.listingOffer.upsert({
    where: { id: "offer-seed-expired" },
    update: {
      listingId: listings[1].id,
      buyerId: buyer.id,
      sellerId: seller.id,
      status: "EXPIRED",
      currentAmountInr: 9800,
      expiresAt: new Date(Date.now() - 2 * 24 * 60 * 60 * 1000),
      dealId: null,
      acceptedAt: null,
    },
    create: {
      id: "offer-seed-expired",
      listingId: listings[1].id,
      buyerId: buyer.id,
      sellerId: seller.id,
      status: "EXPIRED",
      currentAmountInr: 9800,
      expiresAt: new Date(Date.now() - 2 * 24 * 60 * 60 * 1000),
      events: {
        create: [
          {
            id: "offer-event-seed-submitted",
            actorUserId: buyer.id,
            actorRole: "BUYER",
            type: "BUYER_SUBMITTED",
            toStatus: "OPEN",
            amountInr: 9800,
            note: "Seeded negotiation history.",
          },
          {
            id: "offer-event-seed-expired",
            actorRole: "SYSTEM",
            type: "OFFER_EXPIRED",
            fromStatus: "OPEN",
            toStatus: "EXPIRED",
          },
        ],
      },
    },
  });

  const seededTrust = evaluateSellerTrust({
    id: seller.id,
    userId: seller.userId,
    displayName: sellerUser.displayName,
    trustTier: seller.trustTier,
    trustScore: seller.trustScore,
    finalizedDeals: seller.finalizedDeals,
    disputeCount: seller.disputeCount,
    rollbackReports: seller.rollbackReports,
    phoneVerified: true,
    upiStatus: seller.upiStatus,
    upiMasked: seller.upiMasked ?? "Not declared",
    upiFull: seller.upiEncrypted ?? "",
    badges: Array.isArray(seller.badgesJson) ? seller.badgesJson.filter((badge): badge is string => typeof badge === "string") : [],
    isBanned: seller.isBanned,
    adminReviewed: seller.adminReviewed,
  } satisfies SellerProfile, true);
  await prisma.trustScoreSnapshot.upsert({
    where: { sellerId_inputFingerprint: { sellerId: seller.id, inputFingerprint: seededTrust.inputFingerprint } },
    update: {},
    create: {
      id: "trust-seller-rohan-seed",
      sellerId: seller.id,
      score: seededTrust.score,
      modelVersion: seededTrust.modelVersion,
      trigger: "BACKFILL",
      reasonsJson: seededTrust.reasons as Prisma.InputJsonValue,
      inputsJson: seededTrust.inputs as Prisma.InputJsonValue,
      inputFingerprint: seededTrust.inputFingerprint,
    },
  });

  await prisma.priceObservation.deleteMany({
    where: { source: { startsWith: "Seed " } },
  });
  await prisma.priceObservation.createMany({
    data: listings.flatMap((listing) => [
      {
        marketHashName: listing.marketHashName,
        priceInr: listing.steamReferenceInr,
        source: "Seed Steam reference",
        market: "STEAM_MARKET" as const,
        reliability: 90,
        liquidityGrade: listing.liquidityGrade,
        confidence: listing.confidence,
        observedAt: seedObservedAt,
        metadataJson: { purpose: "local-development" },
      },
      {
        marketHashName: listing.marketHashName,
        priceInr: Math.round((listing.globalCashLowInr + listing.globalCashHighInr) / 2),
        source: "Seed global cash index",
        market: "GLOBAL_CASH" as const,
        reliability: 85,
        liquidityGrade: listing.liquidityGrade,
        confidence: listing.confidence,
        observedAt: seedObservedAt,
        metadataJson: { purpose: "local-development" },
      },
      {
        marketHashName: listing.marketHashName,
        priceInr: Math.round((listing.fairLowInr + listing.fairHighInr) / 2),
        source: "Seed India community index",
        market: "INDIA_CASH" as const,
        reliability: 75,
        liquidityGrade: listing.liquidityGrade,
        confidence: listing.confidence,
        observedAt: seedObservedAt,
        metadataJson: { purpose: "local-development" },
      },
    ]),
  });

  await prisma.listing.updateMany({
    where: { id: { in: listings.map((listing) => listing.id) } },
    data: { status: "ACTIVE", reservedByDealId: null, reservationExpiresAt: null },
  });

  for (const [index, status] of dealStatuses.entries()) {
    const listing = listings[index % listings.length];
    const tradeAcceptedAt =
      status === "RECEIVED_TRADE_PROTECTED"
        ? new Date(Date.now() - 2 * 24 * 60 * 60 * 1000)
        : status === "FINALIZED"
          ? new Date(Date.now() - 9 * 24 * 60 * 60 * 1000)
          : undefined;
    const disputedAt = status === "DISPUTED" ? new Date(Date.now() - 24 * 60 * 60 * 1000) : undefined;

    const seededDeal = await prisma.deal.upsert({
      where: { publicCode: `SS-SEED-${index + 1}` },
      update: {
        listingId: listing.id,
        buyerId: buyer.id,
        sellerId: seller.id,
        agreedPriceInr: listing.askingPriceInr,
        expectedAssetId: listing.assetId,
        status,
        safetyScore: 82 - index,
        verdict: index === 1 ? "NEGOTIATE" : "FAIR_DEAL",
        tradeAcceptedAt,
        disputedAt,
        finalizationAvailableAt: tradeAcceptedAt
          ? new Date(tradeAcceptedAt.getTime() + 8 * 24 * 60 * 60 * 1000)
          : null,
        finalizedAt: status === "FINALIZED" ? new Date() : null,
        reservationExpiresAt: status === "CREATED" ? new Date(Date.now() + 24 * 60 * 60 * 1000) : null,
      },
      create: {
        id: index === 0 ? "deal-demo-live" : `deal-seed-${index + 1}`,
        publicCode: `SS-SEED-${index + 1}`,
        listingId: listing.id,
        buyerId: buyer.id,
        sellerId: seller.id,
        agreedPriceInr: listing.askingPriceInr,
        expectedAssetId: listing.assetId,
        status,
        safetyScore: 82 - index,
        verdict: index === 1 ? "NEGOTIATE" : "FAIR_DEAL",
        tradeAcceptedAt,
        disputedAt,
        finalizationAvailableAt: tradeAcceptedAt
          ? new Date(tradeAcceptedAt.getTime() + 8 * 24 * 60 * 60 * 1000)
          : undefined,
        finalizedAt: status === "FINALIZED" ? new Date() : undefined,
        reservationExpiresAt: status === "CREATED" ? new Date(Date.now() + 24 * 60 * 60 * 1000) : undefined,
        events: {
          create: {
            type: "DEAL_CREATED",
            toStatus: "CREATED",
            note: "Seeded deal room.",
          },
        },
      },
    });
    if (status !== "FINALIZED") {
      await prisma.listing.update({
        where: { id: listing.id },
        data: {
          status: "RESERVED",
          reservedByDealId: seededDeal.id,
          reservationExpiresAt: seededDeal.reservationExpiresAt,
        },
      });
    }
  }

  const disputedDeal = await prisma.deal.findUnique({ where: { publicCode: "SS-SEED-2" } });
  if (disputedDeal) {
    await prisma.dispute.upsert({
      where: { dealId: disputedDeal.id },
      update: {
        category: "UPI name mismatch",
        status: "UNDER_REVIEW",
        summary: "Buyer reported a mismatch before payment. Deal is paused for manual review.",
        resolvedAt: null,
      },
      create: {
        id: "dispute-seed-upi-name",
        dealId: disputedDeal.id,
        category: "UPI name mismatch",
        status: "UNDER_REVIEW",
        summary: "Buyer reported a mismatch before payment. Deal is paused for manual review.",
      },
    });
  }

  const bayonetListing = listings.find((listing) => listing.id === "listing-bayonet-doppler");
  if (bayonetListing) {
    const consultation = await prisma.highValueConsultationRequest.upsert({
      where: { id: "consult-demo-bayonet" },
      update: {
        listingId: bayonetListing.id,
        sellerId: seller.id,
        requesterRole: "BUYER",
        requesterName: "Aarav",
        contact: "aarav@telegram",
        steamProfileUrl: "https://steamcommunity.com/profiles/76561199000000001",
        itemName: "Bayonet | Doppler Phase 2 (Factory New)",
        estimatedValueInr: bayonetListing.askingPriceInr,
        status: "ACCEPTED",
        notes: "Wants representative-assisted high-value trade guidance before paying directly.",
        adminNote:
          "Representative-assisted session accepted after both parties, exact asset, payment route, release sequence, and custody scope were reviewed.",
        representativeName: "SkinSherpa Ops",
        serviceFeeInr: 999,
        representativeChecklistJson: [
          "identity_verified",
          "asset_verified",
          "limits_reviewed",
          "payment_route_approved",
          "release_plan_agreed",
          "custody_scope_signed_off",
        ],
        reviewedAt: new Date(),
      },
      create: {
        id: "consult-demo-bayonet",
        listingId: bayonetListing.id,
        sellerId: seller.id,
        requesterRole: "BUYER",
        requesterName: "Aarav",
        contact: "aarav@telegram",
        steamProfileUrl: "https://steamcommunity.com/profiles/76561199000000001",
        itemName: "Bayonet | Doppler Phase 2 (Factory New)",
        estimatedValueInr: bayonetListing.askingPriceInr,
        serviceType: "REPRESENTATIVE_ASSISTED_ESCROW_CONSULTATION",
        status: "ACCEPTED",
        notes: "Wants representative-assisted high-value trade guidance before paying directly.",
        adminNote:
          "Representative-assisted session accepted after both parties, exact asset, payment route, release sequence, and custody scope were reviewed.",
        representativeName: "SkinSherpa Ops",
        serviceFeeInr: 999,
        representativeChecklistJson: [
          "identity_verified",
          "asset_verified",
          "limits_reviewed",
          "payment_route_approved",
          "release_plan_agreed",
          "custody_scope_signed_off",
        ],
        reviewedAt: new Date(),
      },
    });

    await prisma.representativeTradeSession.upsert({
      where: { consultationRequestId: consultation.id },
      update: {
        listingId: bayonetListing.id,
        sellerId: seller.id,
        itemName: consultation.itemName,
        estimatedValueInr: consultation.estimatedValueInr,
        representativeName: "SkinSherpa Ops",
        serviceFeeInr: 999,
        status: "PARTIES_INVITED",
        completedStepsJson: ["parties_confirmed", "asset_reverified", "payment_route_locked", "release_sequence_locked", "custody_scope_reconfirmed"],
        paymentRoute: "Buyer pays only through the representative-approved route after final asset recheck.",
        releasePlan: "Representative coordinates payment proof, seller trade offer, buyer receipt, and cancellation evidence in order.",
        adminNote: "Seeded active representative session for the high-value desk demo.",
      },
      create: {
        id: "session-demo-bayonet",
        consultationRequestId: consultation.id,
        listingId: bayonetListing.id,
        sellerId: seller.id,
        itemName: consultation.itemName,
        estimatedValueInr: consultation.estimatedValueInr,
        representativeName: "SkinSherpa Ops",
        serviceFeeInr: 999,
        status: "PARTIES_INVITED",
        completedStepsJson: ["parties_confirmed", "asset_reverified", "payment_route_locked", "release_sequence_locked", "custody_scope_reconfirmed"],
        paymentRoute: "Buyer pays only through the representative-approved route after final asset recheck.",
        releasePlan: "Representative coordinates payment proof, seller trade offer, buyer receipt, and cancellation evidence in order.",
        adminNote: "Seeded active representative session for the high-value desk demo.",
      },
    });

    await prisma.operationalAlert.upsert({
      where: { id: "alert-seed-representative-session" },
      update: {
        audience: "REPRESENTATIVE",
        entityType: "RepresentativeTradeSession",
        entityId: "session-demo-bayonet",
        title: "Representative session active",
        body: "Bayonet | Doppler Phase 2 has parties invited and needs session progression.",
        severity: "ACTION",
        status: "OPEN",
        actionHref: "/concierge/session/session-demo-bayonet",
        acknowledgedAt: null,
        resolvedAt: null,
      },
      create: {
        id: "alert-seed-representative-session",
        audience: "REPRESENTATIVE",
        entityType: "RepresentativeTradeSession",
        entityId: "session-demo-bayonet",
        title: "Representative session active",
        body: "Bayonet | Doppler Phase 2 has parties invited and needs session progression.",
        severity: "ACTION",
        status: "OPEN",
        actionHref: "/concierge/session/session-demo-bayonet",
      },
    });
  }

  await prisma.operationalAlert.upsert({
    where: { id: "alert-seed-dispute" },
    update: {
      audience: "ADMIN",
      entityType: "Dispute",
      entityId: "dispute-seed-upi-name",
      title: "Dispute under review",
      body: "UPI name mismatch needs evidence review before this deal can continue.",
      severity: "RISK",
      status: "OPEN",
      actionHref: "/admin",
      acknowledgedAt: null,
      resolvedAt: null,
    },
    create: {
      id: "alert-seed-dispute",
      audience: "ADMIN",
      entityType: "Dispute",
      entityId: "dispute-seed-upi-name",
      title: "Dispute under review",
      body: "UPI name mismatch needs evidence review before this deal can continue.",
      severity: "RISK",
      status: "OPEN",
      actionHref: "/admin",
    },
  });

  await prisma.operationalAlert.upsert({
    where: { id: "alert-seed-seller-payment-proof" },
    update: {
      audience: "SELLER",
      userId: sellerUser.id,
      entityType: "Deal",
      entityId: "deal-demo-live",
      title: "Payment proof needs seller confirmation",
      body: "SS-DEMO has buyer UTR and private payment proof ready for seller review.",
      severity: "ACTION",
      status: "OPEN",
      actionHref: "/deal/deal-demo-live",
      acknowledgedAt: null,
      resolvedAt: null,
    },
    create: {
      id: "alert-seed-seller-payment-proof",
      audience: "SELLER",
      userId: sellerUser.id,
      entityType: "Deal",
      entityId: "deal-demo-live",
      title: "Payment proof needs seller confirmation",
      body: "SS-DEMO has buyer UTR and private payment proof ready for seller review.",
      severity: "ACTION",
      status: "OPEN",
      actionHref: "/deal/deal-demo-live",
    },
  });

  await prisma.operationalAlert.upsert({
    where: { id: "alert-seed-buyer-payment-proof" },
    update: {
      audience: "BUYER",
      userId: buyer.id,
      entityType: "Deal",
      entityId: "deal-seed-2",
      title: "Payment proof rejected",
      body: "SS-TERMS needs a corrected payment proof upload before the seller can continue.",
      severity: "ACTION",
      status: "OPEN",
      actionHref: "/deal/deal-seed-2",
      acknowledgedAt: null,
      resolvedAt: null,
    },
    create: {
      id: "alert-seed-buyer-payment-proof",
      audience: "BUYER",
      userId: buyer.id,
      entityType: "Deal",
      entityId: "deal-seed-2",
      title: "Payment proof rejected",
      body: "SS-TERMS needs a corrected payment proof upload before the seller can continue.",
      severity: "ACTION",
      status: "OPEN",
      actionHref: "/deal/deal-seed-2",
    },
  });

  await seedAlertDeliveryOutbox("alert-seed-representative-session", "REPRESENTATIVE");
  await seedAlertDeliveryOutbox("alert-seed-dispute", "ADMIN");
  await seedAlertDeliveryOutbox("alert-seed-seller-payment-proof", "SELLER", sellerUser.id);
  await seedAlertDeliveryOutbox("alert-seed-buyer-payment-proof", "BUYER", buyer.id);

  await prisma.auditLog.upsert({
    where: { id: "audit-seed-data-created" },
    update: {
      actorUserId: admin.id,
      reason: "Initial local MVP seed refreshed.",
    },
    create: {
      id: "audit-seed-data-created",
      actorUserId: admin.id,
      action: "SEED_DATA_CREATED",
      entityType: "Workspace",
      entityId: "skinsherpa",
      reason: "Initial local MVP seed.",
    },
  });
}

main()
  .finally(async () => {
    await prisma.$disconnect();
  })
  .catch(async (error) => {
    console.error(error);
    await prisma.$disconnect();
    process.exit(1);
  });

type SeedAlertAudience = "ADMIN" | "BUYER" | "SELLER" | "REPRESENTATIVE";
type SeedAlertDeliveryChannel = "IN_APP" | "EMAIL" | "WHATSAPP" | "TELEGRAM";

async function seedAlertDeliveryOutbox(alertId: string, audience: SeedAlertAudience, userId?: string) {
  await prisma.alertDelivery.deleteMany({ where: { alertId } });
  await prisma.alertDelivery.createMany({
    data: seedAlertDeliveries(alertId, audience, userId),
  });
}

function seedAlertDeliveries(alertId: string, audience: SeedAlertAudience, userId?: string): Prisma.AlertDeliveryCreateManyInput[] {
  const now = new Date();
  const recipient = userId ? `user:${userId}` : `audience:${audience.toLowerCase()}`;
  return [
    {
      alertId,
      channel: "IN_APP",
      destination: recipient,
      status: "SENT",
      sentAt: now,
    },
    ...externalChannelsForSeedAudience(audience).map((channel) => ({
      alertId,
      channel,
      destination: `missing:${channel.toLowerCase()}`,
      status: "SKIPPED" as const,
      lastError: `No verified ${channel.toLowerCase()} destination is configured.`,
    })),
  ];
}

function externalChannelsForSeedAudience(audience: SeedAlertAudience): SeedAlertDeliveryChannel[] {
  if (audience === "ADMIN") return ["EMAIL", "TELEGRAM"];
  if (audience === "REPRESENTATIVE") return ["TELEGRAM", "EMAIL"];
  return ["EMAIL", "WHATSAPP"];
}
