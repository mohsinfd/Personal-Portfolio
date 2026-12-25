import type {
  DashboardHolding,
  DashboardModel,
  InventorySnapshot,
  RecommendationAction,
  SnapshotHolding,
  TradeupCandidate,
  UpgradeCandidate,
} from "@/lib/types";

const RARITY_ORDER = [
  "Consumer Grade",
  "Industrial Grade",
  "Mil-Spec Grade",
  "Restricted",
  "Classified",
  "Covert",
];

const ACTIONS: RecommendationAction[] = ["WATCH", "HOLD", "TRIM", "UPGRADE", "TRADE-UP"];
const MIN_UPGRADE_BUDGET = 10;
const MIN_DUPLICATE_UPGRADE_VALUE = 10;
const MAX_TARGET_PREMIUM = 1.15;

export function buildDashboard(snapshots: InventorySnapshot[]): DashboardModel {
  const latest = snapshots.at(-1) ?? null;

  if (!latest) {
    return {
      latest: null,
      holdings: [],
      insights: [],
      tradeups: [],
      upgrades: [],
      actionCounts: emptyActionCounts(),
      snapshotCount: 0,
    };
  }

  const tradeups = findTradeupCandidates(latest);
  const tradeupKeys = new Set(tradeups.map((candidate) => candidate.key));
  const holdings = latest.holdings.map((holding) =>
    scoreHolding(holding, snapshots, tradeupKeys),
  );
  const upgrades = findUpgradeCandidates(holdings);

  return {
    latest,
    holdings: [...holdings].sort((a, b) => {
      const actionRank = actionPriority(b.action) - actionPriority(a.action);
      return actionRank || b.conviction - a.conviction || (b.totalValue ?? 0) - (a.totalValue ?? 0);
    }),
    insights: makeInsights(latest, holdings, snapshots),
    tradeups,
    upgrades,
    actionCounts: countActions(holdings),
    snapshotCount: snapshots.length,
  };
}

function scoreHolding(
  holding: SnapshotHolding,
  snapshots: InventorySnapshot[],
  tradeupKeys: Set<string>,
): DashboardHolding {
  const trend7d = trendSince(holding.marketHashName, snapshots, 7);
  const trend30d = trendSince(holding.marketHashName, snapshots, 30);
  const priceSeries = priceSeriesFor(holding.marketHashName, snapshots);
  const tradeupKey = tradeupCandidateKey(holding);
  const isTradeupInput =
    Boolean(tradeupKey && tradeupKeys.has(tradeupKey)) &&
    (holding.unitPrice ?? Number.POSITIVE_INFINITY) <= 5;

  const { action, conviction, rationale, signalTags } = recommendHolding(
    holding,
    trend7d,
    trend30d,
    isTradeupInput,
  );

  return {
    ...holding,
    action,
    conviction,
    rationale,
    trend7d,
    trend30d,
    priceSeries,
    signalTags,
  };
}

function recommendHolding(
  holding: SnapshotHolding,
  trend7d: number | null,
  trend30d: number | null,
  isTradeupInput: boolean,
) {
  const signalTags: string[] = [];
  const liquidity = holding.providerQuantity ?? 0;
  const value = holding.totalValue ?? 0;
  let action: RecommendationAction = "HOLD";
  let conviction = 45;
  let rationale = "Hold until the dashboard has more saved price history.";

  if (holding.unitPrice === null) {
    return {
      action: "HOLD" as const,
      conviction: 25,
      rationale: "No reliable market quote was returned for this item.",
      signalTags: ["unpriced"],
    };
  }

  if (trend7d !== null) {
    signalTags.push(`${signedPercent(trend7d)} 7d`);
  }

  if (trend30d !== null) {
    signalTags.push(`${signedPercent(trend30d)} 30d`);
  }

  if (liquidity > 0) {
    signalTags.push(liquidity >= 20 ? "liquid" : "thin market");
  }

  if (isTradeupInput) {
    action = "TRADE-UP";
    conviction = 70;
    rationale = "You have enough low-cost inputs in this rarity/collection bucket to review a trade-up.";
  } else if (trend7d !== null && trend30d !== null && trend7d >= 4 && trend30d >= 8) {
    action = "WATCH";
    conviction = 78;
    rationale = "Short-term and medium-term momentum are both positive; add to watchlist before buying.";
  } else if (trend7d !== null && trend30d !== null && trend7d <= -5 && trend30d <= -8) {
    action = "TRIM";
    conviction = 76;
    rationale = "Both the 7-day and 30-day moves are negative; review whether to reduce exposure.";
  } else if (trend30d !== null && trend30d >= 10) {
    action = "HOLD";
    conviction = 68;
    rationale = "The 30-day trend is constructive, so avoid selling into strength too early.";
  } else if (trend30d !== null && trend30d <= -12 && value >= 10) {
    action = "UPGRADE";
    conviction = 64;
    rationale = "This holding is weakening enough to consider rotating into stronger items.";
  } else if (
    holding.quantity >= 4 &&
    holding.unitPrice <= 2 &&
    value >= MIN_DUPLICATE_UPGRADE_VALUE &&
    holding.marketable
  ) {
    action = "UPGRADE";
    conviction = 56;
    rationale = "Duplicate low-value items can fund a cleaner upgrade target.";
  } else if (liquidity > 0 && liquidity < 5 && value >= 20) {
    action = "HOLD";
    conviction = 58;
    rationale = "The market looks thin, so forced selling may leave value on the table.";
  }

  conviction += liquidity >= 20 ? 8 : liquidity > 0 ? 3 : -5;
  conviction += holding.tradable ? 4 : -6;
  conviction = Math.max(15, Math.min(95, conviction));

  return { action, conviction, rationale, signalTags };
}

