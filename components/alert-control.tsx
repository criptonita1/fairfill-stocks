"use client";

import { useEffect, useState } from "react";
import { alertHit, readAlerts, writeAlerts } from "@/lib/alerts";
import { formatPct } from "@/lib/format";

export function AlertControl({ rwaId, symbol, premium }: { rwaId: string; symbol: string; premium: number | null }) {
  const [below, setBelow] = useState("0.5");
  const [saved, setSaved] = useState<number | null>(null);

  useEffect(() => {
    const existing = readAlerts().find((rule) => rule.rwaId === rwaId);
    setSaved(existing?.belowPct ?? null);
    if (existing) setBelow(String(existing.belowPct));
  }, [rwaId]);

  const hit = alertHit(premium, saved == null ? undefined : { rwaId, symbol, belowPct: saved });

  return (
    <section className="rounded-3xl border border-line bg-panel p-4">
      <h2 className="font-display text-2xl">Alert</h2>
      <p className="text-sm text-mute">Tell me when the premium on {symbol} drops below this level. Stored on this device only. No webhook.</p>
      <form
        className="mt-3 flex flex-wrap items-center gap-2"
        onSubmit={(event) => {
          event.preventDefault();
          const value = Number(below);
          if (!Number.isFinite(value)) return;
          const next = readAlerts().filter((rule) => rule.rwaId !== rwaId);
          next.unshift({ rwaId, symbol, belowPct: value });
          writeAlerts(next);
          setSaved(value);
        }}
      >
        <input
          value={below}
          onChange={(event) => setBelow(event.target.value)}
          inputMode="decimal"
          className="w-24 rounded-xl border border-line bg-ink px-3 py-2"
          aria-label="Premium threshold percent"
        />
        <span className="text-sm text-mute">%</span>
        <button type="submit" className="rounded-full bg-lime px-4 py-2 text-sm font-semibold text-ink">
          Watch
        </button>
        {saved != null ? (
          <button
            type="button"
            className="text-sm text-mute underline"
            onClick={() => {
              writeAlerts(readAlerts().filter((rule) => rule.rwaId !== rwaId));
              setSaved(null);
            }}
          >
            Clear
          </button>
        ) : null}
      </form>
      {hit ? (
        <p className="mt-3 text-sm text-lime">
          Alert hit. Premium is {premium != null ? formatPct(premium) : "unknown"}, under your {saved}% line.
        </p>
      ) : saved != null ? (
        <p className="mt-3 text-sm text-mute">Watching for premium at or below {saved}%.</p>
      ) : null}
    </section>
  );
}
