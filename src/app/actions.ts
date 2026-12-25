"use server";

import { createHash } from "node:crypto";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { getCurrentSession, requireAdminSession } from "@/lib/auth/session";
import {
  requireDealActor,
  requireDealActorRole,
  requireOfferActor,
  requireOfferActorRole,
  requireSession,
  requireSessionUser,
} from "@/lib/auth/guards";
import { assertPaymentProofFileSignature, validatePaymentProofInput } from "@/lib/payments/payment-proof";
import { getRepository } from "@/lib/repositories/repository";
import { isDisputeResolutionOutcome } from "@/lib/services/dispute-resolution";
import { consultationStatuses, representativeEscrowSopChecklist, validateHighValueConsultationReview } from "@/lib/services/high-value-consultation";
import {
  isRepresentativeTradeSessionStatus,
  representativeTradeSessionSteps,
} from "@/lib/services/representative-trade-session";
import { getPrivateEvidenceStorage } from "@/lib/storage/private-storage";
import { getInventoryProviderForSteamId } from "@/lib/steam/mock-inventory-provider";
import { isTransactionLimitTierCode } from "@/lib/trust/transaction-limits";
import { isPrismaRepositoryEnabled } from "@/lib/repositories/repository";
import { runPriceObservationSync } from "@/lib/pricing/sync-price-observations";
import { encryptSellerUpi } from "@/lib/security/sensitive-data";
import { validateSellerUpiDeclaration } from "@/lib/sellers/payment-identity";
import {
  requireVerifiedListingOwnership,
  verifyListingOwnership,
} from "@/lib/services/listing-ownership-verification";

export async function createListingOfferAction(formData: FormData) {
  const { user } = await requireSessionUser();
  const listingId = String(formData.get("listingId") ?? "");
  await getRepository().createListingOffer(listingId, user.id, {
    amountInr: Number(formData.get("amountInr") ?? 0),
    note: String(formData.get("note") ?? ""),
    expiresInHours: Number(formData.get("expiresInHours") ?? 48),
  });
  revalidateOfferPaths(listingId);
  redirect(safeLocalReturnPath(formData.get("returnTo"), "/dashboard?view=offers"));
}

export async function counterListingOfferAction(formData: FormData) {
  const offerId = String(formData.get("offerId") ?? "");
  const actor = requireOfferActorRole(await requireOfferActor(offerId), "SELLER");
  await getRepository().counterListingOffer(offerId, actor.user.id, {
    amountInr: Number(formData.get("amountInr") ?? 0),
    note: String(formData.get("note") ?? ""),
    expiresInHours: Number(formData.get("expiresInHours") ?? 48),
  });
  revalidateOfferPaths(actor.context.listing.id);
}

export async function rejectListingOfferAction(formData: FormData) {
  const offerId = String(formData.get("offerId") ?? "");
  const actor = await requireOfferActor(offerId);
  await getRepository().transitionListingOffer(
    offerId,
    actor.user.id,
    actor.isSeller ? "SELLER_REJECT" : "BUYER_REJECT",
  );
  revalidateOfferPaths(actor.context.listing.id);
}

export async function withdrawListingOfferAction(formData: FormData) {
  const offerId = String(formData.get("offerId") ?? "");
  const actor = requireOfferActorRole(await requireOfferActor(offerId), "BUYER");
  await getRepository().transitionListingOffer(offerId, actor.user.id, "BUYER_WITHDRAW");
  revalidateOfferPaths(actor.context.listing.id);
}

export async function acceptListingOfferAction(formData: FormData) {
  const offerId = String(formData.get("offerId") ?? "");
  const actor = await requireOfferActor(offerId);
  const repository = getRepository();
  requireVerifiedListingOwnership(
    await verifyListingOwnership(repository, actor.context.listing.id, "OFFER_ACCEPT", {
      actorSteamId64: actor.session.steamId64,
    }),
    "Offer acceptance",
  );
  const result = await repository.acceptListingOffer(offerId, actor.user.id);
  revalidateOfferPaths(actor.context.listing.id);
  if (result.deal) redirect(`/deal/${result.deal.id}`);
  redirect("/dashboard?view=offers&review=pending");
}

