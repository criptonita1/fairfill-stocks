"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { EXAMPLES } from "@/lib/origins";
import type { CatalogItem } from "@/lib/types";

export function SearchPanel() {
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<CatalogItem[]>([]);
  const [recorded, setRecorded] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const q = query.trim();
    if (q.length < 1) {
      setResults([]);
      setError(null);
      return;
    }
    const handle = setTimeout(() => {
      setLoading(true);
      void fetch(`/api/search?q=${encodeURIComponent(q)}`)
        .then(async (response) => {
          const body = (await response.json()) as { results?: CatalogItem[]; recorded?: boolean; error?: string };
          if (!response.ok) throw new Error(body.error || "Search failed");
          setResults(body.results ?? []);
          setRecorded(Boolean(body.recorded));
          setError(null);
        })
        .catch((err: unknown) => setError(err instanceof Error ? err.message : "Search failed"))
        .finally(() => setLoading(false));
    }, 250);
    return () => clearTimeout(handle);
  }, [query]);

  return (
    <div className="relative">
      <p className="text-sm uppercase tracking-[0.22em] text-lime">Trading · Solana</p>
      <h1 className="mt-3 max-w-3xl font-display text-4xl leading-tight sm:text-6xl">
        The fair price of the stock, before you pay for the token.
      </h1>
      <p className="mt-4 text-sm font-semibold uppercase tracking-[0.16em] text-lime">Why this matters</p>
      <p className="mt-1 max-w-2xl text-lg text-paper">
        Check whether a tokenized stock price is fair before you buy, from any chain.
      </p>
      <p className="mt-4 max-w-2xl text-lg text-mute">
        TSLA becomes TSLAx, TSLAon, or the Backpack token. Each has its own pool, hours, and route. FairFill shows the gap and stops the buy when it is too expensive.
      </p>

      <label className="mt-8 block max-w-xl">
        <span className="text-sm text-mute">Search a stock</span>
        <input
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="TSLA, Nvidia, Coca-Cola…"
          className="mt-2 w-full rounded-2xl border border-line bg-panel px-4 py-4 text-lg outline-none ring-lime focus:ring-2"
          autoFocus
        />
      </label>

      <div className="mt-4 flex flex-wrap gap-2">
        {EXAMPLES.map((example) => (
          <Link
            key={example.rwaId}
            href={`/asset/${example.rwaId}`}
            className="rounded-full border border-line bg-panel px-3 py-1.5 text-sm hover:border-lime"
          >
            {example.symbol}
            <span className="text-mute"> · {example.name}</span>
          </Link>
        ))}
      </div>

      {loading ? <p className="mt-4 text-sm text-mute">Searching the catalog…</p> : null}
      {error ? <p className="mt-4 text-sm text-coral">{error}</p> : null}
      {recorded && results.length > 0 ? (
        <p className="mt-4 text-sm text-amber">Recorded catalog — the live CoinGecko list did not answer.</p>
      ) : null}

      {query.trim() && !loading && results.length === 0 && !error ? (
        <p className="mt-4 text-sm text-mute">No RWA by that name. Try the ticker, such as TSLA.</p>
      ) : null}

      {results.length > 0 ? (
        <ul className="mt-4 max-w-xl divide-y divide-white/10 overflow-hidden rounded-2xl border border-line bg-panel">
          {results.map((item) => (
            <li key={item.id}>
              <Link href={`/asset/${item.id}`} className="flex items-center justify-between px-4 py-3 hover:bg-white/5">
                <span>
                  <span className="font-semibold">{item.symbol.toUpperCase()}</span>
                  <span className="ml-2 text-mute">{item.name}</span>
                </span>
                <span className="text-xs uppercase text-mute">{item.asset_type}</span>
              </Link>
            </li>
          ))}
        </ul>
      ) : null}

      <ol className="mt-12 grid gap-3 sm:grid-cols-3">
        {[
          ["1", "Versions", "Every Solana copy of the same ticker, with the premium versus the stock."],
          ["2", "Where the money starts", "Already on Solana, via Jupiter. From another chain, via Rift — the gap is the cost of bringing the funds."],
          ["3", "Guard", "Past the limit, the server will not even build the transaction."],
        ].map(([step, title, copy]) => (
          <li key={step} className="rounded-3xl border border-line bg-panel/80 p-4">
            <p className="font-display text-3xl text-lime">{step}</p>
            <p className="mt-1 font-semibold">{title}</p>
            <p className="mt-1 text-sm text-mute">{copy}</p>
          </li>
        ))}
      </ol>
    </div>
  );
}
