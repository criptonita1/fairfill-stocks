import Link from "next/link";
import { AlertControl } from "@/components/alert-control";
import { DepthCurve } from "@/components/depth-curve";
import { PremiumChart } from "@/components/premium-chart";
import { formatAge, formatClock, formatCompactUsd, formatPct, formatUsd, phaseLabel } from "@/lib/format";
import type { AssetView, VersionView } from "@/lib/types";

function BestNow({ asset }: { asset: AssetView }) {
  const ranked = [...asset.versions].sort((a, b) => {
    const aScore = a.restricted ? 10 : Math.abs(a.premium ?? 2);
    const bScore = b.restricted ? 10 : Math.abs(b.premium ?? 2);
    return aScore - bScore;
  });
  const best = ranked[0];
  if (!best) return null;
  const pending = asset.versions.filter((version) => version.multiplierPending);
  return (
    <section className="mt-6 rounded-3xl border border-lime/40 bg-lime/10 p-4">
      <p className="text-xs uppercase tracking-[0.18em] text-lime">Best way to buy right now</p>
      <h2 className="mt-1 font-display text-3xl">
        {best.symbol.toUpperCase()} · {best.issuerName}
      </h2>
      <p className="mt-2 max-w-2xl text-sm text-paper">
        {best.premium == null
          ? "Pool price is missing, so this is only the least restricted listing."
          : Math.abs(best.premium) < 0.01 && (best.pool.liquidityUsd ?? 0) >= 20_000
            ? `${best.symbol.toUpperCase()} is within 1% of fair and the pool is deep enough for a small order. If the USDC is already on Solana, Jupiter is the direct swap. From another chain, Rift can use Jupiter on the last leg — the extra cost is mostly the bridge.`
            : `${best.symbol.toUpperCase()} is the closest Solana listing to fair (${formatPct(best.premium)}). Check size on the depth curve before you go bigger than $100.`}
      </p>
      {pending.length ? (
        <p className="mt-2 text-sm text-coral">
          Corporate action pending: {pending.map((version) => version.symbol.toUpperCase()).join(", ")} multiplier changes within 15 minutes. xStocks says to pause.
        </p>
      ) : null}
      <p className="mt-2 text-sm text-mute">
        Multiplier {best.multiplier.toLocaleString("en-US", { maximumFractionDigits: 4 })}
        {best.newMultiplier ? ` → ${best.newMultiplier.toLocaleString("en-US", { maximumFractionDigits: 4 })}` : ""}. Token-2022 scaled balance, not the raw token count, is what equals one share.
      </p>
      <div className="mt-4 flex flex-wrap gap-2">
        <Link href={`/buy/${asset.rwaId}?mint=${best.mint}`} className="rounded-full bg-lime px-4 py-2 font-semibold text-ink">
          Open the buy desk
        </Link>
        <a
          href={`https://dial.to/?action=solana-action:${encodeURIComponent(`https://fairfill-stocks.vercel.app/api/actions/buy?mint=${best.mint}&rwaId=${asset.rwaId}&usd=100`)}`}
          className="rounded-full border border-lime px-4 py-2 text-sm text-lime"
        >
          Blink: buy at fair price
        </a>
      </div>
    </section>
  );
}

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
          <span className="rounded-full bg-coral/15 px-2 py-1 text-xs text-coral">Restricted</span>
        ) : null}
      </div>
      <p className={`num mt-4 font-display text-4xl ${premiumTone(version.premium)}`}>
        {version.premium == null ? "no pool" : formatPct(version.premium)}
      </p>
      <p className="text-sm text-mute">premium vs stock × multiplier {version.multiplier.toLocaleString("en-US", { maximumFractionDigits: 4 })}</p>
      <dl className="mt-4 grid grid-cols-2 gap-3 text-sm">
        <div>
          <dt className="text-mute">Pool price</dt>
          <dd className="num">{version.pool.priceUsd != null ? formatUsd(version.pool.priceUsd) : "—"}</dd>
        </div>
        <div>
          <dt className="text-mute">Fair token price</dt>
          <dd className="num">{version.fairTokenUsd != null ? formatUsd(version.fairTokenUsd) : "—"}</dd>
        </div>
        <div>
          <dt className="text-mute">Liquidity</dt>
          <dd className="num">{version.pool.liquidityUsd != null ? formatCompactUsd(version.pool.liquidityUsd) : "unavailable"}</dd>
        </div>
        <div>
          <dt className="text-mute">24h volume</dt>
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
        Compare routes
      </Link>
    </article>
  );
}

export function AssetScreen({ asset }: { asset: AssetView }) {
  return (
    <div>
      {asset.recorded ? (
        <p className="mb-4 rounded-2xl border border-amber/40 bg-amber/10 px-4 py-3 text-sm text-amber">
          Some of this data is a recorded sample{asset.recordedAt ? ` (${formatClock(Date.parse(asset.recordedAt))})` : ""}. It is not a live quote.
        </p>
      ) : null}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-sm uppercase tracking-[0.18em] text-lime">{asset.symbol}</p>
          <h1 className="font-display text-4xl sm:text-5xl">{asset.name}</h1>
          <p className="mt-2 text-mute">{asset.versions.length} versions with a Solana mint</p>
        </div>
        <div className="rounded-3xl border border-line bg-panel px-4 py-3">
          <p className="text-xs uppercase tracking-widest text-mute">{phaseLabel(asset.phase.phase)}</p>
          <p className="num font-display text-3xl">
            {asset.ref.value != null ? formatUsd(asset.ref.value) : "no reference"}
          </p>
          <p className="max-w-[18rem] text-sm text-mute">
            {asset.ref.sourceLabel}
            {asset.ref.isProxy ? " · proxy" : ""}
            {asset.ref.timestamp ? ` · ${formatClock(asset.ref.timestamp)} · ${formatAge(asset.ref.timestamp)}` : ""}
          </p>
        </div>
      </div>

      <BestNow asset={asset} />

      {asset.versions.length === 0 ? (
        <p className="mt-8 rounded-3xl border border-line bg-panel p-6 text-mute">
          CoinGecko did not list a Solana version of this asset.
        </p>
      ) : (
        <div className="mt-8 grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {asset.versions.map((version) => (
            <VersionCard key={version.mint} asset={asset} version={version} />
          ))}
        </div>
      )}
      {asset.versions[0] ? (
        <div className="mt-6 grid gap-4 lg:grid-cols-2">
          <PremiumChart rwaId={asset.rwaId} mint={asset.versions[0].mint} ticker={asset.symbol} />
          <DepthCurve rwaId={asset.rwaId} mint={asset.versions[0].mint} />
        </div>
      ) : null}
      <div className="mt-4">
        <AlertControl rwaId={asset.rwaId} symbol={asset.symbol} premium={asset.versions[0]?.premium ?? null} />
      </div>
      <p className="mt-6 text-sm text-mute">
        <a className="underline decoration-lime/50" href="https://www.coingecko.com/en/api">
          Data by CoinGecko API
        </a>
        . The stock reference is not the tokenized consensus, unless that is the only source — and then the guard will not return OK.
      </p>
    </div>
  );
}
