import "server-only";
import { cached } from "./cache";
import { dataMode } from "./env";
import { fetchJson } from "./http";
import { guardDefaults } from "./guard.config";
import { phaseFromYahoo, type YahooWindows } from "./market-hours";
import { recordedBundle } from "./recorded";
import type { MarketPhase, RefView } from "./types";

type YahooChart = {
  chart?: {
    result?: Array<{
      timestamp?: number[];
      indicators?: { quote?: Array<{ close?: Array<number | null> }> };
      meta?: {
        regularMarketPrice?: number;
        regularMarketTime?: number;
        currentTradingPeriod?: YahooWindows;
      };
    }>;
  };
};

export type YahooRead = {
  price: number;
  ts: number;
  windows: YahooWindows | null;
};

export async function readYahoo(ticker: string): Promise<{ data: YahooRead | null; recorded: boolean }> {
  const symbol = ticker.toUpperCase();
  const recorded = (recordedBundle().refs.yahoo as Record<string, { price: number; ts: number; currentTradingPeriod?: YahooWindows }>)[symbol];
  if (dataMode() === "replay") {
    return {
      data: recorded ? { price: recorded.price, ts: recorded.ts, windows: recorded.currentTradingPeriod ?? null } : null,
      recorded: Boolean(recorded),
    };
  }
  try {
    const data = await cached(`yahoo:${symbol}`, 15_000, async () => {
      const payload = await fetchJson<YahooChart>(
        `https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(symbol)}?interval=1m&range=1d&includePrePost=true`,
        {
          headers: {
            accept: "application/json",
            "user-agent": "Mozilla/5.0 (compatible; FairFill/0.1; +https://github.com/criptonita1/fairfill-stocks)",
          },
        },
      );
      const result = payload.chart?.result?.[0];
      if (!result) return null;
      const timestamps = result.timestamp ?? [];
      const closes = result.indicators?.quote?.[0]?.close ?? [];
      let last: { price: number; ts: number } | null = null;
      for (let i = 0; i < timestamps.length; i += 1) {
        const close = closes[i];
        const ts = timestamps[i];
        if (close != null && ts != null && Number.isFinite(close)) last = { price: close, ts };
      }
      if (!last && result.meta?.regularMarketPrice && result.meta.regularMarketTime) {
        last = { price: result.meta.regularMarketPrice, ts: result.meta.regularMarketTime };
      }
      if (!last) return null;
      return { price: last.price, ts: last.ts, windows: result.meta?.currentTradingPeriod ?? null };
    });
    return { data, recorded: false };
  } catch (error) {
    if (dataMode() === "live") throw error;
    return {
      data: recorded ? { price: recorded.price, ts: recorded.ts, windows: recorded.currentTradingPeriod ?? null } : null,
      recorded: Boolean(recorded),
    };
  }
}

export async function hyperliquidBook(): Promise<{ prices: Record<string, number>; recorded: boolean }> {
  const recordedMap = recordedBundle().refs.hyperliquid as Record<string, number>;
  if (dataMode() === "replay") return { prices: recordedMap, recorded: true };
  try {
    const map = await cached("hl:xyz", 20_000, async () => {
      const payload = await fetchJson<[{ universe: { name: string }[] }, { oraclePx?: string }[]]>(
        "https://api.hyperliquid.xyz/info",
        {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ type: "metaAndAssetCtxs", dex: "xyz" }),
        },
      );
      const [meta, ctxs] = payload;
      const out: Record<string, number> = {};
      meta.universe.forEach((asset, index) => {
        const name = asset.name ?? "";
        if (!name.startsWith("xyz:")) return;
        const px = Number(ctxs[index]?.oraclePx);
        if (Number.isFinite(px)) out[name.slice(4)] = px;
      });
      return out;
    });
    return { prices: map, recorded: false };
  } catch (error) {
    if (dataMode() === "live") throw error;
    return { prices: recordedMap, recorded: true };
  }
}

export async function readHyperliquid(ticker: string): Promise<{ price: number | null; recorded: boolean }> {
  const book = await hyperliquidBook();
  const price = book.prices[ticker.toUpperCase()] ?? null;
  return { price, recorded: book.recorded && price != null };
}

export async function resolveReference(input: {
  ticker: string;
  phase: MarketPhase;
  consensus: number | null;
  consensusUpdatedMs: number | null;
  now?: number;
}): Promise<{ ref: RefView; yahooPhase: MarketPhase | null }> {
  const now = input.now ?? Date.now();
  const [yahoo, hl] = await Promise.all([readYahoo(input.ticker), readHyperliquid(input.ticker)]);
  const yahooPhase = yahoo.data?.windows ? phaseFromYahoo(Math.floor(now / 1000), yahoo.data.windows) : null;
  const yahooAge = yahoo.data ? now - yahoo.data.ts * 1000 : Number.POSITIVE_INFINITY;
  const yahooFresh = yahoo.data != null && (input.phase === "REGULAR" || input.phase === "EXTENDED") && yahooAge <= guardDefaults.refFreshMs;

  type Candidate = RefView["alternatives"][number] & { kind: RefView["source"]; proxy: boolean; action: boolean; recorded: boolean };
  const alternatives: Candidate[] = [];
  if (yahoo.data) {
    alternatives.push({
      kind: "yahoo",
      source: "yahoo",
      label: "Yahoo Finance (last print)",
      value: yahoo.data.price,
      timestamp: yahoo.data.ts * 1000,
      proxy: false,
      action: true,
      recorded: yahoo.recorded,
    });
  }
  if (hl.price != null) {
    alternatives.push({
      kind: "hyperliquid",
      source: "hyperliquid",
      label: "Hyperliquid HIP-3 (perp proxy)",
      value: hl.price,
      timestamp: now,
      proxy: true,
      action: false,
      recorded: hl.recorded,
    });
  }
  if (input.consensus != null) {
    alternatives.push({
      kind: "coingecko-consensus",
      source: "coingecko-consensus",
      label: "CoinGecko tokenized consensus",
      value: input.consensus,
      timestamp: input.consensusUpdatedMs,
      proxy: false,
      action: false,
      recorded: false,
    });
  }

  let primary: Candidate | null = null;
  if (yahooFresh) primary = alternatives.find((item) => item.kind === "yahoo") ?? null;
  else if (hl.price != null) primary = alternatives.find((item) => item.kind === "hyperliquid") ?? null;
  else if (yahoo.data) primary = alternatives.find((item) => item.kind === "yahoo") ?? null;
  else if (input.consensus != null) primary = alternatives.find((item) => item.kind === "coingecko-consensus") ?? null;

  const others = alternatives.filter((item) => item !== primary);
  let disagreement: number | null = null;
  if (primary) {
    for (const other of others) {
      const gap = Math.abs(other.value / primary.value - 1);
      if (disagreement == null || gap > disagreement) disagreement = gap;
    }
  }

  const onlyConsensus = primary?.kind === "coingecko-consensus";
  const ref: RefView = {
    value: primary?.value ?? null,
    source: primary?.kind ?? "none",
    sourceLabel: primary?.label ?? "No reference",
    timestamp: primary?.timestamp ?? null,
    isProxy: primary?.proxy ?? false,
    isActionPrice: primary?.action ?? false,
    onlyConsensus,
    disagreement,
    recorded: primary?.recorded ?? false,
    alternatives: alternatives.map(({ source, label, value, timestamp }) => ({ source, label, value, timestamp })),
  };
  return { ref, yahooPhase };
}
