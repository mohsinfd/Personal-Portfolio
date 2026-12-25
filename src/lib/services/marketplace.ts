import type { Confidence, LiquidityGrade, Listing, SellerProfile, TrustTier } from "@/lib/domain";
import { LISTING_STALE_AFTER_MS, isListingOwnershipFresh } from "@/lib/services/listing-ownership-verification";
import { getSellerTransactionLimitPolicy } from "@/lib/trust/transaction-limits";

export type MarketplaceSort = "RECOMMENDED" | "PRICE_ASC" | "PRICE_DESC" | "TRUST_DESC" | "NEWEST";
export type MarketplacePricePosition = "BELOW_RANGE" | "IN_RANGE" | "ABOVE_RANGE" | "UNPRICED";

export type MarketplaceQuery = {
  search?: string;
  category?: string;
  wear?: string;
  liquidity?: LiquidityGrade;
  confidence?: Confidence;
  pricePosition?: MarketplacePricePosition;
  maxPriceInr?: number;
  sort?: MarketplaceSort;
};

export type MarketplaceSellerSummary = {
  id: string;
  displayName: string;
  trustTier: TrustTier;
  trustScore: number;
  finalizedDeals: number;
  disputeCount: number;
  badges: string[];
  adminReviewed: boolean;
};

export type MarketplaceListing = {
  listing: Listing;
  seller: MarketplaceSellerSummary;
  pricePosition: MarketplacePricePosition;
  suspiciouslyLow: boolean;
  askVsFairPercent?: number;
  verificationAgeMinutes: number;
  requiresManualReview: boolean;
  shortlisted: boolean;
  recommendationScore: number;
};

export type MarketplaceResult = {
  items: MarketplaceListing[];
  total: number;
  facets: {
    categories: string[];
    wears: string[];
    liquidityGrades: LiquidityGrade[];
    confidenceLevels: Confidence[];
  };
};

export function buildMarketplace(
  listings: Listing[],
  sellers: SellerProfile[],
  shortlistedListingIds: ReadonlySet<string> = new Set(),
  query: MarketplaceQuery = {},
  now = new Date(),
): MarketplaceResult {
  const sellerById = new Map(sellers.map((seller) => [seller.id, seller]));
  const activeItems = listings.flatMap((listing) => {
    const seller = sellerById.get(listing.sellerId);
    if (!seller || seller.isBanned || listing.status !== "ACTIVE" || !isListingOwnershipFresh(listing, LISTING_STALE_AFTER_MS, now)) {
      return [];
    }
    return [buildMarketplaceListing(listing, seller, shortlistedListingIds.has(listing.id), now)];
  });

  const facets = buildFacets(activeItems);
  const normalizedSearch = query.search?.trim().toLocaleLowerCase();
  const maxPriceInr = Number.isFinite(query.maxPriceInr) && Number(query.maxPriceInr) > 0 ? Number(query.maxPriceInr) : undefined;
  const items = activeItems
    .filter((item) => !normalizedSearch || marketplaceSearchText(item).includes(normalizedSearch))
    .filter((item) => !query.category || item.listing.item.category === query.category)
    .filter((item) => !query.wear || item.listing.item.wear === query.wear)
    .filter((item) => !query.liquidity || item.listing.liquidityGrade === query.liquidity)
    .filter((item) => !query.confidence || item.listing.confidence === query.confidence)
    .filter((item) => !query.pricePosition || item.pricePosition === query.pricePosition)
    .filter((item) => !maxPriceInr || item.listing.askingPriceInr <= maxPriceInr)
    .sort(marketplaceSorter(query.sort ?? "RECOMMENDED"));

  return { items, total: items.length, facets };
}

