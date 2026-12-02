import type { Currency, MarketPhase } from "./types";

const LOCALE = "en-US";

export function formatUsd(value: number, digits = 2): string {
  return value.toLocaleString(LOCALE, {
    style: "currency",
    currency: "USD",
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  });
}

export function formatLocal(value: number, currency: Currency, digits = 2): string {
  return value.toLocaleString(LOCALE, {
    style: "currency",
    currency,
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  });
}

export function formatCompactUsd(value: number): string {
  if (value >= 1_000_000) {
    return `$${(value / 1_000_000).toLocaleString(LOCALE, { maximumFractionDigits: 2 })}M`;
  }
  if (value >= 10_000) {
    return `$${(value / 1_000).toLocaleString(LOCALE, { maximumFractionDigits: 1 })}K`;
  }
  return formatUsd(value, value < 100 ? 2 : 0);
}

export function formatPct(fraction: number, digits = 2): string {
  const pct = fraction * 100;
  const sign = pct > 0 ? "+" : "";
  return `${sign}${pct.toLocaleString(LOCALE, {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  })}%`;
}

export function formatShares(value: number): string {
  return value.toLocaleString(LOCALE, { maximumFractionDigits: 4, minimumFractionDigits: 2 });
}

export function formatClock(tsMs: number | null, timeZone = "America/New_York"): string {
  if (tsMs == null) return "unknown time";
  const clock = new Intl.DateTimeFormat(LOCALE, {
    timeZone,
    hour: "numeric",
    minute: "2-digit",
    month: "short",
    day: "numeric",
  }).format(new Date(tsMs));
  return `${clock} ET`;
}

export function formatAge(tsMs: number | null, now = Date.now()): string {
  if (tsMs == null) return "unknown time";
  const sec = Math.max(0, Math.round((now - tsMs) / 1000));
  if (sec < 60) return `${sec}s ago`;
  const min = Math.round(sec / 60);
  if (min < 90) return `${min} min ago`;
  const h = Math.round(min / 60);
  return `${h}h ago`;
}

export function phaseLabel(phase: MarketPhase): string {
  if (phase === "REGULAR") return "Regular hours";
  if (phase === "EXTENDED") return "Extended hours";
  return "Market closed";
}

export function clampThreshold(value: number): number {
  if (!Number.isFinite(value)) return 1;
  return Math.min(5, Math.max(0.1, Math.round(value * 10) / 10));
}

export function usdToLocal(usd: number, currency: Currency, fx: { brl: number; mxn: number }): number {
  if (currency === "BRL") return usd * fx.brl;
  if (currency === "MXN") return usd * fx.mxn;
  return usd;
}

export function inputToUsd(amount: number, currency: Currency, fx: { brl: number; mxn: number }): number {
  if (currency === "BRL") return fx.brl > 0 ? amount / fx.brl : NaN;
  if (currency === "MXN") return fx.mxn > 0 ? amount / fx.mxn : NaN;
  return amount;
}
