"use client";

import { useWallet } from "@solana/wallet-adapter-react";
import { VersionedTransaction } from "@solana/web3.js";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { formatAge, formatClock, formatLocal, formatPct, formatShares, formatUsd, phaseLabel, usdToLocal } from "@/lib/format";
import { evaluateGuard, verdictHeadline } from "@/lib/guard";
import { ORIGINS } from "@/lib/origins";
import { usePrefs } from "./providers";
import type { AssetView, Currency, GuardVerdict, RouteCard, RoutesResponse } from "@/lib/types";

function Recommendation({
  route,
  verdict,
  threshold,
  deviation,
  currency,
  fx,
  busy,
  connected,
  onBuy,
}: {
  route: RouteCard;
  verdict: GuardVerdict;
  threshold: number;
  deviation: number | null;
  currency: Currency;
  fx: { brl: number; mxn: number };
  busy: boolean;
  connected: boolean;
  onBuy: () => void;
}) {
  const local = route.effUsd != null ? usdToLocal(route.effUsd, currency === "USD" ? "BRL" : currency, fx) : null;
  const marker = deviation == null ? 50 : Math.min(100, Math.max(0, ((deviation + 0.01) / 0.06) * 100));
  const limit = Math.min(100, Math.max(0, ((threshold / 100 + 0.01) / 0.06) * 100));
  return (
    <section className={`rounded-3xl border p-4 ${TONE[verdict.level]}`}>
      <p className="text-xs uppercase tracking-[0.2em]">Recommended</p>
      <h2 className="font-display text-3xl">{route.anomalous ? "Anomalous quote, blocked" : route.label}</h2>
      <p className="mt-1 text-sm text-paper">{route.anomalous ? route.anomalousReason : route.detail}</p>
      <p className="num mt-3 font-display text-5xl">{deviation != null ? formatPct(deviation) : "—"}</p>
      <p className="text-sm">all-in versus fair · {verdictHeadline(verdict.level)}</p>
      {verdict.reasons.length ? (
        <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-paper">
          {verdict.reasons.map((reason) => (
            <li key={`${reason.code}-${reason.level}`}>{reason.message}</li>
          ))}
        </ul>
      ) : (
        <p className="mt-2 text-sm text-paper">Inside half the limit, with a usable pool and an accepted reference.</p>
      )}
      <div className="relative mt-4 h-3 rounded-full bg-black/40">
        <div className="absolute bottom-0 top-0 w-px bg-paper" style={{ left: `${limit}%` }} />
        <div className="absolute top-1/2 h-4 w-4 -translate-x-1/2 -translate-y-1/2 rounded-full bg-lime" style={{ left: `${marker}%` }} />
      </div>
      <p className="mt-1 text-xs text-mute">Meter runs from −1% to +5%. The white tick is your limit.</p>
      <dl className="mt-4 grid gap-2 text-sm sm:grid-cols-2">
        <div><dt className="text-mute">Effective</dt><dd className="num">{route.effUsd != null ? formatUsd(route.effUsd) : "—"}{local != null ? ` · ${formatLocal(local, currency === "USD" ? "BRL" : currency)}` : ""}</dd></div>
        <div><dt className="text-mute">You pay</dt><dd className="num">{formatUsd(route.amountInUsd)} · {route.amountInHuman} {route.inputSymbol}</dd></div>
        <div><dt className="text-mute">Token premium</dt><dd className="num">{route.premium != null ? formatPct(route.premium) : "—"}</dd></div>
        <div><dt className="text-mute">Route / bridge</dt><dd className="num">{route.routeCost != null ? formatPct(route.routeCost) : "—"}</dd></div>
        <div><dt className="text-mute">Price impact</dt><dd className="num">{route.priceImpactPct != null ? `${route.priceImpactPct.toFixed(3)}%` : "—"}</dd></div>
        <div><dt className="text-mute">Fees</dt><dd className="num">{route.feeBps != null ? `${route.feeBps} bps` : route.executionCostUsd != null ? formatUsd(route.executionCostUsd) : "—"}</dd></div>
      </dl>
      <button
        type="button"
        disabled={!route.executable || route.anomalous || verdict.level === "BLOCK" || busy}
        onClick={onBuy}
        className="mt-4 rounded-full bg-lime px-4 py-2 font-semibold text-ink disabled:cursor-not-allowed disabled:bg-white/10 disabled:text-mute"
      >
        {route.anomalous ? "Anomalous quote, blocked" : !route.executable ? "Comparison only" : verdict.level === "BLOCK" ? "Blocked" : !connected ? "Connect Phantom to buy" : busy ? "Signing…" : route.provider === "jupiter" ? "Sign in Phantom" : "Open Rift order"}
      </button>
    </section>
  );
}

