import "server-only";
import { anomalousFillReason } from "./anomaly";
import { getAsset } from "./asset";
import { AppError } from "./errors";
import { dataMode, maxOrderUsd, snapshotSecret } from "./env";
import {
  deviation,
  effectiveUsd,
  formatHumanAmount,
  humanAmount,
  sharesFromHuman,
  sharesFromRaw,
  toRawAmount,
} from "./fair";
import { formatClock } from "./format";
import { getSpotPrices, type SpotPrices } from "./coingecko";
import { evaluateGuard, orderAllowed } from "./guard";
import { guardDefaults } from "./guard.config";
import { HttpError, fetchJson } from "./http";
import { signPayload, verifyPayload } from "./hmac";
import { originById, type Origin } from "./origins";
import { recordedBundle } from "./recorded";
import { jupiterCopy, riftCopy } from "./route-copy";
import type { AssetView, Currency, GuardInput, GuardVerdict, RouteCard, RouteProvider, RoutesResponse, VersionView } from "./types";

export type QuoteSnapshot = {
  v: 1;
  exp: number;
  expiresAt: number;
  rwaId: string;
  symbol: string;
  assetName: string;
  mint: string;
  versionSymbol: string;
  issuer: string;
  decimals: number;
  multiplier: number;
  provider: RouteProvider;
  originId: string;
  originLabel: string;
  inputSymbol: string;
  amountInHuman: string;
  amountInRaw: string | null;
  amountInUsd: number;
  outHuman: number;
  sharesOut: number;
  costUsd: number;
  effUsd: number;
  refUsd: number;
  refSource: string;
  refClock: string;
  refLabel: string;
  phase: AssetView["phase"]["phase"];
  deviation: number | null;
  premium: number | null;
  liquidityUsd: number | null;
  volume24hUsd: number | null;
  poolsKnown: boolean;
  refDisagreement: number | null;
  onlyConsensus: boolean;
  hasReference: boolean;
  multiplierPending: boolean;
  paused: boolean;
  tradingHalted: boolean;
  frozenDefault: boolean;
  recorded: boolean;
  comparison: boolean;
  currency: Currency;
  fxBrl: number;
  fxMxn: number;
  quoteId: string | null;
  requestId: string | null;
  feeBps: number | null;
  label: string;
};

const INPUT_SYMBOL: Record<Origin["asset"], string> = {
  usdc: "USDC",
  sol: "SOL",
  eth: "ETH",
  btc: "BTC",
};

function unitPrice(origin: Origin, spot: SpotPrices): number {
  if (origin.asset === "sol") return spot.sol;
  if (origin.asset === "eth") return spot.eth;
  if (origin.asset === "btc") return spot.btc;
  return spot.usdc;
}

let jupiterNext = 0;
let riftNext = 0;
let jupiterChain: Promise<void> = Promise.resolve();
let riftChain: Promise<void> = Promise.resolve();

function pace(kind: "jupiter" | "rift") {
  const key = kind === "jupiter" ? process.env.JUPITER_API_KEY?.trim() : process.env.RIFT_API_KEY?.trim();
  const gap = kind === "jupiter" && !key ? 2100 : 1100;
  const previous = kind === "jupiter" ? jupiterChain : riftChain;
  const run = previous.then(async () => {
    const current = kind === "jupiter" ? jupiterNext : riftNext;
    const wait = Math.max(0, current - Date.now());
    const nextAt = Date.now() + wait + gap;
    if (kind === "jupiter") jupiterNext = nextAt;
    else riftNext = nextAt;
    if (wait) await new Promise((resolve) => setTimeout(resolve, wait));
  });
  const settled = run.then(
    () => undefined,
    () => undefined,
  );
  if (kind === "jupiter") jupiterChain = settled;
  else riftChain = settled;
  return run;
}

type JupiterBody = {
  inAmount?: string;
  outAmount?: string;
  feeBps?: number;
  priceImpact?: number;
  priceImpactPct?: number | string;
  inUsdValue?: number;
  outUsdValue?: number;
  requestId?: string;
  transaction?: string | null;
  router?: string;
  error?: string;
  errorCode?: string;
  errorMessage?: string;
  routePlan?: { swapInfo?: { label?: string } }[];
};

