import "server-only";
import { cached } from "./cache";
import { cgConfig, dataMode } from "./env";
import { fetchJson } from "./http";
import { num, priceOfMint, summarizePools, type PoolRow } from "./pools";
import { recordedBundle } from "./recorded";
import type { PoolStats } from "./types";

type RawPool = {
  name?: string;
  base_token_price_usd?: unknown;
  quote_token_price_usd?: unknown;
  token_price_usd?: unknown;
  reserve_in_usd?: unknown;
  volume_usd?: { h24?: unknown };
  base_id?: string | null;
  quote_id?: string | null;
  dex?: string | null;
  attributes?: RawPool;
  relationships?: {
    base_token?: { data?: { id?: string } };
    quote_token?: { data?: { id?: string } };
    dex?: { data?: { id?: string } };
  };
};

function rowsFromRaw(mint: string, pools: RawPool[]): PoolRow[] {
  return pools.map((pool) => {
    const attributes = pool.attributes ?? pool;
    const baseId = pool.relationships?.base_token?.data?.id ?? pool.base_id ?? null;
    const quoteId = pool.relationships?.quote_token?.data?.id ?? pool.quote_id ?? null;
    const price = priceOfMint(
      {
        baseId,
        quoteId,
        basePriceUsd: attributes.base_token_price_usd,
        quotePriceUsd: attributes.quote_token_price_usd,
        tokenPriceUsd: attributes.token_price_usd,
      },
      mint,
    );
    return {
      name: attributes.name ?? null,
      liquidityUsd: num(attributes.reserve_in_usd) ?? 0,
      volume24hUsd: num(attributes.volume_usd?.h24) ?? 0,
      priceUsd: price,
      dex: pool.relationships?.dex?.data?.id ?? pool.dex ?? null,
    };
  });
}

async function geckoTerminalPools(mint: string): Promise<RawPool[]> {
  const payload = await fetchJson<{ data?: RawPool[] }>(
    `https://api.geckoterminal.com/api/v2/networks/solana/tokens/${encodeURIComponent(mint)}/pools?page=1&sort=h24_volume_usd_desc`,
    { headers: { accept: "application/json;version=20230302" } },
  );
  return payload.data ?? [];
}

async function coinGeckoOnchainPools(mint: string): Promise<RawPool[]> {
  const cfg = cgConfig();
  const headers: Record<string, string> = { accept: "application/json" };
  if (cfg.apiKey) headers[cfg.keyHeader] = cfg.apiKey;
  const payload = await fetchJson<{ data?: RawPool[] }>(
    `${cfg.baseUrl}/onchain/networks/solana/tokens/${encodeURIComponent(mint)}/pools?page=1`,
    { headers },
  );
  return payload.data ?? [];
}

export async function getPoolStats(mint: string): Promise<PoolStats> {
  const recordedPools = (recordedBundle().pools as Record<string, RawPool[]>)[mint];
  if (dataMode() === "replay") {
    if (!recordedPools) {
      return emptyPools("none", false);
    }
    const summary = summarizePools(rowsFromRaw(mint, recordedPools));
    return { ...summary, source: "recorded", known: true };
  }

  try {
    const loaded = await cached(`pools:${mint}`, 30_000, async () => {
      if (cgConfig().apiKey) {
        try {
          const pools = await coinGeckoOnchainPools(mint);
          return { pools, source: "coingecko" as const };
        } catch {
          /* Demo/keyless onchain often 401; GeckoTerminal is the public schema. */
        }
      }
      const pools = await geckoTerminalPools(mint);
      return { pools, source: "geckoterminal" as const };
    });
    const summary = summarizePools(rowsFromRaw(mint, loaded.pools));
    return { ...summary, source: loaded.source, known: true };
  } catch (error) {
    if (dataMode() === "live" || !recordedPools) {
      if (dataMode() === "live") throw error;
      return emptyPools("none", false);
    }
    const summary = summarizePools(rowsFromRaw(mint, recordedPools));
    return { ...summary, source: "recorded", known: true };
  }
}

function emptyPools(source: PoolStats["source"], known: boolean): PoolStats {
  return {
    liquidityUsd: null,
    volume24hUsd: null,
    poolCount: 0,
    priceUsd: null,
    dex: null,
    poolName: null,
    source,
    known,
  };
}
