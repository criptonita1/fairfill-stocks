"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { alertHit, readAlerts, type PriceAlert } from "@/lib/alerts";
import { formatCompactUsd, formatPct, formatUsd, phaseLabel } from "@/lib/format";
import type { BoardPick, BoardRow } from "@/lib/board-math";
import type { MarketPhase } from "@/lib/types";

type Payload = {
  phase: MarketPhase;
  recorded: boolean;
  rows: BoardRow[];
  error?: string;
};

type SortKey = "volume" | "premium" | "symbol" | "discount";

function tone(premium: number | null): string {
  if (premium == null) return "bg-white/5 text-mute";
  if (premium > 0.015) return "bg-coral/25 text-coral";
  if (premium < -0.015) return "bg-mint/20 text-mint";
  return "bg-lime/15 text-lime";
}

export function FairBoard() {
  const [data, setData] = useState<Payload | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [sort, setSort] = useState<SortKey>("volume");
  const [query, setQuery] = useState("");
  const [onlyPriced, setOnlyPriced] = useState(true);
  const [picks, setPicks] = useState<Record<string, BoardPick>>({});
  const [alerts, setAlerts] = useState<PriceAlert[]>([]);

  useEffect(() => {
    setAlerts(readAlerts());
    void fetch("/api/board")
      .then(async (response) => {
        const body = (await response.json()) as Payload;
        if (!response.ok) throw new Error(body.error || "Board failed");
        setData(body);
      })
      .catch((err: unknown) => setError(err instanceof Error ? err.message : "Board failed"));
  }, []);

  const rows = useMemo(() => {
    const list = (data?.rows ?? []).filter((row) => {
      if (onlyPriced && row.premium == null) return false;
      if (!query.trim()) return true;
      const q = query.trim().toLowerCase();
      return row.symbol.toLowerCase().includes(q) || row.name.toLowerCase().includes(q);
    });
    const copy = [...list];
    copy.sort((a, b) => {
      if (sort === "symbol") return a.symbol.localeCompare(b.symbol);
      if (sort === "premium") return (b.premium ?? -9) - (a.premium ?? -9);
      if (sort === "discount") return (a.premium ?? 9) - (b.premium ?? 9);
      return (b.volume24h ?? 0) - (a.volume24h ?? 0);
    });
    return copy;
  }, [data, sort, query, onlyPriced]);

  const pickIds = rows.slice(0, 6).map((row) => row.id).join(",");

  useEffect(() => {
    const ids = pickIds;
    if (!ids) return;
    void fetch(`/api/board/picks?ids=${encodeURIComponent(ids)}`)
      .then(async (response) => {
        const body = (await response.json()) as { picks?: BoardPick[] };
        const next: Record<string, BoardPick> = {};
        for (const pick of body.picks ?? []) next[pick.id] = pick;
        setPicks((current) => ({ ...current, ...next }));
      })
      .catch(() => undefined);
  }, [pickIds]);

  const heat = rows.filter((row) => row.premium != null).slice(0, 12);

  return (
    <section className="mt-10">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-xs uppercase tracking-[0.2em] text-lime">Fair price board</p>
          <h2 className="font-display text-3xl">Every tokenized US stock, versus the real one</h2>
          <p className="mt-1 max-w-2xl text-sm text-mute">
            Premium is the CoinGecko tokenized market against the Hyperliquid stock oracle. The Solana column fills in the closest listed version for the busiest names.
            {data ? ` ${phaseLabel(data.phase)}.` : ""}
          </p>
        </div>
        <div className="flex flex-wrap gap-2 text-xs">
          {(
            [
              ["volume", "Volume"],
              ["premium", "Richest"],
              ["discount", "Cheapest"],
              ["symbol", "A–Z"],
            ] as const
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => setSort(key)}
              className={`rounded-full border px-3 py-1 ${sort === key ? "border-lime bg-lime text-ink" : "border-line"}`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {error ? <p className="mt-4 text-sm text-coral">{error}</p> : null}
      {!data && !error ? <p className="mt-4 text-sm text-mute">Loading the board…</p> : null}
      {data?.recorded ? <p className="mt-3 text-sm text-amber">Part of this board is a recorded sample, not a live print.</p> : null}

      <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-6">
        {heat.map((row, index) => (
          <Link
            key={row.id}
            href={`/asset/${row.id}`}
            style={{ animationDelay: `${index * 40}ms` }}
            className={`rise rounded-2xl border border-white/10 p-3 ${tone(row.premium)}`}
          >
            <p className="text-xs uppercase tracking-widest opacity-80">{row.symbol}</p>
            <p className="num font-display text-2xl">{row.premium == null ? "—" : formatPct(row.premium)}</p>
            <p className="truncate text-xs opacity-80">{row.name}</p>
          </Link>
        ))}
      </div>

      <div className="mt-4 flex flex-wrap items-center gap-3">
        <input
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="Filter the board"
          className="w-full max-w-xs rounded-xl border border-line bg-panel px-3 py-2 text-sm outline-none focus:border-lime"
        />
        <label className="flex items-center gap-2 text-sm text-mute">
          <input type="checkbox" checked={onlyPriced} onChange={(event) => setOnlyPriced(event.target.checked)} />
          Only names with a stock reference
        </label>
        <p className="text-xs text-mute">{rows.length} names</p>
      </div>

      <div className="mt-3 overflow-x-auto rounded-3xl border border-line">
        <table className="min-w-[760px] w-full text-left text-sm">
          <thead className="bg-white/5 text-xs uppercase tracking-wider text-mute">
            <tr>
              <th className="px-3 py-2">Ticker</th>
              <th className="px-3 py-2">Token mkt</th>
              <th className="px-3 py-2">Stock ref</th>
              <th className="px-3 py-2">Premium</th>
              <th className="px-3 py-2">24h vol</th>
              <th className="px-3 py-2">24h</th>
              <th className="px-3 py-2">Solana listing</th>
            </tr>
          </thead>
          <tbody>
            {rows.slice(0, 80).map((row) => {
              const pick = picks[row.id];
              const rule = alerts.find((item) => item.rwaId === row.id);
              const hit = alertHit(row.premium, rule);
              return (
                <tr key={row.id} className="border-t border-white/5 hover:bg-white/5">
                  <td className="px-3 py-2">
                    <Link href={`/asset/${row.id}`} className="font-semibold">
                      {row.symbol}
                    </Link>
                    <span className="ml-2 text-mute">{row.name}</span>
                    {hit ? <span className="ml-2 rounded-full bg-lime px-2 py-0.5 text-[10px] font-semibold text-ink">Alert</span> : null}
                  </td>
                  <td className="num px-3 py-2">{row.tokenPrice != null ? formatUsd(row.tokenPrice) : "—"}</td>
                  <td className="num px-3 py-2">{row.refPrice != null ? formatUsd(row.refPrice) : "—"}</td>
                  <td className={`num px-3 py-2 ${tone(row.premium)} rounded-lg`}>{row.premium == null ? "—" : formatPct(row.premium)}</td>
                  <td className="num px-3 py-2">{row.volume24h != null ? formatCompactUsd(row.volume24h) : "—"}</td>
                  <td className="num px-3 py-2">{row.change24h != null ? `${row.change24h.toFixed(2)}%` : "—"}</td>
                  <td className="px-3 py-2 text-mute">
                    {pick ? (
                      <Link href={`/buy/${row.id}?mint=${pick.mint}`} className="text-paper">
                        {pick.symbol} · {pick.issuer}
                        {pick.premium != null ? ` · ${formatPct(pick.premium)}` : ""}
                      </Link>
                    ) : (
                      "…"
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <p className="mt-2 text-xs text-mute">
        <a className="underline" href="https://www.coingecko.com/en/api">
          Data by CoinGecko API
        </a>
        . Stock reference is a perp oracle proxy when the cash market is closed. Pool liquidity for the Solana column is CoinGecko onchain when a key is set, otherwise GeckoTerminal.
      </p>
    </section>
  );
}
