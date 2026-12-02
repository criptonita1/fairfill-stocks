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
import type { AssetView, GuardVerdict, RouteCard, RoutesResponse } from "@/lib/types";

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
          if (!response.ok) throw new Error(body.error || "Falha na cotação");
          setRoutes(body);
          setError(null);
          if (refreshTick > 0) setNotice("Cotação atualizada.");
          setSelected((current) => (body.routes.some((route) => route.provider === current) ? current : body.routes[0]?.provider ?? current));
        })
        .catch((err: unknown) => {
          setError(err instanceof Error ? err.message : "Falha na cotação");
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
      setError("Conecte a Phantom para comprar. A cotação continua visível sem carteira.");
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
          throw new Error(orderBody.error || "O servidor não entregou a transação.");
        }
        const tx = VersionedTransaction.deserialize(bytesFromBase64(orderBody.transaction));
        if (!wallet.signTransaction) throw new Error("Esta carteira não assina a transação.");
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
          throw new Error(result.error || `Jupiter recusou a execução${result.code ? ` (${result.code})` : ""}. Você pode cotar de novo.`);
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
        if (!created.ok || !body.order?.id) throw new Error(body.error || "A Rift não abriu a ordem.");
        localStorage.setItem(
          `ff:rift:${body.order.id}`,
          JSON.stringify({ snapshotToken: route.snapshotToken, thresholdPct: threshold }),
        );
        router.push(`/order/${body.order.id}`);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Falha na compra");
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
    if (!response.ok || !body.receipt || !body.token) throw new Error(body.error || "Não foi possível gravar o recibo.");
    const stored = JSON.parse(localStorage.getItem("ff:receipts") || "[]") as unknown[];
    stored.unshift(body.receipt);
    localStorage.setItem("ff:receipts", JSON.stringify(stored.slice(0, 20)));
    router.push(`/receipt/${body.receipt.id}?t=${encodeURIComponent(body.token)}`);
  }

  if (!version) {
    return <p className="text-mute">Não há versão Solana para comprar.</p>;
  }

  const panelVerdict = selectedCard?.route.available ? selectedCard.verdict : null;

  return (
    <div>
      <Link href={`/asset/${asset.rwaId}`} className="text-sm text-mute hover:text-paper">
        ← {asset.symbol}
      </Link>
      <div className="mt-2 flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-4xl">Comprar {version.symbol.toUpperCase()}</h1>
          <p className="text-mute">{version.issuerName}</p>
        </div>
        <div className="text-right">
          <p className="text-xs uppercase tracking-widest text-mute">{phaseLabel(phase.phase)}</p>
          <p className="num font-display text-3xl">{ref.value != null ? formatUsd(ref.value) : "sem ref."}</p>
          <p className="text-sm text-mute">
            {ref.sourceLabel}
            {ref.timestamp ? ` · ${formatClock(ref.timestamp)} · ${formatAge(ref.timestamp, now)}` : ""}
          </p>
        </div>
      </div>

      {(asset.recorded || routes?.recorded || ref.recorded) && (
        <p className="mt-4 rounded-2xl border border-amber/40 bg-amber/10 px-4 py-3 text-sm text-amber">
          Há dado gravado nesta tela. O rótulo fica visível de propósito: não é uma cotação fabricada, é uma amostra antiga.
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
            <span className="ml-1 opacity-70">{item.issuerName}</span>
          </button>
        ))}
      </div>

      <div className="mt-6 grid gap-4 lg:grid-cols-[280px_1fr]">
        <section className="space-y-4 rounded-3xl border border-line bg-panel p-4">
          <label className="block text-sm">
            Valor
            <input
              inputMode="decimal"
              value={amount}
              onChange={(event) => setAmount(event.target.value)}
              className="num mt-1 w-full rounded-xl border border-line bg-ink px-3 py-3 text-2xl outline-none focus:border-lime"
            />
          </label>
          <p className="text-sm text-mute">
            {routes ? `≈ ${formatUsd(routes.amountUsd)} · 1 USDT = ${formatLocal(routes.fx.brl, "BRL")}` : "Convertido pela CoinGecko"}
          </p>
          <div>
            <p className="text-sm">Pagar com</p>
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
            Limiar do guard: {threshold.toLocaleString("pt-BR", { minimumFractionDigits: 1 })}%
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
          <p className="text-xs text-mute">Subir o limite libera rotas mais caras e fica registrado no recibo. Não há um “ignorar” escondido.</p>
        </section>

        <div className="space-y-4">
          {panelVerdict ? (
            <section className={`rounded-3xl border p-4 ${TONE[panelVerdict.level]}`}>
              <p className="text-xs uppercase tracking-[0.2em]">Guard</p>
              <h2 className="font-display text-4xl">{verdictHeadline(panelVerdict.level)}</h2>
              {panelVerdict.reasons.length === 0 ? (
                <p className="mt-2 text-sm text-paper">Desvio dentro da metade do limite, pool utilizável, referência aceita.</p>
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
              A rota mais barata está bloqueada. A alternativa que passa é {passing.route.label} ({passing.route.deviation != null ? formatPct(passing.route.deviation) : "sem desvio"}).
            </button>
          ) : null}

          <p className="text-sm text-mute">
            {ORIGINS.find((item) => item.id === originId)?.chain === "solana"
              ? "As duas primeiras cartas partem da Solana. A Rift, neste caso, não está trazendo fundos de outra rede. Na perna Solana ela pode usar o próprio Jupiter."
              : "A primeira carta é o preço se o USDC já estivesse na Solana, via Jupiter. A segunda traz o dinheiro de outra rede via Rift. Numa cotação saudável, a diferença é sobretudo esse custo — a Rift pode usar o Jupiter só na última perna."}
          </p>
          {loading ? <p className="text-sm text-mute">Cotando a Solana local e a vinda de outra rede…</p> : null}
          {notice ? <p className="text-sm text-amber">{notice}</p> : null}
          {error ? (
            <p className="rounded-2xl border border-coral/40 bg-coral/10 px-4 py-3 text-sm text-coral">
              {error}{" "}
              {!wallet.connected ? <span>Use Conectar Phantom no topo.</span> : null}
            </p>
          ) : null}

          <div className="grid gap-3 xl:grid-cols-3">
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
                      <p className="mt-3 font-display text-3xl leading-tight text-coral">Cotação anômala, bloqueada</p>
                    ) : route.available && route.deviation != null ? (
                      <p className={`num mt-3 font-display text-4xl ${verdict.level === "BLOCK" ? "text-coral" : verdict.level === "WARN" ? "text-amber" : "text-mint"}`}>
                        {formatPct(route.deviation)}
                      </p>
                    ) : (
                      <p className="mt-3 font-display text-3xl text-mute">Sem rota</p>
                    )}
                    <p className="text-sm text-mute">{route.anomalous ? route.anomalousReason : "custo total vs. preço justo"}</p>
                  </button>
                  {route.available ? (
                    <dl className="mt-3 space-y-1 text-sm">
                      <div className="flex justify-between gap-3">
                        <dt className="text-mute">Ações equivalentes</dt>
                        <dd className="num">{route.sharesOut != null ? formatShares(route.sharesOut) : "—"}</dd>
                      </div>
                      <div className="flex justify-between gap-3">
                        <dt className="text-mute">Efetivo</dt>
                        <dd className="num text-right">
                          {route.effUsd != null ? formatUsd(route.effUsd) : "—"}
                          {local != null ? <span className="block text-mute">{formatLocal(local, currency === "USD" ? "BRL" : currency)}</span> : null}
                        </dd>
                      </div>
                      <div className="flex justify-between gap-3">
                        <dt className="text-mute">Pago</dt>
                        <dd className="num">{formatUsd(route.amountInUsd)} em {route.amountInHuman} {route.inputSymbol}</dd>
                      </div>
                      {route.premium != null ? (
                        <div className="flex justify-between gap-3">
                          <dt className="text-mute">Prêmio do token</dt>
                          <dd className="num">{formatPct(route.premium)}</dd>
                        </div>
                      ) : null}
                      {route.routeCost != null ? (
                        <div className="flex justify-between gap-3">
                          <dt className="text-mute">Custo da rota</dt>
                          <dd className="num">{formatPct(route.routeCost)}</dd>
                        </div>
                      ) : null}
                      {route.feeBps != null ? (
                        <div className="flex justify-between gap-3">
                          <dt className="text-mute">Taxa da plataforma</dt>
                          <dd className="num">{route.feeBps} bps{route.feeUsd != null ? ` · ${formatUsd(route.feeUsd)}` : ""}</dd>
                        </div>
                      ) : null}
                      {route.priceImpactPct != null ? (
                        <div className="flex justify-between gap-3">
                          <dt className="text-mute">Impacto</dt>
                          <dd className="num">{route.priceImpactPct.toLocaleString("pt-BR", { maximumFractionDigits: 3 })}%</dd>
                        </div>
                      ) : null}
                      {route.executionCostUsd != null ? (
                        <div className="flex justify-between gap-3">
                          <dt className="text-mute">Custo de execução</dt>
                          <dd className="num">{formatUsd(route.executionCostUsd)}</dd>
                        </div>
                      ) : null}
                      <div className="flex justify-between gap-3">
                        <dt className="text-mute">Tempo</dt>
                        <dd>{route.etaLabel}</dd>
                      </div>
                      <div className="flex justify-between gap-3">
                        <dt className="text-mute">Válida por</dt>
                        <dd className="num">{route.expiresAt ? `${Math.max(0, Math.round((route.expiresAt - now) / 1000))} s` : "—"}</dd>
                      </div>
                    </dl>
                  ) : (
                    <p className="mt-3 text-sm text-mute">{route.unavailableReason}</p>
                  )}
                  {route.recorded ? <p className="mt-2 text-xs text-amber">Amostra gravada</p> : null}
                  {route.venues.length > 0 ? <p className="mt-2 text-xs text-mute">{route.venues.join(" → ")}</p> : null}
                  <button
                    type="button"
                    disabled={!route.available || !route.executable || route.anomalous || verdict.level === "BLOCK" || busy}
                    onClick={() => void buy(route, verdict)}
                    className="mt-4 rounded-full bg-lime px-4 py-2 font-semibold text-ink disabled:cursor-not-allowed disabled:bg-white/10 disabled:text-mute"
                  >
                    {!route.available
                      ? "Sem rota"
                      : route.anomalous
                        ? "Cotação anômala, bloqueada"
                      : !route.executable
                        ? "Só comparação"
                        : verdict.level === "BLOCK"
                          ? "Bloqueado"
                          : busy
                            ? "Assinando…"
                            : route.provider === "jupiter"
                              ? "Assinar na Phantom"
                              : "Abrir ordem Rift"}
                  </button>
                </article>
              );
            })}
          </div>
          <p className="text-xs text-mute">
            <a className="underline decoration-lime/50" href="https://www.coingecko.com/en/api">Data by CoinGecko API</a>
            {version.pool.source === "geckoterminal" || version.pool.source === "recorded" ? " · Powered by GeckoTerminal" : ""}. A cotação da Rift é indicativa e não tem teto de slippage.
          </p>
        </div>
      </div>
    </div>
  );
}
