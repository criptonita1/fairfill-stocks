import Link from "next/link";
import { formatAge, formatClock, formatCompactUsd, formatPct, formatUsd, phaseLabel } from "@/lib/format";
import type { AssetView, VersionView } from "@/lib/types";

function premiumTone(premium: number | null): string {
  if (premium == null) return "text-mute";
  if (premium > 0.01) return "text-coral";
  if (premium < -0.01) return "text-mint";
  return "text-paper";
}

function VersionCard({ asset, version }: { asset: AssetView; version: VersionView }) {
  return (
    <article className="flex flex-col rounded-3xl border border-line bg-panel p-4 shadow-card">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-xs uppercase tracking-widest text-mute">{version.issuerName}</p>
          <h2 className="font-display text-3xl">{version.symbol.toUpperCase()}</h2>
        </div>
        {version.restricted ? (
          <span className="rounded-full bg-coral/15 px-2 py-1 text-xs text-coral">Restrito</span>
        ) : null}
      </div>
      <p className={`num mt-4 font-display text-4xl ${premiumTone(version.premium)}`}>
        {version.premium == null ? "sem pool" : formatPct(version.premium)}
      </p>
      <p className="text-sm text-mute">prêmio vs. ação × multiplicador {version.multiplier.toLocaleString("pt-BR", { maximumFractionDigits: 4 })}</p>
      <dl className="mt-4 grid grid-cols-2 gap-3 text-sm">
        <div>
          <dt className="text-mute">Preço no pool</dt>
          <dd className="num">{version.pool.priceUsd != null ? formatUsd(version.pool.priceUsd) : "—"}</dd>
        </div>
        <div>
          <dt className="text-mute">Justo do token</dt>
          <dd className="num">{version.fairTokenUsd != null ? formatUsd(version.fairTokenUsd) : "—"}</dd>
        </div>
        <div>
          <dt className="text-mute">Liquidez</dt>
          <dd className="num">{version.pool.liquidityUsd != null ? formatCompactUsd(version.pool.liquidityUsd) : "indisponível"}</dd>
        </div>
        <div>
          <dt className="text-mute">Volume 24h</dt>
          <dd className="num">{version.pool.volume24hUsd != null ? formatCompactUsd(version.pool.volume24hUsd) : "—"}</dd>
        </div>
      </dl>
      <p className="mt-3 break-all text-xs text-mute">{version.mint}</p>
      {version.pool.source === "geckoterminal" || version.pool.source === "recorded" ? (
        <p className="mt-2 text-xs text-mute">Powered by GeckoTerminal</p>
      ) : null}
      <Link
        href={`/buy/${asset.rwaId}?mint=${version.mint}`}
        className="mt-4 rounded-full bg-lime px-4 py-2 text-center font-semibold text-ink"
      >
        Comparar rotas
      </Link>
    </article>
  );
}

export function AssetScreen({ asset }: { asset: AssetView }) {
  return (
    <div>
      {asset.recorded ? (
        <p className="mb-4 rounded-2xl border border-amber/40 bg-amber/10 px-4 py-3 text-sm text-amber">
          Parte destes dados é amostra gravada{asset.recordedAt ? ` (${formatClock(Date.parse(asset.recordedAt))} BRT)` : ""}. Não é cotação ao vivo.
        </p>
      ) : null}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-sm uppercase tracking-[0.18em] text-lime">{asset.symbol}</p>
          <h1 className="font-display text-4xl sm:text-5xl">{asset.name}</h1>
          <p className="mt-2 text-mute">{asset.versions.length} versões com mint na Solana</p>
        </div>
        <div className="rounded-3xl border border-line bg-panel px-4 py-3">
          <p className="text-xs uppercase tracking-widest text-mute">{phaseLabel(asset.phase.phase)}</p>
          <p className="num font-display text-3xl">
            {asset.ref.value != null ? formatUsd(asset.ref.value) : "sem referência"}
          </p>
          <p className="max-w-[18rem] text-sm text-mute">
            {asset.ref.sourceLabel}
            {asset.ref.isProxy ? " · proxy" : ""}
            {asset.ref.timestamp ? ` · ${formatClock(asset.ref.timestamp)} · ${formatAge(asset.ref.timestamp)}` : ""}
          </p>
        </div>
      </div>

      {asset.versions.length === 0 ? (
        <p className="mt-8 rounded-3xl border border-line bg-panel p-6 text-mute">
          A CoinGecko não listou uma versão deste ativo na Solana.
        </p>
      ) : (
        <div className="mt-8 grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {asset.versions.map((version) => (
            <VersionCard key={version.mint} asset={asset} version={version} />
          ))}
        </div>
      )}
      <p className="mt-6 text-sm text-mute">
        <a className="underline decoration-lime/50" href="https://www.coingecko.com/en/api">
          Data by CoinGecko API
        </a>
        . O preço de referência da ação não é o consenso tokenizado, salvo quando ele é a única fonte — e nesse caso o guard não emite OK.
      </p>
    </div>
  );
}