export async function adminResolveManualReviewOfferAction(formData: FormData) {
  const adminSession = await requireAdminSession();
  const repository = getRepository();
  const dashboard = await repository.getUserDashboard(adminSession);
  if (!dashboard.user || dashboard.user.role !== "ADMIN") throw new Error("Admin user was not found.");
  const offerId = String(formData.get("offerId") ?? "");
  const outcome = String(formData.get("outcome") ?? "");
  if (outcome !== "APPROVE" && outcome !== "REJECT") throw new Error("Select a valid offer review outcome.");
  const context = await repository.getOfferContext(offerId);
  if (!context) throw new Error("Offer not found.");

  if (outcome === "APPROVE") {
    requireVerifiedListingOwnership(
      await verifyListingOwnership(repository, context.listing.id, "OFFER_ACCEPT", {
        actorSteamId64: adminSession.steamId64,
      }),
      "Offer review approval",
    );
  }

  const result = await repository.resolveManualReviewOffer(
    offerId,
    dashboard.user.id,
    outcome,
    String(formData.get("reason") ?? ""),
  );
  revalidateOfferPaths(context.listing.id);
  revalidatePath("/admin");
  if (result.deal) redirect(`/deal/${result.deal.id}`);
}

export async function createDealAction(formData: FormData) {
  const { session, user } = await requireSessionUser();
  const listingId = String(formData.get("listingId") ?? "");
  const repository = getRepository();
  requireVerifiedListingOwnership(
    await verifyListingOwnership(repository, listingId, "DEAL_OPEN", {
      actorSteamId64: session.steamId64,
    }),
    "Deal room",
  );
  const deal = await repository.createDealFromListing(listingId, user.id);
  redirect(`/deal/${deal.id}`);
}

export async function requestPriceCoverageAction(formData: FormData) {
  const marketHashName = String(formData.get("marketHashName") ?? "");
  await getRepository().requestPriceCoverage(marketHashName);
  revalidatePath("/skin-check");
  redirect(safeLocalReturnPath(formData.get("returnTo"), "/skin-check"));
}

export async function setListingShortlistedAction(formData: FormData) {
  const session = await requireSession();
  const listingId = String(formData.get("listingId") ?? "");
  const shortlisted = String(formData.get("shortlisted") ?? "") === "true";
  await getRepository().setListingShortlisted(listingId, session, shortlisted);
  revalidatePath("/listings");
  revalidatePath("/dashboard");
  revalidatePath(`/listings/${listingId}`);
  redirect(safeLocalReturnPath(formData.get("returnTo"), "/listings"));
}

export async function adminRunPriceSyncAction() {
  await requireAdminSession();
  if (!isPrismaRepositoryEnabled()) {
    throw new Error("Manual price sync requires the Prisma repository and DATABASE_URL.");
  }
  await runPriceObservationSync();
  revalidatePath("/admin");
  revalidatePath("/skin-check");
}

export async function createListingFromSteamInventoryAction(formData: FormData) {
  const session = await getCurrentSession();
  if (!session) {
    redirect("/seller/setup?error=Connect Steam before creating a listing");
  }

  const assetId = String(formData.get("assetId") ?? "");
  const askingPriceInr = Number(formData.get("askingPriceInr") ?? 0);
  if (!assetId || !Number.isFinite(askingPriceInr) || askingPriceInr <= 0) {
    throw new Error("Select a Steam inventory item and enter a valid INR asking price.");
  }

  const provider = getInventoryProviderForSteamId(session.steamId64);
  const inventory = await provider.refreshInventory(session.steamId64);
  if (inventory.status !== "OK") {
    throw new Error(inventory.message ?? "Steam inventory is unavailable.");
  }

  const item = inventory.items.find((candidate) => candidate.assetId === assetId);
  if (!item) {
    throw new Error("Selected item is no longer present in the connected Steam inventory.");
  }

  const listing = await getRepository().createListingFromInventoryItem({
    session,
    item,
    askingPriceInr,
    verificationSource: inventory.source,
  });
  revalidatePath("/seller/setup");
  revalidatePath("/listings");
  redirect(`/listings/${listing.id}`);
}

export async function declareSellerUpiAction(formData: FormData) {
  const { user, seller } = await requireSessionUser();
  if (!seller) throw new Error("Connect Steam before declaring a seller payment identity.");

  const declaration = validateSellerUpiDeclaration(String(formData.get("upi") ?? ""));
  await getRepository().declareSellerUpi(
    seller.id,
    {
      ...declaration,
      upiEncrypted: isPrismaRepositoryEnabled() ? encryptSellerUpi(declaration.upi) : undefined,
    },
    user.id,
  );
  revalidatePath("/seller/setup");
  revalidatePath("/dashboard");
}

