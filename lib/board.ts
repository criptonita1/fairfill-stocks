import "server-only";
import { marketPremium, chooseListing, type BoardPick, type BoardRow, type PickCandidate } from "./board-math";
import { cached } from "./cache";
import { getPoolStats } from "./gecko";
import { getRwa, getRwaMarkets } from "./coingecko";
import { calendarPhase } from "./market-hours";
import { hyperliquidBook } from "./ref";
import type { MarketPhase } from "./types";

export type { BoardPick, BoardRow };

export type BoardPayload = {
  phase: MarketPhase;
  recorded: boolean;
  updatedAt: number;
  rows: BoardRow[];
};

function safeImage(url?: string | null): string | null {
  if (!url) return null;
  try {
    const parsed = new URL(url);
    if (parsed.protocol === "https:" && (parsed.hostname === "coin-images.coingecko.com" || parsed.hostname === "assets.coingecko.com")) {
      return parsed.toString();
    }
  } catch {
    return null;
  }
  return null;
}

export async function getBoard(): Promise<BoardPayload> {
  const [book, page1, page2] = await Promise.all([hyperliquidBook(), getRwaMarkets(1), getRwaMarkets(2)]);
  const phase = calendarPhase(new Date());
  const seen = new Set<string>();
  const rows: BoardRow[] = [];
  for (const market of [...page1.rows, ...page2.rows]) {
    const kind = market.asset_type ?? "";
    if (kind !== "stock" && kind !== "etf") continue;
    if (seen.has(market.id)) continue;
    seen.add(market.id);
    const tokenPrice = market.tokenized_market_data?.current_price ?? null;
    const refPrice = book.prices[market.symbol.toUpperCase()] ?? null;
    rows.push({
      id: market.id,
      symbol: market.symbol.toUpperCase(),
      name: market.name,
      assetType: kind,
      image: safeImage(market.image),
      tokenPrice: typeof tokenPrice === "number" ? tokenPrice : null,
      refPrice,
      premium: marketPremium(typeof tokenPrice === "number" ? tokenPrice : null, refPrice),
      volume24h: market.tokenized_market_data?.total_volume ?? null,
      change24h: market.tokenized_market_data?.price_change_percentage_24h ?? null,
      phase,
    });
  }
  rows.sort((a, b) => (b.volume24h ?? 0) - (a.volume24h ?? 0));
  return {
    phase,
    recorded: book.recorded || page1.recorded || page2.recorded,
    updatedAt: Date.now(),
    rows,
  };
}

async function pickOne(id: string): Promise<BoardPick | null> {
  const [{ rwa }, book] = await Promise.all([getRwa(id), hyperliquidBook()]);
  const refPrice = book.prices[rwa.symbol.toUpperCase()] ?? null;
  const solana = (rwa.tokens ?? []).filter((token) => token.platforms?.solana);
  const ranked = [...solana].sort((a, b) => Number(b.symbol.toLowerCase().endsWith("x")) - Number(a.symbol.toLowerCase().endsWith("x")));
  const candidates: PickCandidate[] = [];
  const sources: string[] = [];
  for (const token of ranked.slice(0, 2)) {
    const mint = token.platforms?.solana;
    if (!mint) continue;
    const pools = await getPoolStats(mint);
    sources.push(pools.source);
    candidates.push({
      symbol: token.symbol,
      issuer: token.issuer_details?.name ?? "Issuer",
      mint,
      premium: pools.priceUsd != null && refPrice ? pools.priceUsd / refPrice - 1 : null,
      liquidityUsd: pools.liquidityUsd,
    });
  }
  const sane = candidates.map((row) =>
    row.premium != null && Math.abs(row.premium) > 0.5 ? { ...row, premium: null } : row,
  );
  const best = chooseListing(sane);
  if (!best) return null;
  return {
    id: rwa.id,
    symbol: best.symbol.toUpperCase(),
    issuer: best.issuer,
    mint: best.mint,
    premium: best.premium,
    liquidityUsd: best.liquidityUsd,
    poolSource: sources[0] ?? "none",
  };
}

export async function getBoardPicks(ids: string[]): Promise<BoardPick[]> {
  const unique = [...new Set(ids.map((id) => id.trim().toLowerCase()).filter(Boolean))].slice(0, 6);
  const picks = await Promise.all(
    unique.map((id) => cached(`board:pick:${id}`, 3 * 60 * 1000, () => pickOne(id)).catch(() => null)),
  );
  return picks.filter((pick): pick is BoardPick => pick != null);
}
