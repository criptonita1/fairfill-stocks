/** Preço justo (§6.3). Funções puras. */

export function sharesFromRaw(outRaw: string | number, decimals: number, multiplier: number): number {
  const raw = typeof outRaw === "string" ? Number(outRaw) : outRaw;
  if (!Number.isFinite(raw) || raw < 0 || decimals < 0 || multiplier <= 0) return 0;
  return (raw / 10 ** decimals) * multiplier;
}

export function sharesFromHuman(human: number, multiplier: number): number {
  if (!Number.isFinite(human) || human < 0 || multiplier <= 0) return 0;
  return human * multiplier;
}

export function effectiveUsd(costUsd: number, shares: number): number | null {
  if (!Number.isFinite(costUsd) || costUsd < 0 || !Number.isFinite(shares) || shares <= 0) return null;
  return costUsd / shares;
}

/** dev = eff / ref − 1 */
export function deviation(effUsd: number, refUsd: number): number | null {
  if (!Number.isFinite(effUsd) || !Number.isFinite(refUsd) || refUsd <= 0) return null;
  return effUsd / refUsd - 1;
}

/** Prêmio do token no pool: preço do pool / (ref × M) − 1. */
export function tokenPremium(poolPriceUsd: number, refUsd: number, multiplier: number): number | null {
  if (!Number.isFinite(poolPriceUsd) || poolPriceUsd <= 0) return null;
  if (!Number.isFinite(refUsd) || refUsd <= 0 || multiplier <= 0) return null;
  return poolPriceUsd / (refUsd * multiplier) - 1;
}

export function fairTokenUsd(refUsd: number, multiplier: number): number | null {
  if (!Number.isFinite(refUsd) || refUsd <= 0 || multiplier <= 0) return null;
  return refUsd * multiplier;
}

/**
 * M efetivo do Token-2022 scaledUiAmount.
 * `effectiveAtSec` é unix em segundos. `next <= 0` significa “sem multiplicador novo”.
 */
export function effectiveMultiplier(
  nowMs: number,
  current: number,
  next: number | null,
  effectiveAtSec: number | null,
): number {
  if (!Number.isFinite(current) || current <= 0) return 1;
  if (next == null || !Number.isFinite(next) || next <= 0) return current;
  if (effectiveAtSec == null || !Number.isFinite(effectiveAtSec) || effectiveAtSec <= 0) return current;
  return nowMs >= effectiveAtSec * 1000 ? next : current;
}

export function multiplierPending(
  nowMs: number,
  current: number,
  next: number | null,
  effectiveAtSec: number | null,
  windowMs = 15 * 60 * 1000,
): boolean {
  if (next == null || next <= 0 || effectiveAtSec == null || effectiveAtSec <= 0) return false;
  if (!Number.isFinite(current) || current <= 0) return false;
  if (Math.abs(next - current) / current < 1e-6) return false;
  return Math.abs(nowMs - effectiveAtSec * 1000) <= windowMs;
}

export function toRawAmount(human: number, decimals: number): string {
  if (!Number.isFinite(human) || human < 0 || decimals < 0 || decimals > 12) return "0";
  const factor = 10 ** decimals;
  return Math.round(human * factor).toString();
}

export function humanAmount(usd: number, unitUsd: number): number | null {
  if (!Number.isFinite(usd) || usd <= 0 || !Number.isFinite(unitUsd) || unitUsd <= 0) return null;
  return usd / unitUsd;
}

export function formatHumanAmount(human: number, asset: string): string {
  const digits = asset === "btc" ? 8 : asset === "eth" || asset === "sol" ? 6 : 6;
  const fixed = human.toFixed(digits);
  return fixed.replace(/\.?0+$/, "");
}