export async function jupiterOrder(input: { inputMint: string; outputMint: string; amount: string; taker?: string }): Promise<JupiterBody> {
  await pace("jupiter");
  const url = new URL("https://api.jup.ag/swap/v2/order");
  url.searchParams.set("inputMint", input.inputMint);
  url.searchParams.set("outputMint", input.outputMint);
  url.searchParams.set("amount", input.amount);
  if (input.taker) url.searchParams.set("taker", input.taker);
  const headers: Record<string, string> = { accept: "application/json" };
  const key = process.env.JUPITER_API_KEY?.trim();
  if (key) headers["x-api-key"] = key;
  return fetchJson<JupiterBody>(url.toString(), { headers, timeoutMs: 20_000 });
}

type RiftBody = {
  id?: string;
  estimated_amount_out?: string;
  estimated_execution_cost?: string;
  expires_at?: string;
  error?: string;
  route?: { type?: string; venue?: string; amount_out?: string }[];
};

function riftErrorMessage(body: string): string {
  try {
    const parsed = JSON.parse(body) as { error?: string; message?: string };
    return parsed.error || parsed.message || "No route for this pair";
  } catch {
    return "No route for this pair";
  }
}

export async function riftQuote(body: Record<string, unknown>): Promise<RiftBody> {
  await pace("rift");
  const headers: Record<string, string> = { accept: "application/json", "content-type": "application/json" };
  const key = process.env.RIFT_API_KEY?.trim();
  if (key) headers["x-api-key"] = key;
  try {
    return await fetchJson<RiftBody>("https://api.rift.trade/quote", {
      method: "POST",
      headers,
      body: JSON.stringify(body),
      timeoutMs: 25_000,
    });
  } catch (error) {
    if (error instanceof HttpError && (error.status === 422 || error.status === 400 || error.status === 404)) {
      return { error: riftErrorMessage(error.body) };
    }
    throw error;
  }
}

export async function riftCreateOrder(body: { quote_id: string; to_address: string; refund_address?: string }) {
  await pace("rift");
  const headers: Record<string, string> = { accept: "application/json", "content-type": "application/json" };
  const key = process.env.RIFT_API_KEY?.trim();
  if (key) headers["x-api-key"] = key;
  return fetchJson<Record<string, unknown>>("https://api.rift.trade/order", {
    method: "POST",
    headers,
    body: JSON.stringify(body),
    timeoutMs: 25_000,
  });
}

export async function riftGetOrder(id: string) {
  const headers: Record<string, string> = { accept: "application/json" };
  const key = process.env.RIFT_API_KEY?.trim();
  if (key) headers["x-api-key"] = key;
  return fetchJson<Record<string, unknown>>(`https://api.rift.trade/order/${encodeURIComponent(id)}`, { headers });
}

export async function jupiterExecute(body: { signedTransaction: string; requestId: string }) {
  const headers: Record<string, string> = { accept: "application/json", "content-type": "application/json" };
  const key = process.env.JUPITER_API_KEY?.trim();
  if (key) headers["x-api-key"] = key;
  return fetchJson<Record<string, unknown>>("https://api.jup.ag/swap/v2/execute", {
    method: "POST",
    headers,
    body: JSON.stringify(body),
    timeoutMs: 30_000,
  });
}

function impactPct(body: JupiterBody): number | null {
  if (typeof body.priceImpact === "number" && Number.isFinite(body.priceImpact)) return body.priceImpact;
  const raw = body.priceImpactPct;
  const n = typeof raw === "string" ? Number(raw) : raw;
  if (typeof n === "number" && Number.isFinite(n)) return Math.abs(n) <= 1 ? n * 100 : n;
  return null;
}