export function buildMarketplaceListing(
  listing: Listing,
  seller: SellerProfile,
  shortlisted = false,
  now = new Date(),
): MarketplaceListing {
  const policy = getSellerTransactionLimitPolicy(seller);
  const pricePosition = getMarketplacePricePosition(listing);
  const suspiciouslyLow = pricePosition === "BELOW_RANGE" && listing.askingPriceInr < listing.fairLowInr * 0.7;
  const fairMidpoint = listing.fairLowInr > 0 && listing.fairHighInr > 0
    ? (listing.fairLowInr + listing.fairHighInr) / 2
    : undefined;
  const askVsFairPercent = fairMidpoint
    ? Math.round(((listing.askingPriceInr - fairMidpoint) / fairMidpoint) * 100)
    : undefined;
  const verificationAgeMinutes = Math.max(0, Math.floor((now.getTime() - listing.ownershipVerifiedAt.getTime()) / 60_000));
  const requiresManualReview = listing.askingPriceInr > policy.maxSingleDirectP2PInr;

  return {
    listing,
    seller: buildMarketplaceSellerSummary(seller),
    pricePosition,
    suspiciouslyLow,
    askVsFairPercent,
    verificationAgeMinutes,
    requiresManualReview,
    shortlisted,
    recommendationScore: scoreMarketplaceListing(listing, seller, pricePosition, suspiciouslyLow, verificationAgeMinutes, requiresManualReview),
  };
}

export function buildMarketplaceSellerSummary(seller: SellerProfile): MarketplaceSellerSummary {
  return {
    id: seller.id,
    displayName: seller.displayName,
    trustTier: seller.trustTier,
    trustScore: seller.trustScore,
    finalizedDeals: seller.finalizedDeals,
    disputeCount: seller.disputeCount,
    badges: seller.badges,
    adminReviewed: seller.adminReviewed,
  };
}

function getMarketplacePricePosition(listing: Listing): MarketplacePricePosition {
  if (listing.fairLowInr <= 0 || listing.fairHighInr <= 0 || listing.confidence === "UNKNOWN") return "UNPRICED";
  if (listing.askingPriceInr < listing.fairLowInr) return "BELOW_RANGE";
  if (listing.askingPriceInr <= listing.fairHighInr) return "IN_RANGE";
  return "ABOVE_RANGE";
}

function scoreMarketplaceListing(
  listing: Listing,
  seller: SellerProfile,
  pricePosition: MarketplacePricePosition,
  suspiciouslyLow: boolean,
  verificationAgeMinutes: number,
  requiresManualReview: boolean,
) {
  const priceScore = suspiciouslyLow ? -24 : pricePosition === "BELOW_RANGE" ? 21 : pricePosition === "IN_RANGE" ? 18 : pricePosition === "ABOVE_RANGE" ? 4 : 0;
  const liquidityScore = { A: 16, B: 12, C: 8, D: 4, SPECIALIST: 2 }[listing.liquidityGrade];
  const confidenceScore = { HIGH: 14, MEDIUM: 9, LOW: 4, UNKNOWN: 0 }[listing.confidence];
  const freshnessScore = verificationAgeMinutes <= 30 ? 12 : verificationAgeMinutes <= 360 ? 8 : 4;
  return seller.trustScore + priceScore + liquidityScore + confidenceScore + freshnessScore - (requiresManualReview ? 12 : 0);
}

function buildFacets(items: MarketplaceListing[]) {
  return {
    categories: uniqueSorted(items.map((item) => item.listing.item.category)),
    wears: uniqueSorted(items.map((item) => item.listing.item.wear)),
    liquidityGrades: uniqueSorted(items.map((item) => item.listing.liquidityGrade)) as LiquidityGrade[],
    confidenceLevels: uniqueSorted(items.map((item) => item.listing.confidence)) as Confidence[],
  };
}

function marketplaceSearchText(item: MarketplaceListing) {
  return [
    item.listing.item.marketHashName,
    item.listing.item.category,
    item.listing.item.wear,
    item.listing.item.pattern,
    item.listing.item.stickers.join(" "),
    item.seller.displayName,
  ]
    .filter(Boolean)
    .join(" ")
    .toLocaleLowerCase();
}

function marketplaceSorter(sort: MarketplaceSort) {
  return (left: MarketplaceListing, right: MarketplaceListing) => {
    if (sort === "PRICE_ASC") return left.listing.askingPriceInr - right.listing.askingPriceInr;
    if (sort === "PRICE_DESC") return right.listing.askingPriceInr - left.listing.askingPriceInr;
    if (sort === "TRUST_DESC") return right.seller.trustScore - left.seller.trustScore || right.recommendationScore - left.recommendationScore;
    if (sort === "NEWEST") return right.listing.createdAt.getTime() - left.listing.createdAt.getTime();
    return right.recommendationScore - left.recommendationScore || right.listing.createdAt.getTime() - left.listing.createdAt.getTime();
  };
}

function uniqueSorted(values: string[]) {
  return [...new Set(values)].sort((left, right) => left.localeCompare(right));
}
