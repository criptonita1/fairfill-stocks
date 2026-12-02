"use client";

import { formatLocal, formatPct, formatShares, formatUsd, phaseLabel } from "@/lib/format";
import type { Receipt } from "@/lib/types";
import { useState } from "react";

export function ReceiptView({ receipt }: { receipt: Receipt }) {
  const [copied, setCopied] = useState(false);
  const summary = [
    `FairFill · ${receipt.assetSymbol} ${receipt.versionSymbol}`,
    `${receipt.providerLabel} · ${receipt.originLabel}`,
    `Pago ${receipt.amountInHuman} ${receipt.inputSymbol} (${formatUsd(receipt.paidUsd)} · ${formatLocal(receipt.paidLocal, receipt.localCurrency)})`,
    `Ações equivalentes ${formatShares(receipt.sharesOut)} · M ${receipt.multiplier}`,
    `Efetivo ${formatUsd(receipt.effUsd)} vs. ref ${formatUsd(receipt.refUsd)} (${receipt.refSource}, ${receipt.refClock})`,
    `Desvio ${formatPct(receipt.deviation)} · guard ${receipt.verdict} @ ${receipt.thresholdPct}%`,
    receipt.signature ? `Solana ${receipt.signature}` : null,
    receipt.riftOrderId ? `Rift ${receipt.riftOrderId} ${receipt.riftStatus ?? ""}` : null,
    receipt.disclaimer,
  ]
    .filter(Boolean)
    .join("\n");

  return (
    <article className="mx-auto max-w-2xl rounded-[28px] border border-line bg-panel p-6 shadow-card">
      <p className="text-xs uppercase tracking-[0.22em] text-lime">Recibo</p>
      <h1 className="mt-2 font-display text-4xl">
        {receipt.assetSymbol} · {formatPct(receipt.deviation)} vs. justo
      </h1>
      <p className="mt-1 text-mute">
        {new Date(receipt.createdAt).toLocaleString("pt-BR", { timeZone: "America/Sao_Paulo" })} BRT ·{" "}
        {new Date(receipt.createdAt).toISOString()} 
      </p>
      {receipt.recorded ? <p className="mt-3 text-sm text-amber">A cotação de referência estava marcada como amostra gravada.</p> : null}
      <dl className="mt-6 grid gap-3 text-sm sm:grid-cols-2">
        <Field label="Versão" value={`${receipt.versionSymbol} · ${receipt.issuer}`} />
        <Field label="Mint" value={receipt.mint} mono />
        <Field label="Rota" value={`${receipt.providerLabel} · ${receipt.originLabel}`} />
        <Field label="Pago" value={`${receipt.amountInHuman} ${receipt.inputSymbol} · ${formatUsd(receipt.paidUsd)} · ${formatLocal(receipt.paidLocal, receipt.localCurrency)}`} />
        <Field label="Ações equivalentes" value={`${formatShares(receipt.sharesOut)} (M ${receipt.multiplier})`} />
        <Field label="Preço efetivo" value={formatUsd(receipt.effUsd)} />
        <Field label="Referência" value={`${formatUsd(receipt.refUsd)} · ${receipt.refSource} · ${receipt.refClock} · ${phaseLabel(receipt.phase)}`} />
        <Field label="Desvio" value={formatPct(receipt.deviation)} />
        <Field label="Prêmio do token" value={receipt.premium == null ? "—" : formatPct(receipt.premium)} />
        <Field label="Custo da rota" value={receipt.routeCost == null ? "—" : formatPct(receipt.routeCost)} />
        <Field label="Guard" value={`${receipt.verdict} · limite ${receipt.thresholdPct.toLocaleString("pt-BR")}%`} />
      </dl>
      {receipt.reasons.length > 0 ? (
        <ul className="mt-4 list-disc space-y-1 pl-5 text-sm text-mute">
          {receipt.reasons.map((reason) => (
            <li key={reason}>{reason}</li>
          ))}
        </ul>
      ) : null}
      <div className="mt-4 space-y-1 text-sm">
        {receipt.signature ? (
          <p>
            Jupiter ·{" "}
            <a className="break-all text-lime underline" href={`https://solscan.io/tx/${receipt.signature}`}>
              {receipt.signature}
            </a>
          </p>
        ) : null}
        {receipt.riftOrderId ? <p>Rift · {receipt.riftOrderId} · {receipt.riftStatus}</p> : null}
        {receipt.depositTx ? <p className="break-all text-mute">Depósito {receipt.depositTx}</p> : null}
        {receipt.payoutTx ? (
          <p>
            Entrega ·{" "}
            <a className="break-all text-lime underline" href={`https://solscan.io/tx/${receipt.payoutTx}`}>
              {receipt.payoutTx}
            </a>
          </p>
        ) : null}
      </div>
      <button
        type="button"
        onClick={() => {
          void navigator.clipboard.writeText(summary).then(() => setCopied(true));
        }}
        className="mt-6 rounded-full bg-lime px-4 py-2 font-semibold text-ink"
      >
        {copied ? "Resumo copiado" : "Copiar resumo"}
      </button>
      <p className="mt-4 text-xs text-mute">{receipt.disclaimer}</p>
      <p className="text-xs text-mute">
        <a className="underline" href="https://www.coingecko.com/en/api">
          Data by CoinGecko API
        </a>
      </p>
    </article>
  );
}

function Field({ label, value, mono = false }: { label: string; value: string; mono?: boolean }) {
  return (
    <div>
      <dt className="text-mute">{label}</dt>
      <dd className={mono ? "break-all text-xs" : ""}>{value}</dd>
    </div>
  );
}