function guardInputFor(args: {
  asset: AssetView;
  version: VersionView;
  deviation: number | null;
  orderUsd: number;
  quoteStale: boolean;
  thresholdPct: number;
}): GuardInput {
  return {
    deviation: args.deviation,
    liquidityUsd: args.version.pool.liquidityUsd,
    volume24hUsd: args.version.pool.volume24hUsd,
    orderUsd: args.orderUsd,
    poolsKnown: args.version.pool.known,
    phase: args.asset.phase.phase,
    refDisagreement: args.asset.ref.disagreement,
    onlyConsensus: args.asset.ref.onlyConsensus,
    hasReference: args.asset.ref.value != null,
    multiplierPending: args.version.multiplierPending,
    paused: args.version.paused,
    tradingHalted: args.version.tradingHalted,
    frozenDefault: args.version.frozenDefault,
    quoteStale: args.quoteStale,
    thresholdPct: args.thresholdPct,
    refLabel: args.asset.ref.sourceLabel,
    refClock: formatClock(args.asset.ref.timestamp),
  };
}

function signCard(snapshot: QuoteSnapshot, card: Omit<RouteCard, "snapshotToken" | "verdict" | "guardInput">, asset: AssetView, version: VersionView, thresholdPct: number): RouteCard {
  const guardInput = guardInputFor({
    asset,
    version,
    deviation: snapshot.deviation,
    orderUsd: snapshot.amountInUsd,
    quoteStale: false,
    thresholdPct,
  });
  const verdict = evaluateGuard(guardInput);
  return {
    ...card,
    guardInput,
    verdict,
    snapshotToken: signPayload(snapshotSecret(), snapshot),
  };
}

function friendlyNoRoute(message: string | undefined, restricted: boolean): string {
  const text = (message ?? "").toLowerCase();
  if (!message || text.includes("no venue") || text.includes("executable quote")) {
    return restricted ? "No route on this venue." : "No route for this pair.";
  }
  return message;
}

function emptyCard(partial: Pick<RouteCard, "provider" | "label" | "detail" | "originId" | "originLabel" | "inputSymbol"> & { reason: string }): RouteCard {
  return {
    ...partial,
    available: false,
    unavailableReason: partial.reason,
    executable: false,
    amountInHuman: "0",
    amountInRaw: null,
    amountInUsd: 0,
    outHuman: null,
    sharesOut: null,
    costUsd: null,
    effUsd: null,
    refUsd: null,
    deviation: null,
    premium: null,
    routeCost: null,
    feeBps: null,
    feeUsd: null,
    priceImpactPct: null,
    executionCostUsd: null,
    etaLabel: "—",
    expiresAt: null,
    router: null,
    venues: [],
    requestId: null,
    quoteId: null,
    recorded: false,
    anomalous: false,
    anomalousReason: null,
    guardInput: {
      deviation: null,
      liquidityUsd: null,
      volume24hUsd: null,
      orderUsd: 0,
      poolsKnown: false,
      phase: "CLOSED",
      refDisagreement: null,
      onlyConsensus: false,
      hasReference: false,
      multiplierPending: false,
      paused: false,
      tradingHalted: false,
      frozenDefault: false,
      quoteStale: false,
      thresholdPct: 1,
      refLabel: "",
      refClock: "",
    },
    verdict: {
      level: "OK",
      reasons: [],
      thresholdPct: 1,
      deviation: null,
    },
    snapshotToken: null,
  };
}

function recordedJupiter(mint: string, amountUsd: number) {
  const quotes = recordedBundle().quotes as {
    jupiter: { outputMint: string; amountUsd: number; outAmount: string; inAmount: string; feeBps: number; priceImpact: number; inUsdValue: number; router: string; label: string | null };
    jupiterOndo: { outputMint: string; amountUsd: number; outAmount: string; feeBps: number; priceImpact: number; inUsdValue: number; router: string };
  };
  const sample = [quotes.jupiter, quotes.jupiterOndo].find((quote) => quote.outputMint === mint);
  if (!sample) return null;
  const scale = amountUsd / sample.amountUsd;
  return {
    outAmount: Math.round(Number(sample.outAmount) * scale).toString(),
    feeBps: sample.feeBps,
    priceImpact: sample.priceImpact,
    inUsdValue: sample.inUsdValue * scale,
    router: sample.router,
    label: "label" in sample ? sample.label : null,
  };
}

