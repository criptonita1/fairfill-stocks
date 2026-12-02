import "server-only";
import { cgConfig, dataMode } from "./env";
import { fetchJson } from "./http";
import { readYahoo } from "./ref";
import { getPoolStats } from "./gecko";

export type Candle = { t: number; c: number };

type PoolHit = { address: string | null; source: "coingecko" | "geckoterminal" | "none" };

async function topPool(mint: string): Promise<PoolHit> {
  const cfg = cgConfig();
  if (cfg.apiKey && dataMode() !== "replay") {
    try {
      const headers: Record<string, string> = { accept: "application/json", [cfg.keyHeader]: cfg.apiKey };
      const payload = await fetchJson<{ data?: { attributes?: { address?: string } }[] }>(
        `${cfg.baseUrl}/onchain/networks/solana/tokens/${encodeURIComponent(mint)}/pools?page=1`,
        { headers },
      );
      const address = payload.data?.[0]?.attributes?.address ?? null;
      if (address) return { address, source: "coingecko" };
    } catch {
      /* fall through */
    }
  }
  try {
    const payload = await fetchJson<{ data?: { attributes?: { address?: string } }[] }>(
      `https://api.geckoterminal.com/api/v2/networks/solana/tokens/${encodeURIComponent(mint)}/pools?page=1`,
      { headers: { accept: "application/json;version=20230302" } },
    );
    return { address: payload.data?.[0]?.attributes?.address ?? null, source: "geckoterminal" };
  } catch {
    return { address: null, source: "none" };
  }
}

async function ohlcv(address: string, source: PoolHit["source"]): Promise<Candle[]> {
  const parse = (list: number[][]) =>
    list
      .map((row) => ({ t: row[0]! * 1000, c: row[4]! }))
      .filter((row) => Number.isFinite(row.t) && Number.isFinite(row.c))
      .sort((a, b) => a.t - b.t);
  if (source === "coingecko" && cgConfig().apiKey) {
    try {
      const cfg = cgConfig();
      const payload = await fetchJson<{ data?: { attributes?: { ohlcv_list?: number[][] } } }>(
        `${cfg.baseUrl}/onchain/networks/solana/pools/${address}/ohlcv/hour?aggregate=1&limit=24&currency=usd`,
        { headers: { accept: "application/json", [cfg.keyHeader]: cfg.apiKey } },
      );
      const list = payload.data?.attributes?.ohlcv_list ?? [];
      if (list.length) return parse(list);
    } catch {
      /* public chart below */
    }
  }
  const payload = await fetchJson<{ data?: { attributes?: { ohlcv_list?: number[][] } } }>(
    `https://api.geckoterminal.com/api/v2/networks/solana/pools/${address}/ohlcv/hour?aggregate=1&limit=24&currency=usd`,
    { headers: { accept: "application/json;version=20230302" } },
  );
  return parse(payload.data?.attributes?.ohlcv_list ?? []);
}

export async function tokenHistory(mint: string, ticker: string) {
  const pool = await topPool(mint);
  const [candles, yahoo, spot] = await Promise.all([
    pool.address ? ohlcv(pool.address, pool.source).catch(() => [] as Candle[]) : Promise.resolve([] as Candle[]),
    readYahoo(ticker).catch(() => ({ data: null, recorded: false })),
    getPoolStats(mint).catch(() => null),
  ]);
  return {
    candles,
    refPrice: yahoo.data?.price ?? null,
    refLabel: yahoo.data ? "Yahoo last print" : "No stock print in this window",
    poolPrice: spot?.priceUsd ?? null,
    source: candles.length && pool.source === "coingecko" ? "coingecko" : candles.length ? "geckoterminal" : "none",
  };
}
