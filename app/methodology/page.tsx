import type { Metadata } from "next";

export const metadata: Metadata = { title: "How we calculate" };

export default function MethodologyPage() {
  return (
    <article className="mx-auto max-w-3xl space-y-6 text-[15px] leading-relaxed">
      <p className="text-xs uppercase tracking-[0.2em] text-lime">Methodology and disclosure</p>
      <h1 className="font-display text-4xl sm:text-5xl">How the fair price is calculated</h1>
      <p>
        FairFill compares what you pay to receive a tokenized stock on Solana with a reference price for the underlying stock. This is price information, not a recommendation to buy. Issuers such as xStocks/Backed and Ondo have geographic and eligibility limits. This app does not say that you are allowed to buy.
      </p>

      <section className="space-y-2">
        <h2 className="font-display text-2xl">Formulas</h2>
        <p>Share-equivalents received: raw amount out ÷ 10^decimals × the mint multiplier. On Token-2022 the raw balance does not change; the scaled balance is what maps to shares. So the fair price of one raw token is the reference times the multiplier.</p>
        <p>The effective multiplier comes from the scaledUiAmountConfig extension. After the new timestamp, the new multiplier applies. The public xStocks API is a cross-check and a fallback.</p>
        <p>Cost in dollars: input amount × the CoinGecko price of the asset you pay with. Effective price per share: cost ÷ share-equivalents. Deviation: effective ÷ reference − 1. FX into BRL or MXN cancels in the percent deviation and only changes the display.</p>
        <p>On the version screen, the pool premium is the deepest pool&apos;s price ÷ (reference × multiplier) − 1. Without the multiplier, a dividend looks like a fake premium — on KOx, ignoring the multiplier showed about +2%, and applying it put the pool back in line with the stock.</p>
      </section>

      <section className="space-y-2">
        <h2 className="font-display text-2xl">Where the reference comes from</h2>
        <ol className="list-decimal space-y-2 pl-5">
          <li>Last print on the public Yahoo chart, if it is at most 10 minutes old during the regular or extended session. Unofficial source.</li>
          <li>Hyperliquid HIP-3 perp oracle (xyz:TICKER), labeled as a proxy, when Yahoo is stale or the market is closed.</li>
          <li>Pyth Hermes only if PYTH_API_KEY is set. Off by default.</li>
          <li>CoinGecko tokenized consensus, last. That is the average of the tokens, not the stock. Alone, the guard warns at most — it never returns OK.</li>
        </ol>
        <p>If sources disagree by more than 1.5%, the guard warns that the reference is uncertain. Market phase uses the 2026 NYSE calendar in America/New_York, crossed with Yahoo&apos;s session and, for xStocks, the issuer API. Off the regular session the verdict is at least a warning: a premium is not automatically a mistake.</p>
      </section>

      <section className="space-y-2">
        <h2 className="font-display text-2xl">The guard</h2>
        <p>The button on screen only reflects the math. The server decides again before it returns a Jupiter transaction or creates a Rift order. A block has no hidden override. You can raise the limit (0.1% to 5%) and that number is written on the receipt.</p>
        <p>It blocks deviation above the limit, pool liquidity (sum of the five deepest pools) under $20k or an order larger than 2% of liquidity, a multiplier that changes within 15 minutes, a paused mint, a trading halt, a frozen default account, and an expired quote. It warns on liquidity under $100k, 24h volume under $10k, extended or closed hours, and an uncertain reference. Off hours, the hours reason itself blocks only if deviation exceeds the limit plus 1 percentage point.</p>
      </section>

      <section className="space-y-2">
        <h2 className="font-display text-2xl">Where the money starts</h2>
        <p>The comparison is not “Rift versus Jupiter”. They are two starting points. “Already on Solana (USDC) via Jupiter” is the local swap, for funds that are already on Solana. “Coming from Base, Ethereum, or Bitcoin via Rift (cross-chain)” is the same token when the money is still on another chain. On a healthy quote, the gap is mainly the cost of bringing the funds over. Rift can use Jupiter on the Solana leg. They are not rival aggregators of the same balance.</p>
        <p>
          The public page{" "}
          <a className="underline" href="https://www.rift.trade/docs">
            What is Rift
          </a>{" "}
          lists Solana among supported chains and, among venues, Jupiter, Orca, Raydium, Meteora, Pump, OKX, and Titan, plus bridges such as CCTP, Mayan, Li.fi, Relay, Across, and Layerswap. The{" "}
          <a className="underline" href="https://www.rift.trade/docs/api/get-a-quote">
            quote reference
          </a>{" "}
          does not say that every Solana leg goes through Jupiter. What matters for a given quote is the <span className="font-mono text-sm">route</span> field: each leg names the <span className="font-mono text-sm">venue</span> that ran. This screen shows those names. On live quotes we observed, the Solana leg was labeled <span className="font-mono text-sm">jupiter</span> after a bridge (for example <span className="font-mono text-sm">cctp_fast</span>).
        </p>
        <p>Jupiter Swap API v2 builds only the local leg. The platform fee is already inside what you receive. There is no referral account and no integrator fee. A Rift quote is indicative and has no slippage cap, so the guard runs before an order is created. Rift itself reports about 1.1% of orders refunded, and this page has no third-party audit to cite. No promise of execution.</p>
        <p>When a Rift fill is under half of what the local Jupiter swap returns for the same dollars — the measured TSLAon case, about 0.064 token versus about 0.236 — the card stops being a normal route. It is labeled “Anomalous quote, blocked”, with the reason, and the server will not build the order.</p>
      </section>

      <section className="space-y-2 rounded-3xl border border-line bg-panel p-4">
        <h2 className="font-display text-2xl">Disclosure</h2>
        <p>
          The author, João Kury, works in Business Development at Rift (rift.trade), whose API is one of the routes compared. Rift is treated as just another provider: no integrator fee, no preference beyond cost, and the Rift quote is submitted to the same guard.
        </p>
      </section>

      <p>
        <a className="underline decoration-lime/60" href="https://www.coingecko.com/en/api">
          Data by CoinGecko API
        </a>
        . When pool liquidity comes from the public GeckoTerminal endpoint instead of CoinGecko onchain, the screen also says Powered by GeckoTerminal. This project is not a partner of CoinGecko and is not endorsed by CoinGecko.
      </p>
    </article>
  );
}