function recordedRift(mint: string, amountHumanUsdc: number) {
  const sample = recordedBundle().quotes.rift;
  if (!sample.to.endsWith(mint)) return null;
  const scale = amountHumanUsdc / Number(sample.amountIn);
  return {
    outHuman: Number(sample.estimated_amount_out) * scale,
    execution: Number(sample.estimated_execution_cost) * scale,
    venues: sample.venues.filter((venue): venue is string => Boolean(venue)),
  };
}

export async function compareRoutes(input: {
  rwaId: string;
  mint: string;
  originId: string;
  amount: number;
  currency: Currency;
  thresholdPct: number;
}): Promise<RoutesResponse> {
  const origin = originById(input.originId);
  if (!origin) throw new AppError(400, "ORIGIN", "Unknown funding origin.");
  const asset = await getAsset(input.rwaId);
  const version = asset.versions.find((item) => item.mint === input.mint);
  if (!version) throw new AppError(400, "MINT", "That mint is not a Solana version of this asset on CoinGecko.");
  if (!Number.isFinite(input.amount) || input.amount <= 0) throw new AppError(400, "AMOUNT", "Enter an amount greater than zero.");

  const spot = await getSpotPrices();
  const fx = { usd: spot.tether.usd, brl: spot.tether.brl, mxn: spot.tether.mxn };
  const amountUsd = input.currency === "BRL" ? input.amount / fx.brl : input.currency === "MXN" ? input.amount / fx.mxn : input.amount;
  if (!Number.isFinite(amountUsd) || amountUsd <= 0) throw new AppError(400, "FX", "Exchange rate unavailable, so the amount could not be converted.");
  if (amountUsd > maxOrderUsd()) {
    throw new AppError(400, "AMOUNT_CAP", `The MVP cap is ${maxOrderUsd().toLocaleString("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0 })} per order.`);
  }
  if (amountUsd < 1) throw new AppError(400, "AMOUNT", "The minimum quote is $1.");
  if (version.decimals <= 0) throw new AppError(422, "DECIMALS", "Decimals for this mint are not available yet.");

  const jupiterOrigin = origin.jupiter ? origin : originById("solana.usdc")!;
  const quoted = await Promise.all([
    quoteJupiter({ asset, version, origin: jupiterOrigin, amountUsd, spot, thresholdPct: input.thresholdPct, comparison: !origin.jupiter, fx, currency: input.currency }),
    quoteRift({ asset, version, origin, amountUsd, spot, thresholdPct: input.thresholdPct, restricted: false, fx, currency: input.currency }),
    quoteRift({ asset, version, origin, amountUsd, spot, thresholdPct: input.thresholdPct, restricted: true, fx, currency: input.currency }),
  ]);
  const routes = markAnomalousQuotes(quoted);

  return {
    recorded: asset.recorded || spot.recorded || routes.some((route) => route.recorded),
    currency: input.currency,
    amountInput: input.amount,
    amountUsd,
    fx,
    ref: asset.ref,
    phase: asset.phase,
    version: {
      mint: version.mint,
      symbol: version.symbol,
      issuerName: version.issuerName,
      decimals: version.decimals,
      multiplier: version.multiplier,
      premium: version.premium,
    },
    routes,
  };
}