function trendSince(
  marketHashName: string,
  snapshots: InventorySnapshot[],
  days: number,
) {
  const latest = snapshots.at(-1);
  const latestHolding = latest?.holdings.find(
    (holding) => holding.marketHashName === marketHashName,
  );

  if (!latest || !latestHolding?.unitPrice) {
    return null;
  }

  const cutoff = Date.parse(latest.fetchedAt) - days * 24 * 60 * 60 * 1000;
  const oldestAcceptable = Date.parse(latest.fetchedAt) - days * 1.5 * 24 * 60 * 60 * 1000;
  const baselineSnapshot = snapshots
    .filter(
      (snapshot) =>
        snapshot.currency === latest.currency &&
        Date.parse(snapshot.fetchedAt) <= cutoff &&
        Date.parse(snapshot.fetchedAt) >= oldestAcceptable,
    )
    .at(-1);
  const baselineHolding = baselineSnapshot?.holdings.find(
    (holding) => holding.marketHashName === marketHashName,
  );

  if (!baselineHolding?.unitPrice) {
    return null;
  }

  if (
    latestHolding.priceSource &&
    baselineHolding.priceSource &&
    latestHolding.priceSource !== baselineHolding.priceSource
  ) {
    return null;
  }

  return ((latestHolding.unitPrice - baselineHolding.unitPrice) / baselineHolding.unitPrice) * 100;
}

function priceSeriesFor(marketHashName: string, snapshots: InventorySnapshot[]) {
  return snapshots
    .slice(-12)
    .map(
      (snapshot) =>
        snapshot.holdings.find((holding) => holding.marketHashName === marketHashName)?.unitPrice,
    )
    .filter((price): price is number => typeof price === "number" && Number.isFinite(price));
}

function findTradeupCandidates(snapshot: InventorySnapshot) {
  const grouped = new Map<string, SnapshotHolding[]>();

  for (const holding of snapshot.holdings) {
    const key = tradeupCandidateKey(holding);
    if (!key) {
      continue;
    }

    const bucket = grouped.get(key) ?? [];
    bucket.push(holding);
    grouped.set(key, bucket);
  }

  const candidates: TradeupCandidate[] = [];

  for (const [key, holdings] of grouped.entries()) {
    const count = holdings.reduce((sum, holding) => sum + holding.quantity, 0);
    if (count < 10) {
      continue;
    }

    const [collection, inputRarity, quality] = key.split("::");
    const targetRarity = nextRarity(inputRarity);
    if (!targetRarity) {
      continue;
    }

    const estimatedInputValue = roundMoney(
      holdings.reduce((sum, holding) => sum + (holding.totalValue ?? 0), 0),
    );

    candidates.push({
      key,
      inputRarity,
      targetRarity,
      collection,
      quality: quality === "StatTrak" ? "StatTrak™" : "Normal",
      count,
      estimatedInputValue,
      averageInputPrice: roundMoney(estimatedInputValue / count),
      sampleNames: holdings.slice(0, 4).map((holding) => holding.name),
      rationale:
        "Eligible count exists; float inspection and output pool pricing are the next EV checks.",
    });
  }

  return candidates.sort((a, b) => b.count - a.count || a.averageInputPrice - b.averageInputPrice);
}

