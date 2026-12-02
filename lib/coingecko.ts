import "server-only";
import { cached } from "./cache";
import { cgConfig, dataMode } from "./env";
import { fetchJson, HttpError } from "./http";
import { recordedBundle, recordedCatalog } from "./recorded";
import type { CatalogItem } from "./types";

export type RwaToken = {
  id: string;
  symbol: string;
  name: string;
  platforms?: Record<string, string | null> | null;
  issuer_details?: { id?: string; name?: string } | null;
};

export type RwaPayload = {
  id: string;
  symbol: string;
  name: string;
  asset_type?: string;
  image?: { small?: string; large?: string; thumb?: string } | null;
  tokens?: RwaToken[];
  tokenized_market_data?: { current_price?: number; last_updated?: string } | null;
  last_updated?: string;
};

async function cgGet<T>(path: string): Promise<T> {
  const cfg = cgConfig();
  const headers: Record<string, string> = { accept: "application/json" };
  if (cfg.apiKey) headers[cfg.keyHeader] = cfg.apiKey;
  return fetchJson<T>(`${cfg.baseUrl}${path}`, { headers });
}

export async function getCatalog(): Promise<{ items: CatalogItem[]; recorded: boolean }> {
  if (dataMode() === "replay") return { items: recordedCatalog(), recorded: true };
  try {
    const items = await cached("cg:rwas:list", 60 * 60 * 1000, () => cgGet<CatalogItem[]>("/rwas/list"));
    return { items, recorded: false };
  } catch (error) {
    if (dataMode() === "live") throw error;
    return { items: recordedCatalog(), recorded: true };
  }
}

export function resolveCatalogId(items: CatalogItem[], idOrSymbol: string): CatalogItem | null {
  const q = idOrSymbol.trim().toLowerCase();
  return (
    items.find((item) => item.id.toLowerCase() === q) ??
    items.find((item) => item.symbol.toLowerCase() === q) ??
    null
  );
}

export function searchCatalog(items: CatalogItem[], query: string, limit = 12): CatalogItem[] {
  const q = query.trim().toLowerCase();
  if (!q) return [];
  const scored = items
    .map((item) => {
      const symbol = item.symbol.toLowerCase();
      const name = item.name.toLowerCase();
      const id = item.id.toLowerCase();
      let score = 0;
      if (symbol === q || id === q) score = 100;
      else if (symbol.startsWith(q)) score = 80;
      else if (name.startsWith(q)) score = 60;
      else if (symbol.includes(q) || name.includes(q) || id.includes(q)) score = 40;
      return { item, score };
    })
    .filter((row) => row.score > 0)
    .sort((a, b) => b.score - a.score || a.item.symbol.localeCompare(b.item.symbol));
  return scored.slice(0, limit).map((row) => row.item);
}

export type RwaMarket = {
  id: string;
  symbol: string;
  name: string;
  asset_type?: string;
  image?: string;
  tokenized_market_data?: {
    current_price?: number;
    total_volume?: number;
    price_change_percentage_24h?: number;
  } | null;
};

export async function getRwaMarkets(page: number): Promise<{ rows: RwaMarket[]; recorded: boolean }> {
  if (dataMode() === "replay") return { rows: [], recorded: true };
  try {
    const rows = await cached(`cg:markets:${page}`, 5 * 60 * 1000, () =>
      cgGet<RwaMarket[]>(`/rwas/markets?per_page=250&page=${page}`),
    );
    return { rows, recorded: false };
  } catch (error) {
    if (dataMode() === "live") throw error;
    return { rows: [], recorded: true };
  }
}

export async function getRwa(id: string): Promise<{ rwa: RwaPayload; recorded: boolean }> {
  const recorded = recordedBundle().rwas as unknown as Record<string, RwaPayload>;
  if (dataMode() === "replay") {
    const rwa = recorded[id];
    if (!rwa) throw new HttpError(404, "fixtures", "sem amostra gravada");
    return { rwa, recorded: true };
  }
  try {
    const rwa = await cached(`cg:rwa:${id}`, 5 * 60 * 1000, () =>
      cgGet<RwaPayload>(`/rwas/${encodeURIComponent(id)}?tokens=true&tokenized_market_data=true&perps_market_data=true`),
    );
    return { rwa, recorded: false };
  } catch (error) {
    if (dataMode() === "live") throw error;
    const rwa = recorded[id];
    if (!rwa) throw error;
    return { rwa, recorded: true };
  }
}

export async function getCoinDecimals(coinId: string): Promise<{ decimals: number | null; recorded: boolean }> {
  const map = recordedBundle().decimals as Record<string, number>;
  if (dataMode() === "replay") return { decimals: map[coinId] ?? null, recorded: true };
  try {
    const payload = await cached(`cg:coin:${coinId}`, 5 * 60 * 1000, () =>
      cgGet<{ detail_platforms?: { solana?: { decimal_place?: number } } }>(
        `/coins/${encodeURIComponent(coinId)}?localization=false&tickers=false&market_data=false&community_data=false&developer_data=false`,
      ),
    );
    const decimals = payload.detail_platforms?.solana?.decimal_place;
    return { decimals: typeof decimals === "number" ? decimals : null, recorded: false };
  } catch (error) {
    if (dataMode() === "live") throw error;
    return { decimals: map[coinId] ?? null, recorded: map[coinId] != null };
  }
}

export type SpotPrices = {
  tether: { usd: number; brl: number; mxn: number };
  usdc: number;
  sol: number;
  eth: number;
  btc: number;
  recorded: boolean;
};

export async function getSpotPrices(): Promise<SpotPrices> {
  const fx = recordedBundle().fx;
  const fallback = (): SpotPrices => ({
    tether: { usd: fx.usd, brl: fx.brl, mxn: fx.mxn },
    usdc: fx.usdc,
    sol: fx.sol,
    eth: fx.eth,
    btc: fx.btc,
    recorded: true,
  });
  if (dataMode() === "replay") return fallback();
  try {
    const payload = await cached("cg:spot", 60 * 1000, () =>
      cgGet<Record<string, { usd?: number; brl?: number; mxn?: number }>>(
        "/simple/price?ids=tether,usd-coin,solana,ethereum,bitcoin&vs_currencies=usd,brl,mxn",
      ),
    );
    return {
      tether: {
        usd: payload.tether?.usd ?? fx.usd,
        brl: payload.tether?.brl ?? fx.brl,
        mxn: payload.tether?.mxn ?? fx.mxn,
      },
      usdc: payload["usd-coin"]?.usd ?? fx.usdc,
      sol: payload.solana?.usd ?? fx.sol,
      eth: payload.ethereum?.usd ?? fx.eth,
      btc: payload.bitcoin?.usd ?? fx.btc,
      recorded: false,
    };
  } catch (error) {
    if (dataMode() === "live") throw error;
    return fallback();
  }
}
