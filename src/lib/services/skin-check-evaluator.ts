import type {
  Listing,
  RadarItem,
  SellerProfile,
  SkinCheckVerdict,
} from "@/lib/domain";
import type {
  SkinCheckInput,
  SkinCheckPricing,
  SkinCheckResult,
} from "@/lib/repositories/types";
import {
  buildRiskRadar,
  calculateDealSafetyScore,
  getSherpaVerdict,
  type DealRiskInput,
} from "@/lib/risk/scoring";
import {
  LISTING_STALE_AFTER_MS,
  isListingOwnershipFresh,
} from "@/lib/services/listing-ownership-verification";

export type SkinCheckEvaluationContext = {
  input: SkinCheckInput;
  pricing?: SkinCheckPricing;
  listing?: Listing;
  seller?: SellerProfile;
  sellerSteamProfileUrl?: string;
  now?: Date;
};

export function evaluateSkinCheck(context: SkinCheckEvaluationContext): SkinCheckResult {
  const input = normalizeSkinCheckInput(context.input);
  const checkedMarketHashName = buildCheckedMarketHashName(input.marketHashName, input.wear);
  const linkAssessment = assessTradeOrInspectLink(input.tradeOrInspectLink);
  const profileAssessment = assessSteamProfileUrl(input.sellerSteamProfileUrl);
  const exactListingMatch = Boolean(
    context.listing &&
      context.seller &&
      isExactVerifiedListingMatch(
        input,
        context.listing,
        context.sellerSteamProfileUrl,
        context.now,
      ),
  );
  const warnings = buildWarnings({
    input,
    pricing: context.pricing,
    exactListingMatch,
    seller: exactListingMatch ? context.seller : undefined,
    linkAssessment,
    profileAssessment,
  });
  const riskInput =
    context.pricing && exactListingMatch && context.seller
      ? buildDealRiskInput(input, context.pricing, context.seller, warnings)
      : undefined;
  const safetyScore = riskInput ? calculateDealSafetyScore(riskInput) : undefined;
  const verdict = getSkinCheckVerdict({
    input,
    pricing: context.pricing,
    exactListingMatch,
    riskInput,
    linkAssessment,
    profileAssessment,
  });
  const radar = buildSkinCheckRadar({
    pricing: context.pricing,
    seller: exactListingMatch ? context.seller : undefined,
    exactListingMatch,
    input,
    riskInput,
    linkAssessment,
  });

  return {
    checkedMarketHashName,
    matchedListing: exactListingMatch ? context.listing : undefined,
    seller: exactListingMatch ? context.seller : undefined,
    sellerSteamProfileUrl: exactListingMatch ? context.sellerSteamProfileUrl : undefined,
    pricing: context.pricing,
    safetyScore,
    verdict,
    source: input.source,
    radar,
    recommendation: recommendationFor(verdict, context.pricing, exactListingMatch),
    mainRisk: warnings[0] ?? "No blocking risk detected from the supplied evidence.",
    warnings,
    checklist: buildChecklist(input, exactListingMatch),
    exactListingMatch,
    nextStep: exactListingMatch && context.listing
      ? {
          kind: "OPEN_VERIFIED_LISTING",
          href: `/listings/${context.listing.id}`,
          label: "Create safer deal room",
        }
      : context.pricing
        ? {
            kind: "VERIFY_EXACT_ASSET",
            href: "/seller/setup",
            label: "Verify exact asset first",
          }
        : {
            kind: "WAIT_FOR_PRICING",
            href: "/listings",
            label: "Browse priced listings",
          },
  };
}

export function normalizeSkinCheckInput(input: SkinCheckInput): SkinCheckInput {
  return {
    ...input,
    marketHashName: input.marketHashName.trim(),
    wear: input.wear.trim(),
    source: input.source.trim() || "Unknown",
    pattern: input.pattern?.trim() || undefined,
    stickers: input.stickers.map((sticker) => sticker.trim()).filter(Boolean),
    sellerSteamProfileUrl: input.sellerSteamProfileUrl?.trim() || undefined,
    tradeOrInspectLink: input.tradeOrInspectLink?.trim() || undefined,
  };
}

