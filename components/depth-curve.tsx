"use client";

import { useEffect, useState } from "react";
import { formatPct, formatUsd } from "@/lib/format";

type Point = {
  usd: number;
  available: boolean;
  reason?: string;
  shares?: number;
  effective?: number | null;
  deviation?: number | null;
  impact?: number | null;
  feeBps?: number | null;
};

export function DepthCurve({ rwaId, mint }: { rwaId: string; mint: string }) {
  const [points, setPoints] = useState<Point[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    void fetch(`/api/asset/${rwaId}/depth?mint=${encodeURIComponent(mint)}`)
      .then(async (response) => {
        const body = (await response.json()) as { points?: Point[]; error?: string };
        if (!response.ok) throw new Error(body.error || "Depth failed");
        setPoints(body.points ?? []);
      })
      .catch((err: unknown) => setError(err instanceof Error ? err.message : "Depth failed"));
  }, [rwaId, mint]);

  return (
    <section className="rounded-3xl border border-line bg-panel p-4">
      <h2 className="font-display text-2xl">What size does to the price</h2>
      <p className="text-sm text-mute">Real Jupiter quotes for USDC already on Solana. $10k can move a thin pool; that is the point.</p>
      {error ? <p className="mt-3 text-sm text-coral">{error}</p> : null}
      {!points && !error ? <p className="mt-3 text-sm text-mute">Asking Jupiter for $100, $1k, and $10k…</p> : null}
      <div className="mt-4 grid gap-3 sm:grid-cols-3">
        {(points ?? []).map((point) => (
          <div key={point.usd} className="rounded-2xl border border-white/10 p-3">
            <p className="text-xs uppercase tracking-widest text-mute">{formatUsd(point.usd, 0)}</p>
            {point.available && point.deviation != null ? (
              <>
                <p className={`num font-display text-3xl ${point.deviation > 0.01 ? "text-coral" : "text-lime"}`}>{formatPct(point.deviation)}</p>
                <p className="text-sm text-mute">{point.effective != null ? `${formatUsd(point.effective)} effective` : ""}</p>
                <p className="text-xs text-mute">
                  {point.impact != null ? `Impact ${point.impact.toFixed(3)}%` : ""}
                  {point.feeBps != null ? ` · fee ${point.feeBps} bps` : ""}
                </p>
              </>
            ) : (
              <p className="mt-2 text-sm text-mute">{point.reason || "No route"}</p>
            )}
          </div>
        ))}
      </div>
    </section>
  );
}
