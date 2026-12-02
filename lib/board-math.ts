import type { MarketPhase } from "./types";

export type BoardRow = {
  id: string;
  symbol: string;
  name: string;
  assetType: string;
  image: string | null;
  tokenPrice: number | null;
  refPrice: number | null;
  premium: number | null;
  volume24h: number | null;
  change24h: number | null;
  phase: MarketPhase;
};

export type BoardPick = {
  id: string;
  symbol: string;
  issuer: string;
  mint: string;
  premium: number | null;
  liquidityUsd: number | null;
  poolSource: string;
};

/** Tokenized market price versus the stock oracle. Null when either side is missing. */
export function marketPremium(tokenPrice: number | null, refPrice: number | null): number | null {
  if (tokenPrice == null || refPrice == null || tokenPrice <= 0 || refPrice <= 0) return null;
  return tokenPrice / refPrice - 1;
}

export type PickCandidate = {
  symbol: string;
  issuer: string;
  mint: string;
  premium: number | null;
  liquidityUsd: number | null;
};

/** Prefer the Solana listing closest to fair, then the deepest pool. */
export function chooseListing(candidates: PickCandidate[]): PickCandidate | null {
  const priced = candidates.filter((row) => row.premium != null && (row.liquidityUsd ?? 0) > 0);
  if (priced.length) {
    return [...priced].sort((a, b) => Math.abs(a.premium!) - Math.abs(b.premium!))[0] ?? null;
  }
  const liquid = [...candidates].sort((a, b) => (b.liquidityUsd ?? 0) - (a.liquidityUsd ?? 0));
  return liquid[0] ?? null;
}