function bytesFromBase64(value: string): Uint8Array {
  const binary = atob(value);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) bytes[i] = binary.charCodeAt(i);
  return bytes;
}

function base64FromBytes(bytes: Uint8Array): string {
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary);
}

function liveVerdict(route: RouteCard, thresholdPct: number, now: number): GuardVerdict {
  if (!route.available) return route.verdict;
  return evaluateGuard({
    ...route.guardInput,
    thresholdPct,
    quoteStale: route.expiresAt != null && now > route.expiresAt,
  });
}

const TONE: Record<GuardVerdict["level"], string> = {
  OK: "border-mint/50 bg-mint/10 text-mint",
  WARN: "border-amber/50 bg-amber/10 text-amber",
  BLOCK: "border-coral/50 bg-coral/10 text-coral",
};

export function BuyDesk({ asset }: { asset: AssetView }) {
  const params = useSearchParams();
  const router = useRouter();
  const wallet = useWallet();
  const { currency, threshold, setThreshold, hydrated } = usePrefs();
  const initialMint = params.get("mint") || asset.versions[0]?.mint || "";
  const [mint, setMint] = useState(initialMint);
  const [originId, setOriginId] = useState("solana.usdc");
  const [amount, setAmount] = useState("100");
  const [routes, setRoutes] = useState<RoutesResponse | null>(null);
  const [selected, setSelected] = useState<string>("jupiter");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [compare, setCompare] = useState(false);
  const [now, setNow] = useState(() => Date.now());
  const [refreshTick, setRefreshTick] = useState(0);

  const version = asset.versions.find((item) => item.mint === mint) ?? asset.versions[0];

  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    if (!hydrated || !version || busy) return;
    const value = Number(amount.replace(",", "."));
    if (!Number.isFinite(value) || value <= 0) return;
    const handle = setTimeout(() => {
      setLoading(true);
      setNotice(null);
      void fetch("/api/routes", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          rwaId: asset.rwaId,
          mint: version.mint,
          originId,
          amount: value,
          currency,
          thresholdPct: threshold,
        }),
      })
        .then(async (response) => {
          const body = (await response.json()) as RoutesResponse & { error?: string };
          if (!response.ok) throw new Error(body.error || "Quote failed");
          setRoutes(body);
          setError(null);
          if (refreshTick > 0) setNotice("Quote refreshed.");
          setSelected((current) => (body.routes.some((route) => route.provider === current) ? current : body.routes[0]?.provider ?? current));
        })
        .catch((err: unknown) => {
          setError(err instanceof Error ? err.message : "Quote failed");
        })
        .finally(() => setLoading(false));
    }, 600);
    return () => clearTimeout(handle);
  }, [hydrated, asset.rwaId, version, originId, amount, currency, refreshTick, busy]);

  useEffect(() => {
    if (busy) return;
    const handle = setInterval(() => setRefreshTick((tick) => tick + 1), 12_000);
    return () => clearInterval(handle);
  }, [busy]);

  const cards = useMemo(() => {
    return (routes?.routes ?? []).map((route) => ({ route, verdict: liveVerdict(route, threshold, now) }));
  }, [routes, threshold, now]);

  const selectedCard = cards.find((card) => card.route.provider === selected) ?? cards.find((card) => card.route.available) ?? cards[0];
  const ranked = cards
    .filter((card) => card.route.available && card.route.deviation != null)
    .sort((a, b) => a.route.deviation! - b.route.deviation!);
  const best = ranked[0];
  const passing = ranked.find((card) => card.verdict.level !== "BLOCK");
  const ref = routes?.ref ?? asset.ref;
  const phase = routes?.phase ?? asset.phase;

  async function buy(route: RouteCard, verdict: GuardVerdict) {
    if (!route.snapshotToken || verdict.level === "BLOCK" || !route.available) return;
    if (!wallet.publicKey) {
      setError("Connect Phantom to buy. Quotes stay visible without a wallet.");
      return;
    }
    setBusy(true);
    setError(null);
    try {
      if (route.provider === "jupiter") {
        const ordered = await fetch("/api/jupiter/order", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({
            snapshotToken: route.snapshotToken,
            taker: wallet.publicKey.toBase58(),
            thresholdPct: threshold,
          }),
        });
        const orderBody = (await ordered.json()) as { transaction?: string; requestId?: string; error?: string; outAmount?: string };
        if (!ordered.ok || !orderBody.transaction || !orderBody.requestId) {
          throw new Error(orderBody.error || "The server did not return a transaction.");
        }
        const tx = VersionedTransaction.deserialize(bytesFromBase64(orderBody.transaction));
        if (!wallet.signTransaction) throw new Error("This wallet cannot sign the transaction.");
        const signed = await wallet.signTransaction(tx);
        const executed = await fetch("/api/jupiter/execute", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({
            snapshotToken: route.snapshotToken,
            thresholdPct: threshold,
            requestId: orderBody.requestId,
            signedTransaction: base64FromBytes(signed.serialize()),
          }),
        });
        const result = (await executed.json()) as {
          status?: string;
          signature?: string;
          error?: string;
          code?: string | number;
          outputAmountResult?: string;
          totalOutputAmount?: string;
        };
        if (!executed.ok || result.status === "Failed") {
          throw new Error(result.error || `Jupiter rejected the execution${result.code ? ` (${result.code})` : ""}. You can quote again.`);
        }
        const rawOut = result.outputAmountResult || result.totalOutputAmount;
        const actualOutHuman = rawOut && version ? Number(rawOut) / 10 ** version.decimals : undefined;
        await saveAndOpenReceipt(route.snapshotToken, {
          signature: result.signature,
          actualOutHuman: Number.isFinite(actualOutHuman) ? actualOutHuman : undefined,
        });
      } else {
        const created = await fetch("/api/rift/order", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({
            snapshotToken: route.snapshotToken,
            thresholdPct: threshold,
            toAddress: wallet.publicKey.toBase58(),
          }),
        });
        const body = (await created.json()) as { error?: string; order?: { id?: string } };
        if (!created.ok || !body.order?.id) throw new Error(body.error || "Rift did not open the order.");
        localStorage.setItem(
          `ff:rift:${body.order.id}`,
          JSON.stringify({ snapshotToken: route.snapshotToken, thresholdPct: threshold }),
        );
        router.push(`/order/${body.order.id}`);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Buy failed");
    } finally {
      setBusy(false);
    }
  }

  async function saveAndOpenReceipt(snapshotToken: string, extra: { signature?: string; actualOutHuman?: number }) {
    const response = await fetch("/api/receipts", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ snapshotToken, thresholdPct: threshold, ...extra }),
    });
    const body = (await response.json()) as { receipt?: { id: string }; token?: string; error?: string };
    if (!response.ok || !body.receipt || !body.token) throw new Error(body.error || "Could not save the receipt.");
    const stored = JSON.parse(localStorage.getItem("ff:receipts") || "[]") as unknown[];
    stored.unshift(body.receipt);
    localStorage.setItem("ff:receipts", JSON.stringify(stored.slice(0, 20)));
    router.push(`/receipt/${body.receipt.id}?t=${encodeURIComponent(body.token)}`);
  }

  if (!version) {
    return <p className="text-mute">There is no Solana version to buy.</p>;
  }

  const recommendation =
    [...cards]
      .filter((card) => card.route.available && !card.route.anomalous)
      .sort((a, b) => {
        const aBlock = a.verdict.level === "BLOCK" ? 1 : 0;
        const bBlock = b.verdict.level === "BLOCK" ? 1 : 0;
        if (aBlock !== bBlock) return aBlock - bBlock;
        return (a.route.deviation ?? 9) - (b.route.deviation ?? 9);
      })[0] ?? cards.find((card) => card.route.anomalous) ?? null;
  const shown = recommendation ?? selectedCard;
  const panelVerdict = shown?.route.available ? shown.verdict : null;
  const meterDeviation = shown?.route.deviation ?? null;

  return (
    <div>
      <Link href={`/asset/${asset.rwaId}`} className="text-sm text-mute hover:text-paper">
        ← {asset.symbol}
      </Link>
      <div className="mt-2 flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-4xl">Buy {version.symbol.toUpperCase()}</h1>
          <p className="text-mute">{version.issuerName}</p>
        </div>
        <div className="text-right">
          <p className="text-xs uppercase tracking-widest text-mute">{phaseLabel(phase.phase)}</p>
          <p className="num font-display text-3xl">{ref.value != null ? formatUsd(ref.value) : "no ref."}</p>
          <p className="text-sm text-mute">
            {ref.sourceLabel}
            {ref.timestamp ? ` · ${formatClock(ref.timestamp)} · ${formatAge(ref.timestamp, now)}` : ""}
          </p>
        </div>
      </div>

      {(asset.recorded || routes?.recorded || ref.recorded) && (
        <p className="mt-4 rounded-2xl border border-amber/40 bg-amber/10 px-4 py-3 text-sm text-amber">
          Some figures on this screen are a recorded sample. The label stays visible on purpose: it is an old sample, not a made-up quote.
        </p>
      )}

      <div className="mt-6 flex flex-wrap gap-2">
        {asset.versions.map((item) => (
          <button
            key={item.mint}
            type="button"
            onClick={() => setMint(item.mint)}
            className={`rounded-full border px-3 py-1.5 text-sm ${item.mint === version.mint ? "border-lime bg-lime text-ink" : "border-line"}`}
          >
            {item.symbol.toUpperCase()}
            <span className="ml-1 opacity-70"> · {item.issuerName}</span>
          </button>
        ))}
      </div>

      <div className="mt-6 grid gap-4 lg:grid-cols-[280px_1fr]">
        <section className="space-y-4 rounded-3xl border border-line bg-panel p-4">
          <label className="block text-sm">
            Amount
            <input
              inputMode="decimal"
              value={amount}
              onChange={(event) => setAmount(event.target.value)}
              className="num mt-1 w-full rounded-xl border border-line bg-ink px-3 py-3 text-2xl outline-none focus:border-lime"
            />
          </label>
          <p className="text-sm text-mute">
            {routes ? `≈ ${formatUsd(routes.amountUsd)} · 1 USDT = ${formatLocal(routes.fx.brl, "BRL")}` : "Converted with CoinGecko"}
          </p>
          <div>
            <p className="text-sm">Pay with</p>
            <div className="mt-2 flex flex-col gap-2">
              {ORIGINS.map((origin) => (
                <button
                  key={origin.id}
                  type="button"
                  onClick={() => setOriginId(origin.id)}
                  className={`rounded-xl border px-3 py-2 text-left text-sm ${originId === origin.id ? "border-lime" : "border-line"}`}
                >
                  {origin.label}
                </button>
              ))}
            </div>
          </div>
          <label className="block text-sm">
            Guard limit: {threshold.toLocaleString("en-US", { minimumFractionDigits: 1 })}%
            <input
              type="range"
              min={0.1}
              max={5}
              step={0.1}
              value={threshold}
              onChange={(event) => setThreshold(Number(event.target.value))}
              className="mt-2 w-full"
            />
          </label>
          <p className="text-xs text-mute">Raising the limit allows more expensive routes and is written on the receipt. There is no hidden override.</p>
        </section>

        <div className="space-y-4">
          {panelVerdict && !shown ? (
            <section className={`rounded-3xl border p-4 ${TONE[panelVerdict.level]}`}>
              <p className="text-xs uppercase tracking-[0.2em]">Guard</p>
              <h2 className="font-display text-4xl">{verdictHeadline(panelVerdict.level)}</h2>
              {panelVerdict.reasons.length === 0 ? (
                <p className="mt-2 text-sm text-paper">Deviation is inside half the limit, the pool is usable, and the reference is accepted.</p>
              ) : (
                <ul className="mt-2 space-y-1 text-sm text-paper">
                  {panelVerdict.reasons.map((reason) => (
                    <li key={`${reason.code}-${reason.level}`}>{reason.message}</li>
                  ))}
                </ul>
              )}
            </section>
          ) : null}

          {best && passing && best.verdict.level === "BLOCK" && passing.route.provider !== best.route.provider ? (
            <button
              type="button"
              onClick={() => setSelected(passing.route.provider)}
              className="w-full rounded-2xl border border-mint/40 bg-mint/10 px-4 py-3 text-left text-sm"
            >
              The cheapest route is blocked. The one that passes is {passing.route.label} ({passing.route.deviation != null ? formatPct(passing.route.deviation) : "no deviation"}).
            </button>
          ) : null}

          <p className="text-sm text-mute">
            {ORIGINS.find((item) => item.id === originId)?.chain === "solana"
              ? "The first two cards both start on Solana. Rift is not bridging funds in from another chain here. It may still use Jupiter for the Solana leg."
              : "The first card is the price if the USDC were already on Solana, via Jupiter. The second brings the money in from another chain via Rift. On a healthy quote the gap is mostly that cost — Rift can use Jupiter only on the last leg."}
          </p>
          {loading ? <p className="text-sm text-mute">Quoting Solana locally and the cross-chain arrival…</p> : null}
          {notice ? <p className="text-sm text-amber">{notice}</p> : null}
          {error ? (
            <p className="rounded-2xl border border-coral/40 bg-coral/10 px-4 py-3 text-sm text-coral">
              {error}{" "}
              {!wallet.connected ? <span>Use Connect Phantom in the header.</span> : null}
            </p>
          ) : null}

          {shown?.route.available ? (
            <Recommendation
              route={shown.route}
              verdict={shown.verdict}
              threshold={threshold}
              deviation={meterDeviation}
              currency={currency}
              fx={routes?.fx ?? { brl: 0, mxn: 0 }}
              busy={busy}
              connected={Boolean(wallet.connected)}
              onBuy={() => void buy(shown.route, shown.verdict)}
            />
          ) : null}
          <button type="button" onClick={() => setCompare((value) => !value)} className="text-sm text-lime underline">
            {compare ? "Hide the other routes" : "Compare all routes"}
          </button>
          {compare ? <div className="grid gap-3 xl:grid-cols-3">
            {cards.map(({ route, verdict }) => {
              const fx = routes?.fx ?? { brl: 0, mxn: 0 };
              const local = route.effUsd != null ? usdToLocal(route.effUsd, currency === "USD" ? "BRL" : currency, fx) : null;
              const active = selectedCard?.route.provider === route.provider;
              return (
                <article
                  key={route.provider}
                  className={`flex flex-col rounded-3xl border bg-panel p-4 ${active ? "border-lime" : "border-line"}`}
                >
                  <button type="button" onClick={() => setSelected(route.provider)} className="text-left">
                    <p className="text-xs uppercase tracking-widest text-mute">{route.label}</p>
                    <p className="mt-1 text-sm text-mute">{route.detail}</p>
                    {route.anomalous ? (
                      <p className="mt-3 font-display text-3xl leading-tight text-coral">Anomalous quote, blocked</p>
                    ) : route.available && route.deviation != null ? (
                      <p className={`num mt-3 font-display text-4xl ${verdict.level === "BLOCK" ? "text-coral" : verdict.level === "WARN" ? "text-amber" : "text-mint"}`}>
                        {formatPct(route.deviation)}
                      </p>
                    ) : (
                      <p className="mt-3 font-display text-3xl text-mute">No route</p>
                    )}
                    <p className="text-sm text-mute">{route.anomalous ? route.anomalousReason : "all-in cost vs fair price"}</p>
                  </button>
                  {route.available ? (
                    <dl className="mt-3 space-y-1 text-sm">
                      <div className="flex justify-between gap-3">
                        <dt className="text-mute">Share-equivalents</dt>
                        <dd className="num">{route.sharesOut != null ? formatShares(route.sharesOut) : "—"}</dd>
                      </div>
                      <div className="flex justify-between gap-3">
                        <dt className="text-mute">Effective</dt>
                        <dd className="num text-right">
                          {route.effUsd != null ? formatUsd(route.effUsd) : "—"}
                          {local != null ? <span className="block text-mute">{formatLocal(local, currency === "USD" ? "BRL" : currency)}</span> : null}
                        </dd>
                      </div>
                      <div className="flex justify-between gap-3">
                        <dt className="text-mute">You pay</dt>
                        <dd className="num text-right">
                          {formatUsd(route.amountInUsd)}
                          <span className="block text-mute">{route.amountInHuman} {route.inputSymbol}</span>
                        </dd>
                      </div>
                      {route.premium != null ? (
                        <div className="flex justify-between gap-3">
                          <dt className="text-mute">Token premium</dt>
                          <dd className="num">{formatPct(route.premium)}</dd>
                        </div>
                      ) : null}
                      {route.routeCost != null ? (
                        <div className="flex justify-between gap-3">
                          <dt className="text-mute">Route cost</dt>
                          <dd className="num">{formatPct(route.routeCost)}</dd>
                        </div>
                      ) : null}
                      {route.feeBps != null ? (
                        <div className="flex justify-between gap-3">
                          <dt className="text-mute">Platform fee</dt>
                          <dd className="num">{route.feeBps} bps{route.feeUsd != null ? ` · ${formatUsd(route.feeUsd)}` : ""}</dd>
                        </div>
                      ) : null}
                      {route.priceImpactPct != null ? (
                        <div className="flex justify-between gap-3">
                          <dt className="text-mute">Impact</dt>
                          <dd className="num">{route.priceImpactPct.toLocaleString("pt-BR", { maximumFractionDigits: 3 })}%</dd>
                        </div>
                      ) : null}
                      {route.executionCostUsd != null ? (
                        <div className="flex justify-between gap-3">
                          <dt className="text-mute">Execution cost</dt>
                          <dd className="num">{formatUsd(route.executionCostUsd)}</dd>
                        </div>
                      ) : null}
                      <div className="flex justify-between gap-3">
                        <dt className="text-mute">Time</dt>
                        <dd>{route.etaLabel}</dd>
                      </div>
                      <div className="flex justify-between gap-3">
                        <dt className="text-mute">Valid for</dt>
                        <dd className="num">{route.expiresAt ? `${Math.max(0, Math.round((route.expiresAt - now) / 1000))} s` : "—"}</dd>
                      </div>
                    </dl>
                  ) : (
                    <p className="mt-3 text-sm text-mute">{route.unavailableReason}</p>
                  )}
                  {route.recorded ? <p className="mt-2 text-xs text-amber">Recorded sample</p> : null}
                  {route.venues.length > 0 ? <p className="mt-2 text-xs text-mute">{route.venues.join(" → ")}</p> : null}
                  <button
                    type="button"
                    disabled={!route.available || !route.executable || route.anomalous || verdict.level === "BLOCK" || busy}
                    onClick={() => void buy(route, verdict)}
                    className="mt-4 rounded-full bg-lime px-4 py-2 font-semibold text-ink disabled:cursor-not-allowed disabled:bg-white/10 disabled:text-mute"
                  >
                    {!route.available
                      ? "No route"
                      : route.anomalous
                        ? "Anomalous quote, blocked"
                      : !route.executable
                        ? "Comparison only"
                        : verdict.level === "BLOCK"
                          ? "Blocked"
                          : busy
                            ? "Signing…"
                            : route.provider === "jupiter"
                              ? "Sign in Phantom"
                              : "Open Rift order"}
                  </button>
                </article>
              );
            })}
          </div> : null}
          <p className="text-xs text-mute">
            <a className="underline decoration-lime/50" href="https://www.coingecko.com/en/api">Data by CoinGecko API</a>
            {version.pool.source === "geckoterminal" || version.pool.source === "recorded" ? " · Powered by GeckoTerminal" : ""}. A Rift quote is indicative and has no slippage cap.
          </p>
        </div>
      </div>
    </div>
  );
}
