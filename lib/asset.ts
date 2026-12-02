import "server-only";
import { getCatalog, getCoinDecimals, getRwa, resolveCatalogId, type RwaToken } from "./coingecko";
import { AppError } from "./errors";
import { effectiveMultiplier, fairTokenUsd, multiplierPending, tokenPremium } from "./fair";
import { getPoolStats } from "./gecko";
import { readMint } from "./mint";
import { calendarPhase, phaseLabelPt, stricterPhase } from "./market-hours";
import { recordedAt as fixtureRecordedAt } from "./recorded";
import { resolveReference } from "./ref";
import { getXstockMultiplier, getXstockTrading } from "./xstocks";
import type { AssetView, VersionView } from "./types";

function safeImage(url?: string | null): string | null {
  if (!url) return null;
  try {
    const parsed = new URL(url);
    if (
      parsed.protocol === "https:" &&
      (parsed.hostname === "coin-images.coingecko.com" || parsed.hostname === "assets.coingecko.com")
    ) {
      return parsed.toString();
    }
  } catch {
    return null;
  }
  return null;
}

function isXstock(token: RwaToken): boolean {
  const id = token.issuer_details?.id ?? "";
  return id.includes("xstocks");
}

async function buildVersion(token: RwaToken, mint: string, refUsd: number | null, now: number): Promise<{ version: VersionView; recorded: boolean; xstockPhase: AssetView["phase"]["xstocks"] }> {
  const [decimalsRes, pools, mintRes, multRes, tradeRes] = await Promise.all([
    getCoinDecimals(token.id),
    getPoolStats(mint),
    readMint(mint),
    isXstock(token) ? getXstockMultiplier(token.symbol) : Promise.resolve(null),
    isXstock(token) ? getXstockTrading(token.symbol) : Promise.resolve(null),
  ]);

  const current = mintRes.state.multiplier ?? multRes?.data.current ?? 1;
  const next = mintRes.state.newMultiplier ?? multRes?.data.next ?? null;
  const at = mintRes.state.effectiveAtSec ?? multRes?.data.effectiveAtSec ?? null;
  const multiplier = effectiveMultiplier(now, current, next, at);
  const pending = multiplierPending(now, current, next, at);
  const paused = mintRes.state.paused;
  const tradingHalted = tradeRes?.data.halted ?? false;
  const frozenDefault = mintRes.state.frozenDefault;
  const decimals = mintRes.state.decimals ?? decimalsRes.decimals ?? 0;
  const premium = pools.priceUsd != null && refUsd != null ? tokenPremium(pools.priceUsd, refUsd, multiplier) : null;

  const version: VersionView = {
    coinId: token.id,
    symbol: token.symbol,
    name: token.name,
    mint,
    issuerId: token.issuer_details?.id ?? null,
    issuerName: token.issuer_details?.name ?? "Emissor",
    decimals,
    multiplier,
    newMultiplier: next,
    multiplierEffectiveAt: at,
    multiplierPending: pending,
    paused,
    tradingHalted,
    frozenDefault,
    restricted: paused || tradingHalted || frozenDefault,
    pool: pools,
    premium,
    fairTokenUsd: refUsd != null ? fairTokenUsd(refUsd, multiplier) : null,
  };

  const usedRecordedDecimals = decimalsRes.recorded && mintRes.state.decimals == null;
  const recorded = usedRecordedDecimals || pools.source === "recorded" || mintRes.recorded || Boolean(multRes?.recorded);
  return {
    version,
    recorded,
    xstockPhase: tradeRes?.data.phase ?? null,
  };
}

export async function getAsset(idOrSymbol: string): Promise<AssetView> {
  const catalog = await getCatalog();
  const match = resolveCatalogId(catalog.items, idOrSymbol);
  if (!match) throw new AppError(404, "NOT_FOUND", "Ativo não encontrado no catálogo de RWA da CoinGecko.");

  let rwaResult;
  try {
    rwaResult = await getRwa(match.id);
  } catch {
    throw new AppError(404, "NOT_FOUND", "Não foi possível carregar as versões deste ativo.");
  }

  const rwa = rwaResult.rwa;
  const now = Date.now();
  const calendar = calendarPhase(new Date(now));
  const consensus = rwa.tokenized_market_data?.current_price ?? null;
  const consensusUpdated = rwa.last_updated ? Date.parse(rwa.last_updated) : null;
  const { ref, yahooPhase } = await resolveReference({
    ticker: rwa.symbol,
    phase: calendar,
    consensus: typeof consensus === "number" ? consensus : null,
    consensusUpdatedMs: Number.isFinite(consensusUpdated) ? consensusUpdated : null,
    now,
  });

  const solanaTokens = (rwa.tokens ?? [])
    .map((token) => ({ token, mint: token.platforms?.solana ?? null }))
    .filter((row): row is { token: RwaToken; mint: string } => Boolean(row.mint));

  const built = await Promise.all(solanaTokens.map((row) => buildVersion(row.token, row.mint, ref.value, now)));
  const xstockPhase = built.map((row) => row.xstockPhase).find((phase) => phase) ?? null;
  const phase = stricterPhase([calendar, xstockPhase, yahooPhase]);
  const versions = built
    .map((row) => row.version)
    .sort((a, b) => (b.pool.liquidityUsd ?? 0) - (a.pool.liquidityUsd ?? 0));

  const recorded = catalog.recorded || rwaResult.recorded || ref.recorded || built.some((row) => row.recorded);
  return {
    rwaId: rwa.id,
    symbol: rwa.symbol.toUpperCase(),
    name: rwa.name,
    assetType: rwa.asset_type ?? "stock",
    image: safeImage(rwa.image?.large ?? rwa.image?.small ?? rwa.image?.thumb),
    phase: {
      phase,
      calendar,
      xstocks: xstockPhase,
      yahoo: yahooPhase,
      label: phaseLabelPt(phase),
    },
    ref,
    consensusPrice: typeof consensus === "number" ? consensus : null,
    versions,
    recorded,
    recordedAt: recorded ? fixtureRecordedAt() : null,
    poolAttribution: versions.some((version) => version.pool.source === "geckoterminal" || version.pool.source === "recorded"),
  };
}