async function quoteJupiter(args: {
  asset: AssetView;
  version: VersionView;
  origin: Origin;
  amountUsd: number;
  spot: SpotPrices;
  thresholdPct: number;
  comparison: boolean;
  fx: { brl: number; mxn: number };
  currency: Currency;
}): Promise<RouteCard> {
  const copy = jupiterCopy(args.origin, args.comparison);
  const label = copy.label;
  const detail = copy.detail;
  if (!args.origin.mint) {
    return emptyCard({ provider: "jupiter", label, detail, originId: args.origin.id, originLabel: args.origin.label, inputSymbol: "USDC", reason: "Jupiter only builds a route inside Solana." });
  }
  const price = unitPrice(args.origin, args.spot);
  const human = humanAmount(args.amountUsd, price);
  if (human == null) {
    return emptyCard({ provider: "jupiter", label, detail, originId: args.origin.id, originLabel: args.origin.label, inputSymbol: INPUT_SYMBOL[args.origin.asset], reason: "Price of the asset you pay with is unavailable." });
  }
  const raw = toRawAmount(human, args.origin.decimals);
  let recorded = false;
  let body: JupiterBody | null = null;
  if (dataMode() !== "replay") {
    try {
      body = await jupiterOrder({ inputMint: args.origin.mint, outputMint: args.version.mint, amount: raw });
    } catch (error) {
      if (dataMode() === "live") {
        const reason = error instanceof HttpError ? `Jupiter returned ${error.status}` : "Jupiter is unavailable";
        return emptyCard({ provider: "jupiter", label, detail, originId: args.origin.id, originLabel: args.origin.label, inputSymbol: INPUT_SYMBOL[args.origin.asset], reason });
      }
    }
  }
  if (!body) {
    const sample = recordedJupiter(args.version.mint, args.amountUsd);
    if (!sample) {
      return emptyCard({
        provider: "jupiter",
        label,
        detail,
        originId: args.origin.id,
        originLabel: args.origin.label,
        inputSymbol: INPUT_SYMBOL[args.origin.asset],
        reason: "Jupiter is unavailable and there is no recorded sample for this pair.",
      });
    }
    recorded = true;
    body = {
      outAmount: sample.outAmount,
      feeBps: sample.feeBps,
      priceImpact: sample.priceImpact,
      inUsdValue: sample.inUsdValue,
      router: sample.router,
      routePlan: sample.label ? [{ swapInfo: { label: String(sample.label) } }] : [],
    };
  }
  if (body.error || body.errorCode || body.errorMessage || !body.outAmount) {
    return emptyCard({
      provider: "jupiter",
      label,
      detail,
      originId: args.origin.id,
      originLabel: args.origin.label,
      inputSymbol: INPUT_SYMBOL[args.origin.asset],
      reason: body.errorMessage || friendlyNoRoute(body.error, false) || "No Jupiter route for this pair.",
    });
  }

  const outHuman = Number(body.outAmount) / 10 ** args.version.decimals;
  const shares = sharesFromRaw(body.outAmount, args.version.decimals, args.version.multiplier);
  const costUsd = typeof body.inUsdValue === "number" ? body.inUsdValue : args.amountUsd;
  const eff = effectiveUsd(costUsd, shares);
  const refUsd = args.asset.ref.value;
  const dev = eff != null && refUsd != null ? deviation(eff, refUsd) : null;
  const feeBps = body.feeBps ?? null;
  const feeUsd = feeBps != null ? (costUsd * feeBps) / 10_000 : null;
  const now = Date.now();
  const expiresAt = now + guardDefaults.quoteTtlMs;
  const venues = (body.routePlan ?? []).map((leg) => leg.swapInfo?.label).filter((item): item is string => Boolean(item));
  const snapshot: QuoteSnapshot = baseSnapshot({
    asset: args.asset,
    version: args.version,
    provider: "jupiter",
    origin: args.origin,
    human,
    raw,
    costUsd,
    outHuman,
    shares,
    eff,
    dev,
    expiresAt,
    recorded,
    comparison: args.comparison,
    currency: args.currency,
    fx: args.fx,
    quoteId: null,
    requestId: body.requestId ?? null,
    feeBps,
    label,
  });
  return signCard(
    snapshot,
    {
      provider: "jupiter",
      label,
      detail,
      available: true,
      executable: !args.comparison,
      originId: args.origin.id,
      originLabel: args.comparison ? "USDC on Solana (comparison)" : args.origin.label,
      inputSymbol: INPUT_SYMBOL[args.origin.asset],
      amountInHuman: formatHumanAmount(human, args.origin.asset),
      amountInRaw: raw,
      amountInUsd: costUsd,
      outHuman,
      sharesOut: shares,
      costUsd,
      effUsd: eff,
      refUsd,
      deviation: dev,
      premium: args.version.premium,
      routeCost: dev != null && args.version.premium != null ? dev - args.version.premium : null,
      feeBps,
      feeUsd,
      priceImpactPct: impactPct(body),
      executionCostUsd: null,
      etaLabel: "about 15s",
      expiresAt,
      router: body.router ?? null,
      venues,
      requestId: body.requestId ?? null,
      quoteId: null,
      recorded,
      anomalous: false,
      anomalousReason: null,
    },
    args.asset,
    args.version,
    args.thresholdPct,
  );
}

