export type PriceAlert = {
  rwaId: string;
  symbol: string;
  belowPct: number;
};

const KEY = "ff:alerts";

export function readAlerts(): PriceAlert[] {
  if (typeof window === "undefined") return [];
  try {
    const parsed = JSON.parse(localStorage.getItem(KEY) || "[]") as PriceAlert[];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function writeAlerts(alerts: PriceAlert[]) {
  localStorage.setItem(KEY, JSON.stringify(alerts.slice(0, 30)));
}

export function alertHit(premium: number | null, rule: PriceAlert | undefined): boolean {
  if (!rule || premium == null) return false;
  return premium * 100 <= rule.belowPct;
}
