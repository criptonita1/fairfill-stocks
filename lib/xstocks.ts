import "server-only";
import { cached } from "./cache";
import { dataMode } from "./env";
import { fetchJson } from "./http";
import { phaseFromXstocks } from "./market-hours";
import { recordedBundle } from "./recorded";
import type { MarketPhase } from "./types";

export type XstockMultiplier = {
  current: number | null;
  next: number | null;
  effectiveAtSec: number | null;
  reason: string | null;
};

export type XstockTrading = {
  phase: MarketPhase | null;
  openNow: boolean | null;
  halted: boolean;
  period: string | null;
};

export function xstockSymbol(symbol: string): string {
  const trimmed = symbol.trim();
  if (trimmed.toLowerCase().endsWith("x")) return `${trimmed.slice(0, -1).toUpperCase()}x`;
  return `${trimmed.toUpperCase()}x`;
}

export async function getXstockMultiplier(symbol: string): Promise<{ data: XstockMultiplier; recorded: boolean }> {
  const key = xstockSymbol(symbol);
  const recorded = (recordedBundle().multipliers as Record<string, { currentMultiplier?: number; newMultiplier?: number; activationDateTime?: number; reason?: string | null }>)[key];
  const fromRecorded = (): XstockMultiplier => normalizeMultiplier(recorded);
  if (dataMode() === "replay") return { data: fromRecorded(), recorded: true };
  try {
    const payload = await cached(`xs:mult:${key}`, 60_000, () =>
      fetchJson<{ currentMultiplier?: number; newMultiplier?: number; activationDateTime?: number; reason?: string | null }>(
        `https://api.xstocks.fi/api/v2/public/assets/${encodeURIComponent(key)}/multiplier?network=Solana`,
      ),
    );
    return { data: normalizeMultiplier(payload), recorded: false };
  } catch (error) {
    if (dataMode() === "live" || !recorded) {
      if (dataMode() === "live") throw error;
      return { data: { current: null, next: null, effectiveAtSec: null, reason: null }, recorded: false };
    }
    return { data: fromRecorded(), recorded: true };
  }
}

function normalizeMultiplier(raw: { currentMultiplier?: number; newMultiplier?: number; activationDateTime?: number; reason?: string | null } | undefined): XstockMultiplier {
  if (!raw) return { current: null, next: null, effectiveAtSec: null, reason: null };
  const next = raw.newMultiplier && raw.newMultiplier > 0 ? raw.newMultiplier : null;
  const at = raw.activationDateTime && raw.activationDateTime > 0 ? raw.activationDateTime : null;
  return {
    current: raw.currentMultiplier && raw.currentMultiplier > 0 ? raw.currentMultiplier : null,
    next,
    effectiveAtSec: at,
    reason: raw.reason ?? null,
  };
}

export async function getXstockTrading(symbol: string): Promise<{ data: XstockTrading; recorded: boolean }> {
  const key = xstockSymbol(symbol);
  const recorded = (recordedBundle().xstocks as Record<string, { currentPeriod?: string; openNow?: boolean; isTradingHalted?: boolean }>)[key];
  const fromRecorded = (): XstockTrading => ({
    phase: phaseFromXstocks(recorded?.currentPeriod),
    openNow: recorded?.openNow ?? null,
    halted: Boolean(recorded?.isTradingHalted),
    period: recorded?.currentPeriod ?? null,
  });
  if (dataMode() === "replay") return { data: fromRecorded(), recorded: Boolean(recorded) };
  try {
    const payload = await cached(`xs:asset:${key}`, 60_000, () =>
      fetchJson<{ isTradingHalted?: boolean; trading?: { currentPeriod?: string; openNow?: boolean; isTradingHalted?: boolean } }>(
        `https://api.xstocks.fi/api/v2/public/assets/${encodeURIComponent(key)}?network=Solana`,
      ),
    );
    const period = payload.trading?.currentPeriod ?? null;
    return {
      data: {
        phase: phaseFromXstocks(period),
        openNow: payload.trading?.openNow ?? null,
        halted: Boolean(payload.isTradingHalted || payload.trading?.isTradingHalted),
        period,
      },
      recorded: false,
    };
  } catch (error) {
    if (dataMode() === "live" || !recorded) {
      if (dataMode() === "live") throw error;
      return { data: { phase: null, openNow: null, halted: false, period: null }, recorded: false };
    }
    return { data: fromRecorded(), recorded: true };
  }
}
