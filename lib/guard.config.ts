/** Limiares padrão do guard. O limiar X de desvio é o que a UI mexe (0,1–5%). */
export const guardDefaults = {
  thresholdPct: 1,
  thinPoolBlockUsd: 20_000,
  thinPoolOrderFraction: 0.02,
  thinPoolWarnUsd: 100_000,
  thinVolumeWarnUsd: 10_000,
  offHoursExtraBlock: 0.01,
  refDisagree: 0.015,
  multiplierWindowMs: 15 * 60 * 1000,
  refFreshMs: 10 * 60 * 1000,
  quoteTtlMs: 90_000,
} as const;
