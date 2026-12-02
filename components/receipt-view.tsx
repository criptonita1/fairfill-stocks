"use client";

import { formatLocal, formatPct, formatShares, formatUsd, phaseLabel } from "@/lib/format";
import type { Receipt } from "@/lib/types";
import { useState } from "react";

export function ReceiptView({ receipt }: { receipt: Receipt }) {
  const [copied, setCopied] = useState(false);
  const summary = [
    `FairFill · ${receipt.assetSymbol} ${receipt.versionSymbol}`,
    `${receipt.providerLabel} · ${receipt.originLabel}`,
    `Paid ${receipt.amountInHuman} ${receipt.inputSymbol} (${formatUsd(receipt.paidUsd)} · ${formatLocal(receipt.paidLocal, receipt.localCurrency)})`,
    `Share-equivalents ${formatShares(receipt.sharesOut)} · M ${receipt.multiplier}`,
    `Effective ${formatUsd(receipt.effUsd)} vs ref ${formatUsd(receipt.refUsd)} (${receipt.refSource}, ${receipt.refClock})`,
    `Deviation ${formatPct(receipt.deviation)} · guard ${receipt.verdict} @ ${receipt.thresholdPct}%`,
    receipt.signature ? `Solana ${receipt.signature}` : null,
    receipt.riftOrderId ? `Rift ${receipt.riftOrderId} ${receipt.riftStatus ?? ""}` : null,
    receipt.disclaimer,
  ]
    .filter(Boolean)
    .join("\n");

  return (
    <article className="mx-auto max-w-2xl rounded-[28px] border border-line bg-panel p-6 shadow-card">
      <p className="text-xs uppercase tracking-[0.22em] text-lime">Receipt</p>
      <h1 className="mt-2 font-display text-4xl">
        {receipt.assetSymbol} · {formatPct(receipt.deviation)} vs fair
      </h1>
      <p className="mt-1 text-mute">
        {new Date(receipt.createdAt).toLocaleString("en-US", { timeZone: "America/New_York", dateStyle: "medium", timeStyle: "short" })} ET
      </p>
      {receipt.recorded ? <p className="mt-3 text-sm text-amber">The reference quote was marked as a recorded sample.</p> : null}
      <dl className="mt-6 grid gap-3 text-sm">
        <Field label="Version" value={`${receipt.versionSymbol.toUpperCase()} · ${receipt.issuer}`} />
        <Field label="Mint" value={receipt.mint} mono />
        <Field label="Route" value={`${receipt.providerLabel} · ${receipt.originLabel}`} />
        <Field
          label="Paid"
          value={
            receipt.localCurrency === "USD"
              ? `${formatUsd(receipt.paidUsd)} · ${receipt.amountInHuman} ${receipt.inputSymbol}`
              : `${formatUsd(receipt.paidUsd)} · ${formatLocal(receipt.paidLocal, receipt.localCurrency)} · ${receipt.amountInHuman} ${receipt.inputSymbol}`
          }
        />
        <Field label="Share-equivalents" value={`${formatShares(receipt.sharesOut)} (M ${receipt.multiplier})`} />
        <Field label="Effective price" value={formatUsd(receipt.effUsd)} />
        <Field label="Reference" value={`${formatUsd(receipt.refUsd)} · ${receipt.refSource} · ${receipt.refClock} · ${phaseLabel(receipt.phase)}`} />
        <Field label="Deviation" value={formatPct(receipt.deviation)} />
        <Field label="Token premium" value={receipt.premium == null ? "—" : formatPct(receipt.premium)} />
        <Field label="Route cost" value={receipt.routeCost == null ? "—" : formatPct(receipt.routeCost)} />
        <Field label="Guard" value={`${receipt.verdict} · limit ${receipt.thresholdPct.toLocaleString("en-US")}%`} />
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
        {receipt.depositTx ? <p className="break-all text-mute">Deposit {receipt.depositTx}</p> : null}
        {receipt.payoutTx ? (
          <p>
            Payout ·{" "}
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
        {copied ? "Summary copied" : "Copy summary"}
      </button>
      <button
        type="button"
        className="ml-2 mt-6 rounded-full border border-lime px-4 py-2 text-sm text-lime"
        onClick={() => {
          const url = window.location.href;
          if (navigator.share) void navigator.share({ title: "FairFill receipt", url });
          else void navigator.clipboard.writeText(url);
        }}
      >
        Share link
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
      <dd className={mono ? "break-all font-mono text-xs" : "break-words"}>{value}</dd>
    </div>
  );
}