export async function confirmTermsAction(dealId: string) {
  const actor = requireDealActorRole(await requireDealActor(dealId), "BUYER", "SELLER");
  if (!actor.user) throw new Error("Participant account was not found.");
  await getRepository().transitionDeal(dealId, "CONFIRM_TERMS", actor.user.id);
  revalidatePath(`/deal/${dealId}`);
}

export async function acceptRiskAction(dealId: string, formData: FormData) {
  const actor = requireDealActorRole(await requireDealActor(dealId), "BUYER");
  const acceptedAll = [0, 1, 2, 3].every((index) => formData.get(`ack-${index}`) === "on");
  if (!acceptedAll) {
    throw new Error("All direct UPI risk acknowledgements are required before payment details reveal.");
  }

  const repository = getRepository();
  requireVerifiedListingOwnership(
    await verifyListingOwnership(repository, actor.context.listing.id, "PAYMENT_REVEAL", {
      actorSteamId64: actor.session.steamId64,
    }),
    "Payment detail reveal",
    ["RESERVED"],
  );
  await repository.transitionDeal(dealId, "ACCEPT_RISK");
  revalidatePath(`/deal/${dealId}`);
}

export async function sellerRefreshListingOwnershipAction(formData: FormData) {
  const { session, seller } = await requireSessionUser();
  const listingId = String(formData.get("listingId") ?? "");
  const repository = getRepository();
  const context = await repository.getListingOwnershipContext(listingId);
  if (!seller || !context || context.listing.sellerId !== seller.id) {
    throw new Error("Only the listing seller can refresh this ownership check.");
  }

  requireVerifiedListingOwnership(
    await verifyListingOwnership(repository, listingId, "SELLER_REFRESH", {
      actorSteamId64: session.steamId64,
    }),
    "Listing refresh",
  );
  revalidatePath("/seller/setup");
  revalidatePath("/listings");
  revalidatePath(`/listings/${listingId}`);
}

export async function adminRefreshListingOwnershipAction(formData: FormData) {
  const admin = await requireAdminSession();
  const listingId = String(formData.get("listingId") ?? "");
  const result = await verifyListingOwnership(getRepository(), listingId, "ADMIN_REFRESH", {
    actorSteamId64: admin.steamId64,
  });
  if (!result.verified) {
    throw new Error(result.reason ?? "Listing ownership verification failed.");
  }
  revalidatePath("/admin");
  revalidatePath("/listings");
  revalidatePath(`/listings/${listingId}`);
}

export async function uploadPaymentProofAction(dealId: string, formData: FormData) {
  const actor = requireDealActorRole(await requireDealActor(dealId), "BUYER");
  const repository = getRepository();
  const context = actor.context;

  const screenshot = getUploadedProofFile(formData.get("screenshot"));
  const proofBody = await screenshot.arrayBuffer();
  const declaredMimeType = screenshot.type || "application/octet-stream";
  assertPaymentProofFileSignature(proofBody, declaredMimeType);
  const proofSha256 = createHash("sha256").update(Buffer.from(proofBody)).digest("hex");
  const validatedProof = validatePaymentProofInput(
    {
      utr: String(formData.get("utr") ?? ""),
      amountInr: Number(formData.get("amountInr") ?? 0),
      payerName: String(formData.get("payerName") ?? ""),
      payerUpi: String(formData.get("payerUpi") ?? ""),
      screenshot: {
        fileName: screenshot.name || "payment-proof",
        mimeType: declaredMimeType,
        sizeBytes: screenshot.size,
        storageKey: "pending-private-evidence-upload",
        sha256: proofSha256,
      },
    },
    context.deal,
  );

  const storage = getPrivateEvidenceStorage();
  let storedProof: Awaited<ReturnType<typeof storage.putEvidence>> | undefined;
  try {
    storedProof = await storage.putEvidence({
      dealId,
      fileName: screenshot.name || "payment-proof",
      mimeType: declaredMimeType,
      sizeBytes: screenshot.size,
      body: proofBody,
    });
    await repository.submitPaymentProof(dealId, {
      ...validatedProof,
      screenshot: {
        ...validatedProof.screenshot,
        mimeType: storedProof.mimeType,
        sizeBytes: storedProof.sizeBytes,
        storageKey: storedProof.storageKey,
      },
    });
  } catch (error) {
    if (storedProof) await storage.deleteEvidence(storedProof.storageKey).catch(() => undefined);
    throw error;
  }
  revalidatePath(`/deal/${dealId}`);
}

