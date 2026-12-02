export type MarketPhase = "REGULAR" | "EXTENDED" | "CLOSED";

export type Currency = "USD" | "BRL" | "MXN";

export type GuardLevel = "OK" | "WARN" | "BLOCK";

export type GuardCode =
  | "DEVIATION"
  | "THIN_POOL"
  | "OFF_HOURS"
  | "REF_UNCERTAIN"
  | "MULTIPLIER_PENDING"
  | "TOKEN_RESTRICTED"
  | "QUOTE_STALE";

export type DataOrigin = "live" | "recorded";

export type CatalogItem = {
  id: string;
  symbol: string;
  name: string;
  asset_type?: string;
};

export type PoolStats = {
  liquidityUsd: number | null;
  volume24hUsd: number | null;
  poolCount: number;
  priceUsd: number | null;
  dex: string | null;
  poolName: string | null;
  source: "coingecko" | "geckoterminal" | "recorded" | "none";
  known: boolean;
};

export type VersionView = {
  coinId: string;
  symbol: string;
  name: string;
  mint: string;
  issuerId: string | null;
  issuerName: string;
  decimals: number;
  multiplier: number;
  newMultiplier: number | null;
  multiplierEffectiveAt: number | null;
  multiplierPending: boolean;
  paused: boolean;
  tradingHalted: boolean;
  frozenDefault: boolean;
  restricted: boolean;
  pool: PoolStats;
  premium: number | null;
  fairTokenUsd: number | null;
};

export type RefView = {
  value: number | null;
  source: "yahoo" | "hyperliquid" | "coingecko-consensus" | "none";
  sourceLabel: string;
  timestamp: number | null;
  isProxy: boolean;
  isActionPrice: boolean;
  onlyConsensus: boolean;
  disagreement: number | null;
  recorded: boolean;
  alternatives: { source: string; label: string; value: number; timestamp: number | null }[];
};

export type PhaseView = {
  phase: MarketPhase;
  calendar: MarketPhase;
  xstocks: MarketPhase | null;
  yahoo: MarketPhase | null;
  label: string;
};

export type AssetView = {
  rwaId: string;
  symbol: string;
  name: string;
  assetType: string;
  image: string | null;
  phase: PhaseView;
  ref: RefView;
  consensusPrice: number | null;
  versions: VersionView[];
  recorded: boolean;
  recordedAt: string | null;
  poolAttribution: boolean;
};

export type RouteProvider = "jupiter" | "rift" | "rift-restricted";

export type GuardInput = {
  deviation: number | null;
  liquidityUsd: number | null;
  volume24hUsd: number | null;
  orderUsd: number;
  poolsKnown: boolean;
  phase: MarketPhase;
  refDisagreement: number | null;
  onlyConsensus: boolean;
  hasReference: boolean;
  multiplierPending: boolean;
  paused: boolean;
  tradingHalted: boolean;
  frozenDefault: boolean;
  quoteStale: boolean;
  thresholdPct: number;
  refLabel: string;
  refClock: string;
};

export type GuardReason = {
  code: GuardCode;
  level: GuardLevel;
  message: string;
};

export type GuardVerdict = {
  level: GuardLevel;
  reasons: GuardReason[];
  thresholdPct: number;
  deviation: number | null;
};

export type RouteCard = {
  provider: RouteProvider;
  label: string;
  detail: string;
  available: boolean;
  unavailableReason?: string;
  executable: boolean;
  originId: string;
  originLabel: string;
  amountInHuman: string;
  amountInRaw: string | null;
  inputSymbol: string;
  amountInUsd: number;
  outHuman: number | null;
  sharesOut: number | null;
  costUsd: number | null;
  effUsd: number | null;
  refUsd: number | null;
  deviation: number | null;
  premium: number | null;
  routeCost: number | null;
  feeBps: number | null;
  feeUsd: number | null;
  priceImpactPct: number | null;
  executionCostUsd: number | null;
  etaLabel: string;
  expiresAt: number | null;
  router: string | null;
  venues: string[];
  requestId: string | null;
  quoteId: string | null;
  recorded: boolean;
  anomalous: boolean;
  anomalousReason: string | null;
  guardInput: GuardInput;
  verdict: GuardVerdict;
  snapshotToken: string | null;
};

export type RoutesResponse = {
  recorded: boolean;
  currency: Currency;
  amountInput: number;
  amountUsd: number;
  fx: { brl: number; mxn: number; usd: number };
  ref: RefView;
  phase: PhaseView;
  version: Pick<VersionView, "mint" | "symbol" | "issuerName" | "decimals" | "multiplier" | "premium">;
  routes: RouteCard[];
};

export type Receipt = {
  id: string;
  createdAt: string;
  executed: boolean;
  recorded: boolean;
  assetSymbol: string;
  assetName: string;
  versionSymbol: string;
  issuer: string;
  mint: string;
  provider: string;
  providerLabel: string;
  originLabel: string;
  inputSymbol: string;
  amountInHuman: string;
  paidUsd: number;
  paidLocal: number;
  localCurrency: Currency;
  fxRate: number;
  sharesOut: number;
  multiplier: number;
  effUsd: number;
  refUsd: number;
  refSource: string;
  refClock: string;
  phase: MarketPhase;
  deviation: number;
  premium: number | null;
  routeCost: number | null;
  thresholdPct: number;
  verdict: GuardLevel;
  reasons: string[];
  signature?: string | null;
  riftOrderId?: string | null;
  riftStatus?: string | null;
  depositTx?: string | null;
  payoutTx?: string | null;
  disclaimer: string;
};
