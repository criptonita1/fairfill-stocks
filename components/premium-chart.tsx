"use client";

import { useEffect, useState } from "react";
import { formatUsd } from "@/lib/format";

type Candle = { t: number; c: number };
type History = {
  candles: Candle[];
  refPrice: number | null;
  refLabel: string;
  source: string;
  error?: string;
};

export function PremiumChart({ rwaId, mint, ticker }: { rwaId: string; mint: string; ticker: string }) {
  const [data, setData] = useState<History | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    void fetch(`/api/asset/${rwaId}/history?mint=${encodeURIComponent(mint)}&ticker=${encodeURIComponent(ticker)}`)
      .then(async (response) => {
        const body = (await response.json()) as History;
        if (!response.ok) throw new Error(body.error || "Chart failed");
        setData(body);
      })
      .catch((err: unknown) => setError(err instanceof Error ? err.message : "Chart failed"));
  }, [rwaId, mint, ticker]);

  const candles = data?.candles ?? [];
  const closes = candles.map((candle) => candle.c);
  const ref = data?.refPrice ?? null;
  const values = ref != null ? [...closes, ref] : closes;
  const min = values.length ? Math.min(...values) : 0;
  const max = values.length ? Math.max(...values) : 1;
  const span = max - min || 1;
  const width = 640;
  const height = 180;
  const path = closes
    .map((close, index) => {
      const x = closes.length === 1 ? width / 2 : (index / (closes.length - 1)) * width;
      const y = height - ((close - min) / span) * (height - 16) - 8;
      return `${index === 0 ? "M" : "L"}${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(" ");
  const refY = ref != null ? height - ((ref - min) / span) * (height - 16) - 8 : null;

  return (
    <section className="rounded-3xl border border-line bg-panel p-4">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="font-display text-2xl">Premium history</h2>
        <p className="text-xs text-mute">
          Token pool close, last 24h
          {data?.source === "geckoterminal" ? " · Powered by GeckoTerminal" : ""}
          {data?.source === "coingecko" ? " · CoinGecko onchain" : ""}
        </p>
      </div>
      {error ? <p className="mt-3 text-sm text-coral">{error}</p> : null}
      {!data && !error ? <p className="mt-3 text-sm text-mute">Drawing the last day…</p> : null}
      {candles.length > 1 ? (
        <svg viewBox={`0 0 ${width} ${height}`} className="mt-3 h-44 w-full" role="img" aria-label="Token price versus the stock reference">
          {refY != null ? <line x1="0" x2={width} y1={refY} y2={refY} stroke="#93a396" strokeDasharray="4 4" /> : null}
          <path d={path} fill="none" stroke="#dff56a" strokeWidth="2.5" />
        </svg>
      ) : data ? (
        <p className="mt-3 text-sm text-mute">No hourly candles for this pool yet.</p>
      ) : null}
      <p className="mt-2 text-xs text-mute">
        Dashed line is {data?.refLabel ?? "the stock reference"}
        {ref != null ? ` at ${formatUsd(ref)}` : ""}. It is one print, not a replay of the cash session.
      </p>
    </section>
  );
}