export function buildCheckedMarketHashName(marketHashName: string, wear: string) {
  const name = marketHashName.trim();
  const exterior = wear.trim();
  if (!exterior || exterior === "Not Applicable") return name;
  const baseName = name.replace(/\s*\((Factory New|Minimal Wear|Field-Tested|Well-Worn|Battle-Scarred)\)\s*$/i, "");
  return `${baseName} (${exterior})`;
}

export function isExactVerifiedListingMatch(
  input: SkinCheckInput,
  listing: Listing,
  listingSellerSteamProfileUrl?: string,
  now = new Date(),
) {
  if (listing.status !== "ACTIVE") return false;
  if (!isListingOwnershipFresh(listing, LISTING_STALE_AFTER_MS, now)) return false;
  if (normalizeName(listing.item.marketHashName) !== normalizeName(buildCheckedMarketHashName(input.marketHashName, input.wear))) return false;
  if (normalizeName(listing.item.wear) !== normalizeName(input.wear)) return false;
  if (input.floatValue !== undefined && listing.item.floatValue !== undefined && Math.abs(input.floatValue - listing.item.floatValue) > 0.0001) return false;
  if (input.floatValue !== undefined && listing.item.floatValue === undefined) return false;
  if (input.pattern && normalizeName(listing.item.pattern ?? "") !== normalizeName(input.pattern)) return false;
  if (input.stickers.length > 0 && !sameStringSet(input.stickers, listing.item.stickers)) return false;
  if (
    input.sellerSteamProfileUrl &&
    normalizeSteamUrl(input.sellerSteamProfileUrl) !== normalizeSteamUrl(listingSellerSteamProfileUrl ?? "")
  ) return false;

  const link = assessTradeOrInspectLink(input.tradeOrInspectLink);
  if (link.kind === "EXTERNAL" || link.kind === "UNKNOWN_STEAM") return false;
  if (link.kind === "INSPECT" && normalizeInspectLink(input.tradeOrInspectLink ?? "") !== normalizeInspectLink(listing.item.inspectLink)) return false;
  if (
    link.kind === "TRADE" &&
    !tradeOfferMatchesSellerProfile(input.tradeOrInspectLink ?? "", listingSellerSteamProfileUrl ?? "")
  ) return false;
  return true;
}

function getSkinCheckVerdict(input: {
  input: SkinCheckInput;
  pricing?: SkinCheckPricing;
  exactListingMatch: boolean;
  riskInput?: DealRiskInput;
  linkAssessment: LinkAssessment;
  profileAssessment: "VALID" | "INVALID" | "MISSING";
}): SkinCheckVerdict {
  if (input.linkAssessment.kind === "EXTERNAL" || input.profileAssessment === "INVALID") return "HARD_AVOID";
  if (!input.pricing) return "INSUFFICIENT_DATA";
  if (input.input.askingPriceInr < input.pricing.fairLowInr * 0.7) return "HIGH_RISK";
  if (input.input.askingPriceInr > input.pricing.fairHighInr * 1.15) return "NEGOTIATE";
  if (!input.exactListingMatch || !input.riskInput) return "HIGH_RISK";
  return getSherpaVerdict(input.riskInput);
}

function buildDealRiskInput(
  input: SkinCheckInput,
  pricing: SkinCheckPricing,
  seller: SellerProfile,
  warnings: string[],
): DealRiskInput {
  return {
    sellerTrustScore: seller.trustScore,
    askingPriceInr: input.askingPriceInr,
    fairLowInr: pricing.fairLowInr,
    fairHighInr: pricing.fairHighInr,
    liquidityGrade: pricing.liquidityGrade,
    paymentIdentityStatus: seller.upiStatus,
    itemComplexity: input.pattern || input.stickers.length > 0 || pricing.liquidityGrade === "SPECIALIST" ? "SPECIALIST" : "NORMAL",
    tradeProtectionRisk: "NORMAL",
    scamFlags: seller.rollbackReports > 0 || warnings.some((warning) => warning.includes("does not match")) ? ["EVIDENCE_MISMATCH"] : [],
    userGoal: input.buyerGoal === "RESELL" ? "RESALE" : "PLAY",
  };
}

