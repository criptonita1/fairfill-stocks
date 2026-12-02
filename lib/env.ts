import "server-only";

export type DataMode = "live" | "replay" | "auto";

const CG_HOSTS = new Set(["api.coingecko.com", "pro-api.coingecko.com"]);
const CG_HEADERS = new Set(["x-cg-demo-api-key", "x-cg-pro-api-key"]);

export function dataMode(): DataMode {
  const mode = process.env.FAIRFILL_DATA_MODE;
  if (mode === "live" || mode === "replay") return mode;
  return "auto";
}

export function cgConfig() {
  const baseUrl = (process.env.COINGECKO_BASE_URL || "https://api.coingecko.com/api/v3").replace(/\/$/, "");
  const keyHeader = process.env.COINGECKO_KEY_HEADER || "x-cg-demo-api-key";
  let host = "";
  try {
    const url = new URL(baseUrl);
    host = url.hostname;
    if (url.protocol !== "https:" || !CG_HOSTS.has(host)) {
      throw new Error("host");
    }
  } catch {
    throw new Error("COINGECKO_BASE_URL precisa ser o host Demo ou Pro da CoinGecko");
  }
  if (!CG_HEADERS.has(keyHeader)) {
    throw new Error("COINGECKO_KEY_HEADER precisa ser x-cg-demo-api-key ou x-cg-pro-api-key");
  }
  return {
    baseUrl,
    keyHeader,
    apiKey: process.env.COINGECKO_API_KEY?.trim() ?? "",
  };
}

export function maxOrderUsd(): number {
  const n = Number(process.env.MAX_ORDER_USD ?? 500);
  return Number.isFinite(n) && n > 0 ? n : 500;
}

export function snapshotSecret(): string {
  const secret = process.env.SNAPSHOT_SECRET?.trim();
  if (secret && secret !== "replace-with-a-long-random-string") return secret;
  if (process.env.NODE_ENV === "production") {
    throw new Error("Defina SNAPSHOT_SECRET no ambiente de produção");
  }
  return "dev-snapshot-secret-not-for-production";
}

export function solanaRpcUrl(): string {
  const raw = process.env.SOLANA_RPC_URL?.trim() || "https://api.mainnet-beta.solana.com";
  const url = new URL(raw);
  if (url.protocol !== "https:") throw new Error("SOLANA_RPC_URL precisa ser HTTPS");
  if (isPrivateHost(url.hostname)) throw new Error("SOLANA_RPC_URL não pode apontar para rede local");
  return url.toString();
}

function isPrivateHost(hostname: string): boolean {
  const host = hostname.toLowerCase();
  if (host === "localhost" || host.endsWith(".local") || host.endsWith(".internal")) return true;
  const match = host.match(/^(\d+)\.(\d+)\.(\d+)\.(\d+)$/);
  if (!match) return false;
  const a = Number(match[1]);
  const b = Number(match[2]);
  if (a === 10 || a === 127 || a === 0) return true;
  if (a === 169 && b === 254) return true;
  if (a === 172 && b >= 16 && b <= 31) return true;
  if (a === 192 && b === 168) return true;
  return false;
}