async function quoteRift(args: {
  asset: AssetView;
  version: VersionView;
  origin: Origin;
  amountUsd: number;
  spot: SpotPrices;
  thresholdPct: number;
  restricted: boolean;
  fx: { brl: number; mxn: number };
  currency: Currency;
}): Promise<RouteCard> {
  const provider: RouteProvider = args.restricted ? "rift-restricted" : "rift";
  const copy = riftCopy(args.origin, args.restricted);
  const label = copy.label;
  const detail = copy.detail;
  const price = unitPrice(args.origin, args.spot);
  const human = humanAmount(args.amountUsd, price);
  if (human == null) {
    return emptyCard({ provider, label, detail, originId: args.origin.id, originLabel: args.origin.label, inputSymbol: INPUT_SYMBOL[args.origin.asset], reason: "Price of the asset you pay with is unavailable." });
  }
  const amountIn = formatHumanAmount(human, args.origin.asset);
  const requestBody: Record<string, unknown> = {
    format: "formatted",
    from: args.origin.riftFrom,
    to: `solana.${args.version.mint}`,
    amount_in: amountIn,
    quote_mode: "fast",
  };
  if (args.restricted) requestBody.venue_allowlist = ["orca"];

  let recorded = false;
  let body: RiftBody | null = null;
  if (dataMode() !== "replay") {
    try {
      body = await riftQuote(requestBody);
    } catch (error) {
      if (dataMode() === "live") {
        const reason = error instanceof HttpError ? `Rift returned ${error.status}` : "Rift is unavailable";
        return emptyCard({ provider, label, detail, originId: args.origin.id, originLabel: args.origin.label, inputSymbol: INPUT_SYMBOL[args.origin.asset], reason });
      }
    }
  }
  if (!body) {
    const sample = !args.restricted && args.origin.asset === "usdc" ? recordedRift(args.version.mint, human) : null;
    if (!sample) {
      return emptyCard({
        provider,
        label,
        detail,
        originId: args.origin.id,
        originLabel: args.origin.label,
        inputSymbol: INPUT_SYMBOL[args.origin.asset],
        reason: args.restricted ? "No recorded sample for this venue." : "Rift is unavailable and there is no recorded sample for this pair.",
      });
    }
    recorded = true;
    body = {
      estimated_amount_out: String(sample.outHuman),
      estimated_execution_cost: String(sample.execution),
      route: sample.venues.map((venue) => ({ type: "venue", venue })),
    };
  }
  if (body.error || !body.estimated_amount_out) {
    return emptyCard({
      provider,
      label,
      detail,
      originId: args.origin.id,
      originLabel: args.origin.label,
      inputSymbol: INPUT_SYMBOL[args.origin.asset],
      reason: friendlyNoRoute(body.error, args.restricted),
    });
  }

  const outHuman = Number(body.estimated_amount_out);
  const shares = sharesFromHuman(outHuman, args.version.multiplier);
  const costUsd = args.amountUsd;
  const eff = effectiveUsd(costUsd, shares);
  const refUsd = args.asset.ref.value;
  const dev = eff != null && refUsd != null ? deviation(eff, refUsd) : null;
  const execTokens = Number(body.estimated_execution_cost ?? 0);
  const executionCostUsd = Number.isFinite(execTokens) && refUsd != null ? execTokens * refUsd * args.version.multiplier : null;
  const venues = (body.route ?? []).map((leg) => leg.venue).filter((venue): venue is string => Boolean(venue));
  const now = Date.now();
  const riftExp = body.expires_at ? Date.parse(body.expires_at) : now + guardDefaults.quoteTtlMs;
  const expiresAt = Math.min(now + guardDefaults.quoteTtlMs, Number.isFinite(riftExp) ? riftExp : now + guardDefaults.quoteTtlMs);
  const slow = venues.some((venue) => venue.includes("bitcoin") || venue.includes("otc"));
  const snapshot: QuoteSnapshot = baseSnapshot({
    asset: args.asset,
    version: args.version,
    provider,
    origin: args.origin,
    human,
    raw: null,
    costUsd,
    outHuman,
    shares,
    eff,
    dev,
    expiresAt,
    recorded,
    comparison: false,
    currency: args.currency,
    fx: args.fx,
    quoteId: body.id ?? null,
    requestId: null,
    feeBps: null,
    label,
  });
  return signCard(
    snapshot,
    {
      provider,
      label,
      detail,
      available: true,
      executable: true,
      originId: args.origin.id,
      originLabel: args.origin.label,
      inputSymbol: INPUT_SYMBOL[args.origin.asset],
      amountInHuman: amountIn,
      amountInRaw: null,
      amountInUsd: costUsd,
      outHuman,
      sharesOut: shares,
      costUsd,
      effUsd: eff,
      refUsd,
      deviation: dev,
      premium: args.version.premium,
      routeCost: dev != null && args.version.premium != null ? dev - args.version.premium : null,
      feeBps: null,
      feeUsd: null,
      priceImpactPct: null,
      executionCostUsd,
      etaLabel: slow ? "may take tens of minutes" : "about 1–2 min",
      expiresAt,
      router: null,
      venues,
      requestId: null,
      quoteId: body.id ?? null,
      recorded,
      anomalous: false,
      anomalousReason: null,
    },
    args.asset,
    args.version,
    args.thresholdPct,
  );
}