function buildWarnings(input: {
  input: SkinCheckInput;
  pricing?: SkinCheckPricing;
  exactListingMatch: boolean;
  seller?: SellerProfile;
  linkAssessment: LinkAssessment;
  profileAssessment: "VALID" | "INVALID" | "MISSING";
}) {
  const warnings: string[] = [];
  if (input.linkAssessment.kind === "EXTERNAL") warnings.push("The supplied link is outside Steam. Do not sign in or enter Steam credentials there.");
  if (input.linkAssessment.kind === "UNKNOWN_STEAM") warnings.push("The supplied Steam URL is not a valid trade offer or inspect link.");
  if (input.profileAssessment === "INVALID") warnings.push("The seller profile is not a valid Steam Community profile URL.");
  if (!input.pricing) warnings.push("No fresh independent price observations match this exact skin and wear.");
  if (!input.exactListingMatch) warnings.push("No active ownership-verified listing matches every supplied item and seller detail.");
  if (!input.input.sellerSteamProfileUrl && !input.exactListingMatch) warnings.push("Seller Steam profile was not supplied, so seller trust cannot be verified.");
  if (!input.input.tradeOrInspectLink && !input.exactListingMatch) warnings.push("No trade offer or inspect link was supplied for exact-item checking.");
  if (["Discord", "WhatsApp", "Instagram"].includes(input.input.source)) warnings.push(`${input.input.source} is an off-platform lead; verify every Steam and payment identity independently.`);
  if (input.input.pattern || input.input.stickers.length > 0) warnings.push("Pattern and sticker premiums need inspect-link and specialist review; base market prices may not capture them.");
  if (input.input.buyerGoal === "RESELL" && input.pricing && ["D", "SPECIALIST"].includes(input.pricing.liquidityGrade)) warnings.push("Thin liquidity makes the item unsuitable for a quick resale assumption.");
  if (input.seller?.rollbackReports) warnings.push("This seller has a recorded Steam protection rollback report.");
  if (input.seller?.upiStatus === "UPI_DECLARED") warnings.push("UPI is seller-declared but not independently verified; confirm the recipient name before payment.");
  if (input.seller?.upiStatus === "NOT_DECLARED") warnings.push("The matched seller has not declared a payment identity in SkinSherpa.");
  return Array.from(new Set(warnings));
}

function buildSkinCheckRadar(input: {
  pricing?: SkinCheckPricing;
  seller?: SellerProfile;
  exactListingMatch: boolean;
  input: SkinCheckInput;
  riskInput?: DealRiskInput;
  linkAssessment: LinkAssessment;
}): RadarItem[] {
  if (input.riskInput) {
    return buildRiskRadar(input.riskInput).map((item) =>
      item.label === "Item"
        ? {
            ...item,
            state: input.exactListingMatch ? item.state : "UNKNOWN",
            detail: input.exactListingMatch ? "Exact active Steam asset matches supplied details" : "No exact verified listing match",
          }
        : item,
    );
  }

  return [
    {
      label: "Seller",
      state: input.seller ? (input.seller.trustScore >= 70 ? "SAFE" : "CAUTION") : "UNKNOWN",
      detail: input.seller ? `Trust score ${input.seller.trustScore}/100` : "Seller identity not matched to a verified profile",
    },
    {
      label: "Item",
      state: input.exactListingMatch ? "SAFE" : "UNKNOWN",
      detail: input.exactListingMatch ? "Exact active Steam asset matched" : "Exact asset ownership not verified",
    },
    {
      label: "Price",
      state: input.pricing ? "CAUTION" : "UNKNOWN",
      detail: input.pricing ? `${input.pricing.confidence} confidence from ${input.pricing.sourceCount} source(s)` : "Fresh independent observations unavailable",
    },
    {
      label: "Payment",
      state: "UNKNOWN",
      detail: "UPI identity must be checked before payment",
    },
    {
      label: "Steam Protection",
      state: input.linkAssessment.kind === "EXTERNAL" ? "RISK" : "CAUTION",
      detail: "Treat the trade as reversible until the 8-day SkinSherpa buffer ends",
    },
  ];
}

