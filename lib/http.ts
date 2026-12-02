import "server-only";

const ALLOWED = new Set([
  "api.coingecko.com",
  "pro-api.coingecko.com",
  "api.geckoterminal.com",
  "query1.finance.yahoo.com",
  "api.hyperliquid.xyz",
  "api.xstocks.fi",
  "api.jup.ag",
  "api.rift.trade",
]);

export class HttpError extends Error {
  constructor(
    public status: number,
    public host: string,
    public body: string,
  ) {
    super(`${host} respondeu ${status}`);
  }
}

export function assertPublicHttps(url: string): URL {
  const parsed = new URL(url);
  if (parsed.protocol !== "https:") throw new Error("Somente HTTPS");
  if (!ALLOWED.has(parsed.hostname)) throw new Error(`Host não permitido: ${parsed.hostname}`);
  return parsed;
}

export async function fetchJson<T>(url: string, init?: RequestInit & { timeoutMs?: number }): Promise<T> {
  const parsed = assertPublicHttps(url);
  const timeoutMs = init?.timeoutMs ?? 12_000;
  const { timeoutMs: _drop, ...rest } = init ?? {};
  void _drop;
  const response = await fetch(parsed, {
    ...rest,
    cache: "no-store",
    signal: AbortSignal.timeout(timeoutMs),
  });
  if (!response.ok) {
    const body = (await response.text().catch(() => "")).slice(0, 400);
    throw new HttpError(response.status, parsed.hostname, body);
  }
  return (await response.json()) as T;
}