export async function sellerConfirmPaymentAction(dealId: string) {
  requireDealActorRole(await requireDealActor(dealId), "SELLER");
  await getRepository().transitionDeal(dealId, "SELLER_CONFIRM_PAYMENT");
  revalidatePath(`/deal/${dealId}`);
}

export async function sellerRejectPaymentProofAction(dealId: string, formData: FormData) {
  requireDealActorRole(await requireDealActor(dealId), "SELLER");
  await getRepository().rejectPaymentProof(dealId, String(formData.get("reason") ?? ""));
  revalidatePath(`/deal/${dealId}`);
}

export async function cancelDealAction(dealId: string, formData: FormData) {
  const actor = await requireDealActor(dealId);
  const actorRole = actor.isAdmin ? "ADMIN" : actor.isSeller ? "SELLER" : "BUYER";
  await getRepository().cancelDeal(dealId, {
    actorUserId: actor.user?.id,
    actorRole,
    reason: String(formData.get("reason") ?? ""),
  });
  revalidatePath(`/deal/${dealId}`);
  revalidatePath(`/listings/${actor.context.listing.id}`);
  revalidatePath("/listings");
  revalidatePath("/dashboard");
  revalidatePath("/notifications");
  if (actor.isAdmin) revalidatePath("/admin");
}

export async function markTradeSentAction(dealId: string, formData: FormData) {
  const actor = requireDealActorRole(await requireDealActor(dealId), "SELLER");
  const repository = getRepository();
  requireVerifiedListingOwnership(
    await verifyListingOwnership(repository, actor.context.listing.id, "TRADE_HANDOFF", {
      actorSteamId64: actor.session.steamId64,
    }),
    "Steam trade handoff",
    ["RESERVED"],
  );
  await repository.submitTradeHandoff(dealId, {
    tradeOfferUrl: String(formData.get("tradeOfferUrl") ?? ""),
    tradeOfferId: String(formData.get("tradeOfferId") ?? ""),
    submittedAssetId: String(formData.get("submittedAssetId") ?? ""),
  });
  revalidatePath(`/deal/${dealId}`);
}

export async function buyerConfirmReceivedAction(dealId: string, formData: FormData) {
  const actor = requireDealActorRole(await requireDealActor(dealId), "BUYER");
  const receivedAssetId = String(formData.get("receivedAssetId") ?? "").trim();
  const provider = getInventoryProviderForSteamId(actor.session.steamId64);
  const inventory = await provider.refreshInventory(actor.session.steamId64);
  if (inventory.status !== "OK") {
    throw new Error(inventory.message ?? "Buyer Steam inventory is unavailable for exact-item receipt verification.");
  }
  const receivedItem = inventory.items.find((item) => item.assetId === receivedAssetId);
  if (!receivedItem) throw new Error("Received asset was not found in the connected buyer Steam inventory.");
  await getRepository().confirmTradeReceipt(dealId, {
    tradeOfferId: String(formData.get("tradeOfferId") ?? ""),
    receivedItem,
  });
  revalidatePath(`/deal/${dealId}`);
}

export async function simulateProtectionExpiryAction(dealId: string) {
  requireDealActorRole(await requireDealActor(dealId), "ADMIN");
  await getRepository().simulateProtectionExpiry(dealId);
  revalidatePath(`/deal/${dealId}`);
}

export async function finalizeDealAction(dealId: string) {
  requireDealActorRole(await requireDealActor(dealId), "ADMIN");
  await getRepository().transitionDeal(dealId, "FINALIZE");
  revalidatePath(`/deal/${dealId}`);
  revalidatePath("/admin");
}

export async function raiseDisputeAction(dealId: string) {
  await requireDealActor(dealId);
  await getRepository().raiseDispute(dealId);
  revalidatePath(`/deal/${dealId}`);
  revalidatePath("/admin");
}