function markAnomalousQuotes(routes: RouteCard[]): RouteCard[] {
  const local = routes.find((route) => route.provider === "jupiter" && route.available);
  return routes.map((route) => {
    if (route.provider === "jupiter" || !route.available || route.sharesOut == null || route.costUsd == null) {
      return route;
    }
    const fairShares = route.refUsd != null && route.refUsd > 0 ? route.costUsd / route.refUsd : null;
    const reason = anomalousFillReason({
      sharesOut: route.sharesOut,
      fairShares,
      localShares: local?.sharesOut ?? null,
      deviation: route.deviation,
    });
    if (!reason) return route;
    return { ...route, anomalous: true, anomalousReason: reason };
  });
}

function baseSnapshot(args: {
  asset: AssetView;
  version: VersionView;
  provider: RouteProvider;
  origin: Origin;
  human: number;
  raw: string | null;
  costUsd: number;
  outHuman: number;
  shares: number;
  eff: number | null;
  dev: number | null;
  expiresAt: number;
  recorded: boolean;
  comparison: boolean;
  currency: Currency;
  fx: { brl: number; mxn: number };
  quoteId: string | null;
  requestId: string | null;
  feeBps: number | null;
  label: string;
}): QuoteSnapshot {
  const now = Date.now();
  return {
    v: 1,
    exp: args.expiresAt,
    expiresAt: args.expiresAt,
    rwaId: args.asset.rwaId,
    symbol: args.asset.symbol,
    assetName: args.asset.name,
    mint: args.version.mint,
    versionSymbol: args.version.symbol,
    issuer: args.version.issuerName,
    decimals: args.version.decimals,
    multiplier: args.version.multiplier,
    provider: args.provider,
    originId: args.origin.id,
    originLabel: args.origin.label,
    inputSymbol: INPUT_SYMBOL[args.origin.asset],
    amountInHuman: formatHumanAmount(args.human, args.origin.asset),
    amountInRaw: args.raw,
    amountInUsd: args.costUsd,
    outHuman: args.outHuman,
    sharesOut: args.shares,
    costUsd: args.costUsd,
    effUsd: args.eff ?? 0,
    refUsd: args.asset.ref.value ?? 0,
    refSource: args.asset.ref.source,
    refClock: formatClock(args.asset.ref.timestamp),
    refLabel: args.asset.ref.sourceLabel,
    phase: args.asset.phase.phase,
    deviation: args.dev,
    premium: args.version.premium,
    liquidityUsd: args.version.pool.liquidityUsd,
    volume24hUsd: args.version.pool.volume24hUsd,
    poolsKnown: args.version.pool.known,
    refDisagreement: args.asset.ref.disagreement,
    onlyConsensus: args.asset.ref.onlyConsensus,
    hasReference: args.asset.ref.value != null,
    multiplierPending: args.version.multiplierPending,
    paused: args.version.paused,
    tradingHalted: args.version.tradingHalted,
    frozenDefault: args.version.frozenDefault,
    recorded: args.recorded,
    comparison: args.comparison,
    currency: args.currency,
    fxBrl: args.fx.brl,
    fxMxn: args.fx.mxn,
    quoteId: args.quoteId,
    requestId: args.requestId,
    feeBps: args.feeBps,
    label: args.label,
  };
}