function findUpgradeCandidates(holdings: DashboardHolding[]) {
  const funding = holdings
    .filter(
      (holding) =>
        ["TRIM", "UPGRADE"].includes(holding.action) &&
        holding.totalValue !== null &&
        holding.totalValue > 0 &&
        holding.tradable &&
        holding.marketable,
    )
    .sort((a, b) => (b.totalValue ?? 0) - (a.totalValue ?? 0))
    .slice(0, 4);

  if (funding.length === 0) {
    return [] satisfies UpgradeCandidate[];
  }

  const budget = roundMoney(funding.reduce((sum, holding) => sum + (holding.totalValue ?? 0), 0));

  if (budget < MIN_UPGRADE_BUDGET) {
    return [] satisfies UpgradeCandidate[];
  }

  const fundingNames = new Set(funding.map((holding) => holding.marketHashName));
  const target = holdings
    .filter(
      (holding) =>
        ["WATCH", "HOLD"].includes(holding.action) &&
        holding.conviction >= 65 &&
        holding.unitPrice !== null &&
        holding.unitPrice > 0 &&
        holding.unitPrice <= budget * MAX_TARGET_PREMIUM &&
        !fundingNames.has(holding.marketHashName),
    )
    .sort((a, b) => {
      const aGap = Math.abs((a.unitPrice ?? 0) - budget);
      const bGap = Math.abs((b.unitPrice ?? 0) - budget);
      return aGap - bGap || b.conviction - a.conviction;
    })[0];

  if (!target) {
    return [] satisfies UpgradeCandidate[];
  }

  return [{
    sourceNames: funding.map((holding) => holding.name),
    targetName: target.name,
    estimatedBudget: budget,
    rationale:
      "Consolidate weaker or duplicate inventory value into a target the funding basket can realistically cover.",
  }];
}

function makeInsights(
  latest: InventorySnapshot,
  holdings: DashboardHolding[],
  snapshots: InventorySnapshot[],
) {
  const insights: string[] = [];
  const pricedRatio =
    latest.holdings.length === 0
      ? 0
      : Math.round((latest.pricedHoldings / latest.holdings.length) * 100);
  const strongest = holdings
    .filter((holding) => holding.trend7d !== null || holding.trend30d !== null)
    .sort((a, b) => (b.trend7d ?? b.trend30d ?? 0) - (a.trend7d ?? a.trend30d ?? 0))[0];
  const largest = [...holdings].sort((a, b) => (b.totalValue ?? 0) - (a.totalValue ?? 0))[0];

  insights.push(`${pricedRatio}% of unique holdings have a usable quote in ${latest.currency}.`);

  if (largest) {
    insights.push(`${largest.name} is the largest position by estimated value.`);
  }

  if (strongest) {
    insights.push(`${strongest.name} is showing the strongest saved momentum signal.`);
  } else if (snapshots.length < 2) {
    insights.push("Momentum signals will unlock after repeated syncs create a price trail.");
  }

  if (latest.warnings.length > 0) {
    insights.push(`${latest.warnings.length} data warning(s) need review before acting.`);
  }

  return insights;
}

function tradeupCandidateKey(holding: SnapshotHolding) {
  if (
    !holding.collection ||
    !holding.rarity ||
    !nextRarity(holding.rarity) ||
    !holding.weapon ||
    !holding.marketable
  ) {
    return null;
  }

  if (holding.quality?.toLowerCase().includes("souvenir")) {
    return null;
  }

  return `${holding.collection}::${holding.rarity}::${tradeupQuality(holding)}`;
}

function tradeupQuality(holding: SnapshotHolding) {
  return holding.quality?.toLowerCase().includes("stattrak") ? "StatTrak" : "Normal";
}

function nextRarity(rarity: string) {
  const index = RARITY_ORDER.findIndex((entry) => entry === rarity);
  return index >= 0 ? RARITY_ORDER[index + 1] ?? null : null;
}

function countActions(holdings: DashboardHolding[]) {
  const counts = emptyActionCounts();

  for (const holding of holdings) {
    counts[holding.action] += 1;
  }

  return counts;
}

function emptyActionCounts() {
  return ACTIONS.reduce(
    (counts, action) => ({ ...counts, [action]: 0 }),
    {} as Record<RecommendationAction, number>,
  );
}

function actionPriority(action: RecommendationAction) {
  return {
    WATCH: 5,
    TRIM: 4,
    "TRADE-UP": 3,
    UPGRADE: 2,
    HOLD: 1,
  }[action];
}

function signedPercent(value: number) {
  const sign = value > 0 ? "+" : "";
  return `${sign}${value.toFixed(1)}%`;
}

function roundMoney(value: number) {
  return Math.round(value * 100) / 100;
}
