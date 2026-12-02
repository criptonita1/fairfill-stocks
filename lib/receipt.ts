import "server-only";
import { randomUUID } from "crypto";
import { deviation, effectiveUsd, sharesFromHuman } from "./fair";
import { usdToLocal } from "./format";
import { signPayload, verifyPayload } from "./hmac";
import { snapshotSecret } from "./env";
import { verdictForSnapshot, type QuoteSnapshot } from "./quotes";
import type { Receipt } from "./types";

export type ExecutionFacts = {
  signature?: string | null;
  riftOrderId?: string | null;
  riftStatus?: string | null;
  depositTx?: string | null;
  payoutTx?: string | null;
  actualOutHuman?: number | null;
};

export function buildReceipt(snap: QuoteSnapshot, thresholdPct: number, facts: ExecutionFacts): Receipt {
  let shares = snap.sharesOut;
  let eff = snap.effUsd;
  let dev = snap.deviation ?? 0;
  if (facts.actualOutHuman != null && facts.actualOutHuman > 0) {
    shares = sharesFromHuman(facts.actualOutHuman, snap.multiplier);
    eff = effectiveUsd(snap.costUsd, shares) ?? eff;
    dev = deviation(eff, snap.refUsd) ?? dev;
  }
  const verdict = verdictForSnapshot(snap, thresholdPct, snap.exp - 1);
  const fxRate = snap.currency === "BRL" ? snap.fxBrl : snap.currency === "MXN" ? snap.fxMxn : 1;
  return {
    id: randomUUID(),
    createdAt: new Date().toISOString(),
    executed: true,
    recorded: snap.recorded,
    assetSymbol: snap.symbol,
    assetName: snap.assetName,
    versionSymbol: snap.versionSymbol,
    issuer: snap.issuer,
    mint: snap.mint,
    provider: snap.provider,
    providerLabel: snap.label,
    originLabel: snap.originLabel,
    inputSymbol: snap.inputSymbol,
    amountInHuman: snap.amountInHuman,
    paidUsd: snap.costUsd,
    paidLocal: usdToLocal(snap.costUsd, snap.currency, { brl: snap.fxBrl, mxn: snap.fxMxn }),
    localCurrency: snap.currency,
    fxRate,
    sharesOut: shares,
    multiplier: snap.multiplier,
    effUsd: eff,
    refUsd: snap.refUsd,
    refSource: snap.refLabel,
    refClock: snap.refClock,
    phase: snap.phase,
    deviation: dev,
    premium: snap.premium,
    routeCost: dev != null && snap.premium != null ? dev - snap.premium : null,
    thresholdPct,
    verdict: verdict.level,
    reasons: verdict.reasons.map((reason) => reason.message),
    signature: facts.signature ?? null,
    riftOrderId: facts.riftOrderId ?? null,
    riftStatus: facts.riftStatus ?? null,
    depositTx: facts.depositTx ?? null,
    payoutTx: facts.payoutTx ?? null,
    disclaimer: "Informação de preço, não é recomendação de investimento. Data by CoinGecko API.",
  };
}

export function signReceipt(receipt: Receipt): string {
  return signPayload(snapshotSecret(), receipt);
}

export function readReceipt(token: string): Receipt {
  const receipt = verifyPayload<Receipt>(snapshotSecret(), token);
  if (!receipt?.id || !receipt.mint) throw new Error("recibo inválido");
  return receipt;
}