export function readSnapshot(token: string): QuoteSnapshot {
  let snap: QuoteSnapshot;
  try {
    snap = verifyPayload<QuoteSnapshot>(snapshotSecret(), token);
  } catch {
    throw new AppError(400, "BAD_SNAPSHOT", "Quote is invalid or was tampered with. Request a new one.");
  }
  if (!snap || snap.v !== 1 || !snap.mint || !snap.rwaId) {
    throw new AppError(400, "BAD_SNAPSHOT", "Invalid quote. Request a new one.");
  }
  return snap;
}

export function verdictForSnapshot(snap: QuoteSnapshot, thresholdPct: number, now = Date.now()): GuardVerdict {
  return evaluateGuard({
    deviation: snap.deviation,
    liquidityUsd: snap.liquidityUsd,
    volume24hUsd: snap.volume24hUsd,
    orderUsd: snap.amountInUsd,
    poolsKnown: snap.poolsKnown,
    phase: snap.phase,
    refDisagreement: snap.refDisagreement,
    onlyConsensus: snap.onlyConsensus,
    hasReference: snap.hasReference,
    multiplierPending: snap.multiplierPending,
    paused: snap.paused,
    tradingHalted: snap.tradingHalted,
    frozenDefault: snap.frozenDefault,
    quoteStale: now > snap.expiresAt || now > snap.exp,
    thresholdPct,
    refLabel: snap.refLabel,
    refClock: snap.refClock,
  });
}

export function guardFreshOutput(snap: QuoteSnapshot, thresholdPct: number, outRaw: string, costUsd: number): GuardVerdict {
  const shares = sharesFromRaw(outRaw, snap.decimals, snap.multiplier);
  const eff = effectiveUsd(costUsd, shares);
  const dev = eff != null && snap.refUsd > 0 ? deviation(eff, snap.refUsd) : null;
  return evaluateGuard({
    deviation: dev,
    liquidityUsd: snap.liquidityUsd,
    volume24hUsd: snap.volume24hUsd,
    orderUsd: costUsd,
    poolsKnown: snap.poolsKnown,
    phase: snap.phase,
    refDisagreement: snap.refDisagreement,
    onlyConsensus: snap.onlyConsensus,
    hasReference: snap.hasReference,
    multiplierPending: snap.multiplierPending,
    paused: snap.paused,
    tradingHalted: snap.tradingHalted,
    frozenDefault: snap.frozenDefault,
    quoteStale: false,
    thresholdPct,
    refLabel: snap.refLabel,
    refClock: snap.refClock,
  });
}

export async function assertTradable(token: string, thresholdPct: number) {
  const snap = readSnapshot(token);
  const asset = await getAsset(snap.rwaId);
  const version = asset.versions.find((item) => item.mint === snap.mint);
  if (!version) throw new AppError(400, "MINT", "That mint is no longer a CoinGecko version of this asset.");
  const verdict = verdictForSnapshot(snap, thresholdPct);
  if (!orderAllowed(verdict)) {
    throw new AppError(403, "BLOCK", "The server refused the order: the guard is BLOCK.", { verdict });
  }
  return { snap, verdict, asset, version };
}
