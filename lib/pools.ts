export type PoolRow = {
  name: string | null;
  liquidityUsd: number;
  volume24hUsd: number;
  priceUsd: number | null;
  dex: string | null;
};

export type PoolSummary = {
  liquidityUsd: number;
  volume24hUsd: number;
  poolCount: number;
  priceUsd: number | null;
  dex: string | null;
  poolName: string | null;
};

export function num(value: unknown): number | null {
  if (typeof value === "number" && Number.isFinite(value)) return value;
  if (typeof value === "string" && value.trim() !== "") {
    const n = Number(value);
    return Number.isFinite(n) ? n : null;
  }
  return null;
}

/** Preço do mint dentro do pool, seja ele base ou quote. */
export function priceOfMint(pool: {
  baseId?: string | null;
  quoteId?: string | null;
  basePriceUsd?: unknown;
  quotePriceUsd?: unknown;
  tokenPriceUsd?: unknown;
}, mint: string): number | null {
  const base = pool.baseId ?? "";
  const quote = pool.quoteId ?? "";
  if (base.endsWith(mint)) return num(pool.basePriceUsd);
  if (quote.endsWith(mint)) return num(pool.quotePriceUsd);
  return num(pool.tokenPriceUsd);
}

export function summarizePools(rows: PoolRow[]): PoolSummary {
  const sorted = [...rows].sort((a, b) => b.liquidityUsd - a.liquidityUsd);
  const top = sorted.slice(0, 5);
  const liquidityUsd = top.reduce((sum, row) => sum + (Number.isFinite(row.liquidityUsd) ? row.liquidityUsd : 0), 0);
  const volume24hUsd = top.reduce((sum, row) => sum + (Number.isFinite(row.volume24hUsd) ? row.volume24hUsd : 0), 0);
  const priced = sorted.find((row) => row.priceUsd != null && row.priceUsd > 0 && row.liquidityUsd > 0) ?? sorted.find((row) => row.priceUsd != null && row.priceUsd > 0);
  return {
    liquidityUsd,
    volume24hUsd,
    poolCount: rows.length,
    priceUsd: priced?.priceUsd ?? null,
    dex: priced?.dex ?? null,
    poolName: priced?.name ?? null,
  };
}
