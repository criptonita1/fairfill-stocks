import type { MarketPhase } from "./types";

/** Feriados NYSE de dia inteiro em 2026 (America/New_York). */
export const NYSE_HOLIDAYS_2026 = [
  "2026-01-01",
  "2026-01-19",
  "2026-02-16",
  "2026-04-03",
  "2026-05-25",
  "2026-06-19",
  "2026-07-03",
  "2026-09-07",
  "2026-11-26",
  "2026-12-25",
] as const;

/** Fechamento antecipado 13:00 ET. */
export const NYSE_EARLY_CLOSE_2026: Record<string, string> = {
  "2026-11-27": "13:00",
  "2026-12-24": "13:00",
};

export type NyParts = {
  ymd: string;
  weekday: string;
  minutes: number;
};

export function nyParts(now: Date): NyParts {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: "America/New_York",
    weekday: "short",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(now);
  const get = (type: string) => parts.find((p) => p.type === type)?.value ?? "";
  let hour = Number(get("hour"));
  if (hour === 24) hour = 0;
  const minute = Number(get("minute"));
  const ymd = `${get("year")}-${get("month")}-${get("day")}`;
  return { ymd, weekday: get("weekday"), minutes: hour * 60 + minute };
}

function parseCut(hhmm: string): number {
  const [h, m] = hhmm.split(":").map(Number);
  return h! * 60 + m!;
}

/** Fase só pelo relógio e pelo calendário NYSE. */
export function calendarPhase(now: Date): MarketPhase {
  const { ymd, weekday, minutes } = nyParts(now);
  if (weekday === "Sat" || weekday === "Sun") return "CLOSED";
  if ((NYSE_HOLIDAYS_2026 as readonly string[]).includes(ymd)) return "CLOSED";

  const early = NYSE_EARLY_CLOSE_2026[ymd];
  const regularEnd = early ? parseCut(early) : 16 * 60;
  if (early && minutes >= regularEnd) return "CLOSED";
  if (minutes >= 9 * 60 + 30 && minutes < regularEnd) return "REGULAR";
  if ((minutes >= 4 * 60 && minutes < 9 * 60 + 30) || (minutes >= 16 * 60 && minutes < 20 * 60)) {
    return "EXTENDED";
  }
  return "CLOSED";
}

const RANK: Record<MarketPhase, number> = { REGULAR: 0, EXTENDED: 1, CLOSED: 2 };

export function stricterPhase(phases: Array<MarketPhase | null | undefined>): MarketPhase {
  let best: MarketPhase = "REGULAR";
  for (const phase of phases) {
    if (!phase) continue;
    if (RANK[phase] > RANK[best]) best = phase;
  }
  return best;
}

export function phaseFromXstocks(period: string | null | undefined): MarketPhase | null {
  if (period === "market") return "REGULAR";
  if (period === "extended") return "EXTENDED";
  if (period === "overnight" || period === "closed") return "CLOSED";
  return null;
}

export type YahooWindows = {
  pre: { start: number; end: number };
  regular: { start: number; end: number };
  post: { start: number; end: number };
};

export function phaseFromYahoo(nowSec: number, period: YahooWindows | null | undefined): MarketPhase | null {
  if (!period?.regular) return null;
  if (nowSec >= period.regular.start && nowSec < period.regular.end) return "REGULAR";
  const inPre = period.pre && nowSec >= period.pre.start && nowSec < period.pre.end;
  const inPost = period.post && nowSec >= period.post.start && nowSec < period.post.end;
  if (inPre || inPost) return "EXTENDED";
  return null;
}

export function phaseLabelPt(phase: MarketPhase): string {
  if (phase === "REGULAR") return "Pregão regular";
  if (phase === "EXTENDED") return "Horário estendido";
  return "Mercado fechado";
}