export async function reportTradeRollbackAction(dealId: string, formData: FormData) {
  const actor = await requireDealActor(dealId);
  if (actor.isAdmin || (!actor.isBuyer && !actor.isSeller) || !actor.user) {
    throw new Error("Only the buyer or seller can report a Steam rollback from the deal room.");
  }
  await getRepository().reportTradeRollback(dealId, {
    actorUserId: actor.user.id,
    actorRole: actor.isSeller ? "SELLER" : "BUYER",
    reason: String(formData.get("reason") ?? ""),
  });
  revalidatePath(`/deal/${dealId}`);
  revalidatePath("/admin");
  revalidatePath("/notifications");
}

export async function adminMarkDisputeUnderReviewAction(formData: FormData) {
  const admin = await requireAdminSession();
  const disputeId = String(formData.get("disputeId") ?? "");
  await getRepository().markDisputeUnderReview(
    disputeId,
    {
      note: optionalText(formData.get("reviewNote")),
    },
    admin.steamId64,
  );
  revalidatePath("/admin");
  revalidatePath(`/deal/${String(formData.get("dealId") ?? "")}`);
}

export async function adminResolveDisputeAction(formData: FormData) {
  const admin = await requireAdminSession();
  const disputeId = String(formData.get("disputeId") ?? "");
  const outcome = String(formData.get("outcome") ?? "");
  if (!isDisputeResolutionOutcome(outcome)) {
    throw new Error("Select a valid dispute resolution outcome.");
  }

  await getRepository().resolveDispute(
    disputeId,
    {
      outcome,
      note: optionalText(formData.get("resolutionNote")),
    },
    admin.steamId64,
  );
  revalidatePath("/admin");
  revalidatePath(`/deal/${String(formData.get("dealId") ?? "")}`);
}

export async function adminFreezeListingAction(formData: FormData) {
  await requireAdminSession();
  await getRepository().freezeListing(String(formData.get("listingId") ?? ""));
  revalidatePath("/admin");
  revalidatePath("/listings");
}

export async function adminBanSellerAction(formData: FormData) {
  await requireAdminSession();
  await getRepository().banSeller(String(formData.get("sellerId") ?? ""));
  revalidatePath("/admin");
}

export async function adminAcknowledgeOperationalAlertAction(formData: FormData) {
  const admin = await requireAdminSession();
  await getRepository().acknowledgeOperationalAlert(String(formData.get("alertId") ?? ""), admin.steamId64);
  revalidatePath("/admin");
  revalidatePath("/notifications");
}

export async function acknowledgeOperationalAlertAction(formData: FormData) {
  const session = await getCurrentSession();
  if (!session) {
    redirect("/seller/setup?error=Connect Steam before acknowledging alerts");
  }

  await getRepository().acknowledgeOperationalAlertForSession(String(formData.get("alertId") ?? ""), session);
  revalidatePath("/admin");
  revalidatePath("/notifications");
}

export async function adminUpdateSellerLimitAction(formData: FormData) {
  await requireAdminSession();
  const sellerId = String(formData.get("sellerId") ?? "");
  const tier = String(formData.get("transactionLimitTierOverride") ?? "AUTO");
  let transactionLimitTierOverride = null;

  if (tier !== "AUTO") {
    if (!isTransactionLimitTierCode(tier)) {
      throw new Error("Select a valid transaction limit tier.");
    }
    transactionLimitTierOverride = tier;
  }

  await getRepository().updateSellerTransactionLimit(sellerId, {
    transactionLimitTierOverride,
    manualMaxSingleDirectP2PInr: optionalPositiveInteger(formData.get("manualMaxSingleDirectP2PInr")),
    manualMaxActiveExposureInr: optionalPositiveInteger(formData.get("manualMaxActiveExposureInr")),
    transactionLimitNote: optionalText(formData.get("transactionLimitNote")),
  });
  revalidatePath("/admin");
}

export async function requestHighValueConsultationAction(formData: FormData) {
  await getRepository().createHighValueConsultationRequest({
    listingId: optionalText(formData.get("listingId")) ?? undefined,
    sellerId: optionalText(formData.get("sellerId")) ?? undefined,
    requesterRole: normalizeRequesterRole(formData.get("requesterRole")),
    requesterName: String(formData.get("requesterName") ?? ""),
    contact: String(formData.get("contact") ?? ""),
    steamProfileUrl: String(formData.get("steamProfileUrl") ?? ""),
    itemName: String(formData.get("itemName") ?? ""),
    estimatedValueInr: Number(formData.get("estimatedValueInr") ?? 0),
    notes: String(formData.get("notes") ?? ""),
  });
  revalidatePath("/admin");
  redirect("/concierge?requested=1");
}

