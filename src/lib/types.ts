export type RecommendationAction =
  | "WATCH"
  | "HOLD"
  | "TRIM"
  | "UPGRADE"
  | "TRADE-UP";

export type SteamTag = {
  category?: string;
  internal_name?: string;
  localized_category_name?: string;
  localized_tag_name?: string;
};

export type InventoryItem = {
  assetId: string;
  classId: string;
  instanceId: string;
  quantity: number;
  name: string;
  marketHashName: string;
  marketName: string;
  imageUrl: string | null;
  inspectLink: string | null;
  type: string | null;
  rarity: string | null;
  collection: string | null;
  weapon: string | null;
  exterior: string | null;
  quality: string | null;
  category: string | null;
  tradable: boolean;
  marketable: boolean;
  commodity: boolean;
  tags: SteamTag[];
};

export type InventoryFetchResult = {
  steamId: string;
  fetchedAt: string;
  totalInventoryCount: number;
  items: InventoryItem[];
  warnings: string[];
};

export type PriceQuote = {
  marketHashName: string;
  currency: string;
  price: number | null;
  suggestedPrice: number | null;
  minPrice: number | null;
  medianPrice: number | null;
  meanPrice: number | null;
  quantity: number | null;
  source: "Skinport" | "Steam Market";
  marketUrl: string | null;
  itemUrl: string | null;
  updatedAt: string | null;
};

export type PriceFetchResult = {
  quotes: Record<string, PriceQuote>;
  currency: string;
  provider: string;
  warnings: string[];
};

export type SnapshotHolding = {
  marketHashName: string;
  name: string;
  imageUrl: string | null;
  quantity: number;
  assetIds: string[];
  tradable: boolean;
  marketable: boolean;
  commodity: boolean;
  type: string | null;
  rarity: string | null;
  collection: string | null;
  weapon: string | null;
  exterior: string | null;
  quality: string | null;
  category: string | null;
  inspectLink: string | null;
  unitPrice: number | null;
  totalValue: number | null;
  priceSource: string | null;
  providerQuantity: number | null;
  marketUrl: string | null;
};

export type InventorySnapshot = {
  version: 1;
  id: string;
  steamId: string;
  fetchedAt: string;
  currency: string;
  totalInventoryCount: number;
  totalValue: number;
  pricedHoldings: number;
  unpricedHoldings: number;
  priceProvider: string;
  holdings: SnapshotHolding[];
  warnings: string[];
};

export type DashboardHolding = SnapshotHolding & {
  action: RecommendationAction;
  conviction: number;
  rationale: string;
  trend7d: number | null;
  trend30d: number | null;
  priceSeries: number[];
  signalTags: string[];
};

export type TradeupCandidate = {
  key: string;
  inputRarity: string;
  targetRarity: string;
  collection: string;
  quality: "Normal" | "StatTrak™";
  count: number;
  estimatedInputValue: number;
  averageInputPrice: number;
  sampleNames: string[];
  rationale: string;
};

export type UpgradeCandidate = {
  sourceNames: string[];
  targetName: string;
  estimatedBudget: number;
  rationale: string;
};

export type DashboardModel = {
  latest: InventorySnapshot | null;
  holdings: DashboardHolding[];
  insights: string[];
  tradeups: TradeupCandidate[];
  upgrades: UpgradeCandidate[];
  actionCounts: Record<RecommendationAction, number>;
  snapshotCount: number;
};