function recommendationFor(verdict: SkinCheckVerdict, pricing: SkinCheckPricing | undefined, exactListingMatch: boolean) {
  if (verdict === "INSUFFICIENT_DATA") return "Wait for fresh independent pricing. SkinSherpa will not estimate fair value from the seller's asking price.";
  if (verdict === "HARD_AVOID") return "Do not proceed through the supplied link or payment route. Rebuild the deal from verified Steam details.";
  if (verdict === "HIGH_RISK") return pricing
    ? exactListingMatch
      ? "Pause for manual review before direct payment. One or more item, seller, or liquidity risks remain."
      : "The price can be assessed, but the exact item and seller are not verified. Do not pay yet."
    : "Do not pay until price and ownership evidence are available.";
  if (verdict === "NEGOTIATE") return `Target the evidence-weighted midpoint near INR ${pricing?.negotiationTargetInr.toLocaleString("en-IN") ?? "-"}; require proof for any pattern or sticker premium.`;
  return exactListingMatch
    ? "Price, seller, and exact-item evidence are aligned for a safer direct deal room."
    : "Price appears reasonable, but verify the exact Steam asset before payment.";
}

function buildChecklist(input: SkinCheckInput, exactListingMatch: boolean) {
  return [
    exactListingMatch ? "Re-open the matched inspect link and compare asset details before accepting." : "Require the seller to create an exact ownership-verified listing.",
    "Open the seller profile directly on steamcommunity.com; never use a login link sent in chat.",
    "Confirm item name, wear, float, pattern, stickers, and asset ID inside the Steam trade offer.",
    "Confirm the UPI recipient name matches the seller identity before sending money.",
    "Keep payment proof and treat the trade as reversible until the 8-day finalization buffer ends.",
    ...(input.buyerGoal === "RESELL" ? ["Check liquidity and spread again; a fair purchase price does not guarantee a quick resale."] : []),
  ];
}

type LinkAssessment = { kind: "MISSING" | "TRADE" | "INSPECT" | "EXTERNAL" | "UNKNOWN_STEAM" };

function assessTradeOrInspectLink(value?: string): LinkAssessment {
  if (!value) return { kind: "MISSING" };
  if (/^steam:\/\//i.test(value)) return { kind: "INSPECT" };
  try {
    const url = new URL(value);
    if (url.hostname.toLowerCase() !== "steamcommunity.com") return { kind: "EXTERNAL" };
    if (
      url.pathname === "/tradeoffer/new/" &&
      /^\d+$/.test(url.searchParams.get("partner") ?? "") &&
      Boolean(url.searchParams.get("token"))
    ) return { kind: "TRADE" };
    return { kind: "UNKNOWN_STEAM" };
  } catch {
    return { kind: "EXTERNAL" };
  }
}

function assessSteamProfileUrl(value?: string) {
  if (!value) return "MISSING" as const;
  try {
    const url = new URL(value);
    return url.protocol === "https:" && url.hostname.toLowerCase() === "steamcommunity.com" && /^\/(id|profiles)\/[^/]+\/?$/i.test(url.pathname)
      ? "VALID" as const
      : "INVALID" as const;
  } catch {
    return "INVALID" as const;
  }
}

function sameStringSet(left: string[], right: string[]) {
  const normalizedLeft = left.map(normalizeName).sort();
  const normalizedRight = right.map(normalizeName).sort();
  return normalizedLeft.length === normalizedRight.length && normalizedLeft.every((value, index) => value === normalizedRight[index]);
}

function normalizeSteamUrl(value: string) {
  return value.trim().replace(/\/$/, "").toLowerCase();
}

function normalizeInspectLink(value: string) {
  const trimmed = value.trim();
  try {
    return decodeURIComponent(trimmed).replace(/\s+/g, "").toLowerCase();
  } catch {
    return "";
  }
}

function tradeOfferMatchesSellerProfile(tradeOfferUrl: string, sellerProfileUrl: string) {
  try {
    const tradeUrl = new URL(tradeOfferUrl);
    const profileUrl = new URL(sellerProfileUrl);
    const partner = tradeUrl.searchParams.get("partner");
    const steamId64 = profileUrl.pathname.match(/^\/profiles\/(\d+)\/?$/i)?.[1];
    if (!partner || !steamId64) return false;
    return BigInt(partner) + BigInt("76561197960265728") === BigInt(steamId64);
  } catch {
    return false;
  }
}

function normalizeName(value: string) {
  return value.trim().replace(/\s+/g, " ").toLowerCase();
}
