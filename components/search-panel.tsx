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
          if (!response.ok) throw new Error(body.error || "Falha na busca");
          setResults(body.results ?? []);
          setRecorded(Boolean(body.recorded));
          setError(null);
        })
        .catch((err: unknown) => setError(err instanceof Error ? err.message : "Falha na busca"))
        .finally(() => setLoading(false));
    }, 250);
    return () => clearTimeout(handle);
  }, [query]);

  return (
    <div className="relative">
      <p className="text-sm uppercase tracking-[0.22em] text-lime">Trading · Solana</p>
      <h1 className="mt-3 max-w-3xl font-display text-4xl leading-tight sm:text-6xl">
        O preço justo da ação, antes de você pagar o token.
      </h1>
      <p className="mt-4 text-sm font-semibold uppercase tracking-[0.16em] text-lime">Por que isso importa</p>
      <p className="mt-1 max-w-2xl text-lg text-paper">
        Confira se o preço da ação tokenizada é justo antes de comprar, de qualquer rede.
      </p>
      <p className="mt-4 max-w-2xl text-lg text-mute">
        TSLA vira TSLAx, TSLAon ou o token da Backpack. Cada um tem pool, horário e rota diferentes. O FairFill mostra o desvio e trava a compra quando fica caro.
      </p>

      <label className="mt-8 block max-w-xl">
        <span className="text-sm text-mute">Buscar ação</span>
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

      {loading ? <p className="mt-4 text-sm text-mute">Buscando no catálogo…</p> : null}
      {error ? <p className="mt-4 text-sm text-coral">{error}</p> : null}
      {recorded && results.length > 0 ? (
        <p className="mt-4 text-sm text-amber">Catálogo gravado — a lista ao vivo da CoinGecko não respondeu.</p>
      ) : null}

      {query.trim() && !loading && results.length === 0 && !error ? (
        <p className="mt-4 text-sm text-mute">Nenhum RWA com esse nome. Tente o símbolo, como TSLA.</p>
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
          ["1", "Versões", "Todas as cópias Solana do mesmo ticker, com prêmio contra a ação."],
          ["2", "De onde vem o dinheiro", "Já na Solana, via Jupiter. De outra rede, via Rift — a diferença é o custo de trazer os fundos."],
          ["3", "Guard", "Se passar do limite, o servidor nem monta a transação."],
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