export async function adminUpdateHighValueConsultationAction(formData: FormData) {
  await requireAdminSession();
  const id = String(formData.get("requestId") ?? "");
  const status = String(formData.get("status") ?? "");
  const consultationStatus = consultationStatuses.find((candidate) => candidate === status);
  if (!consultationStatus) {
    throw new Error("Select a valid consultation status.");
  }

  const review = validateHighValueConsultationReview({
    status: consultationStatus,
    adminNote: optionalText(formData.get("adminNote")),
    representativeName: optionalText(formData.get("representativeName")),
    serviceFeeInr: optionalPositiveInteger(formData.get("serviceFeeInr")),
    representativeChecklist: representativeEscrowSopChecklist
      .map((item) => item.id)
      .filter((id) => formData.get(`check-${id}`) === "on"),
  });
  await getRepository().updateHighValueConsultationRequest(id, review);
  revalidatePath("/admin");
}

export async function adminOpenRepresentativeTradeSessionAction(formData: FormData) {
  const admin = await requireAdminSession();
  const requestId = String(formData.get("requestId") ?? "");
  const session = await getRepository().ensureRepresentativeTradeSession(requestId, admin.steamId64);
  revalidatePath("/admin");
  redirect(`/concierge/session/${session.id}`);
}

export async function adminUpdateRepresentativeTradeSessionAction(formData: FormData) {
  const admin = await requireAdminSession();
  const sessionId = String(formData.get("sessionId") ?? "");
  const status = String(formData.get("status") ?? "");
  if (!isRepresentativeTradeSessionStatus(status)) {
    throw new Error("Select a valid representative session status.");
  }

  await getRepository().updateRepresentativeTradeSession(
    sessionId,
    {
      status,
      paymentRoute: optionalText(formData.get("paymentRoute")),
      releasePlan: optionalText(formData.get("releasePlan")),
      adminNote: optionalText(formData.get("adminNote")),
      completedSteps: representativeTradeSessionSteps
        .map((step) => step.id)
        .filter((id) => formData.get(`step-${id}`) === "on"),
    },
    admin.steamId64,
  );
  revalidatePath("/admin");
  revalidatePath(`/concierge/session/${sessionId}`);
}

type UploadedProofFile = {
  name?: string;
  type?: string;
  size: number;
  arrayBuffer(): Promise<ArrayBuffer>;
};

function getUploadedProofFile(value: FormDataEntryValue | null): UploadedProofFile {
  if (!value || typeof value === "string") {
    throw new Error("Upload a payment screenshot or bank receipt.");
  }

  const file = value as Partial<UploadedProofFile>;
  if (!file.arrayBuffer || !file.size) {
    throw new Error("Upload a non-empty payment screenshot or bank receipt.");
  }

  return file as UploadedProofFile;
}

function safeLocalReturnPath(value: FormDataEntryValue | null, fallback: string) {
  if (typeof value !== "string" || !value.startsWith("/") || value.startsWith("//") || value.includes("\\")) return fallback;
  return value;
}

function revalidateOfferPaths(listingId: string) {
  revalidatePath("/dashboard");
  revalidatePath("/notifications");
  revalidatePath("/listings");
  revalidatePath(`/listings/${listingId}`);
}

function optionalPositiveInteger(value: FormDataEntryValue | null) {
  const raw = typeof value === "string" ? value.trim() : "";
  if (!raw) return null;

  const parsed = Number(raw);
  if (!Number.isInteger(parsed) || parsed < 0) {
    throw new Error("Manual limit overrides must be whole INR amounts.");
  }

  return parsed;
}

function optionalText(value: FormDataEntryValue | null) {
  const raw = typeof value === "string" ? value.trim() : "";
  return raw ? raw : null;
}

function normalizeRequesterRole(value: FormDataEntryValue | null) {
  const role = String(value ?? "BUYER");
  if (role === "BUYER" || role === "SELLER" || role === "BROKER") return role;
  return "BUYER";
}
