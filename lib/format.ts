import type { Currency, MarketPhase } from "./types";

export function formatUsd(value: number, digits = 2): string {
  return value.toLocaleString("pt-BR", {
    style: "currency",
    currency: "USD",
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  });
}

export function formatLocal(value: number, currency: Currency, digits = 2): string {
  return value.toLocaleString("pt-BR", {
    style: "currency",
    currency,
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  });
}

export function formatCompactUsd(value: number): string {
  if (value >= 1_000_000) {
    return `US$ ${(value / 1_000_000).toLocaleString("pt-BR", { maximumFractionDigits: 2 })} mi`;
  }
  if (value >= 10_000) {
    return `US$ ${(value / 1_000).toLocaleString("pt-BR", { maximumFractionDigits: 1 })} mil`;
  }
  return formatUsd(value, value < 100 ? 2 : 0);
}

export function formatPct(fraction: number, digits = 2): string {
  const pct = fraction * 100;
  const sign = pct > 0 ? "+" : "";
  return `${sign}${pct.toLocaleString("pt-BR", {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  })}%`;
}

export function formatShares(value: number): string {
  return value.toLocaleString("pt-BR", { maximumFractionDigits: 4, minimumFractionDigits: 2 });
}

export function formatClock(tsMs: number | null, timeZone = "America/Sao_Paulo"): string {
  if (tsMs == null) return "sem horário";
  return new Intl.DateTimeFormat("pt-BR", {
    timeZone,
    hour: "2-digit",
    minute: "2-digit",
    day: "2-digit",
    month: "2-digit",
  }).format(new Date(tsMs));
}

export function formatAge(tsMs: number | null, now = Date.now()): string {
  if (tsMs == null) return "horário desconhecido";
  const sec = Math.max(0, Math.round((now - tsMs) / 1000));
  if (sec < 60) return `há ${sec}\u00a0s`;
  const min = Math.round(sec / 60);
  if (min < 90) return `há ${min}\u00a0min`;
  const h = Math.round(min / 60);
  return `há ${h}\u00a0h`;
}

export function phaseLabel(phase: MarketPhase): string {
  if (phase === "REGULAR") return "Pregão";
  if (phase === "EXTENDED") return "Horário estendido";
  return "Mercado fechado";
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
