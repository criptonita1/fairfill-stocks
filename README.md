# FairFill Stocks

See the whole tokenized US stock market against the real stock, then refuse the trade when a route is too expensive.

Hackathon: CoinGecko “Long Tail” × Superteam, Trading track. This repository was created for the hackathon. Nothing in it comes from an older project.

## Setup

```bash
pnpm i
cp .env.example .env.local
pnpm dev
```

Open [http://localhost:3000](http://localhost:3000). Search `TSLA`.

No API key is required to boot. Leave `COINGECKO_API_KEY` empty and the server uses keyless CoinGecko endpoints (`/rwas`, `/coins`, `/simple/price`) plus the public GeckoTerminal pools API. If a call fails, the server falls back to labeled recorded fixtures in `fixtures/recorded/bundle.json` (captured 1 Dec 2026, public data only). The UI says when a figure is recorded.

To use the hackathon Demo key, put it only in `.env.local` (never commit it):

```bash
COINGECKO_API_KEY=your-demo-api-key
COINGECKO_BASE_URL=https://api.coingecko.com/api/v3
COINGECKO_KEY_HEADER=x-cg-demo-api-key
```

A Pro / Analyst key uses a different host and header. Change only those two variables:

```bash
COINGECKO_BASE_URL=https://pro-api.coingecko.com/api/v3
COINGECKO_KEY_HEADER=x-cg-pro-api-key
```

`JUPITER_API_KEY` and `RIFT_API_KEY` are optional. Without them the public rate limits apply. `FAIRFILL_DATA_MODE=replay` forces the recorded fixtures. `SOLANA_RPC_URL` and `SNAPSHOT_SECRET` stay on the server. Set a real `SNAPSHOT_SECRET` before deploying.

`pnpm build` does not call CoinGecko, Jupiter, or Rift. It completes with no API key and no `SNAPSHOT_SECRET` set. Those variables are read only when a request runs.

## Deploy on Vercel

In the project settings, set the server environment (Production and Preview). Never put the CoinGecko key in a `NEXT_PUBLIC_` variable.

| Variable | Role |
|---|---|
| `COINGECKO_API_KEY` | Demo key. Leave empty to use keyless public endpoints. |
| `COINGECKO_BASE_URL` | Demo: `https://api.coingecko.com/api/v3`. Pro: `https://pro-api.coingecko.com/api/v3`. |
| `COINGECKO_KEY_HEADER` | Demo: `x-cg-demo-api-key`. Pro: `x-cg-pro-api-key`. |
| `SNAPSHOT_SECRET` | Long random string. Required when `NODE_ENV=production`, including `next start` and Vercel. |
| `SOLANA_RPC_URL` | HTTPS RPC used to read Token-2022 mints. Default in `.env.example` is the public mainnet endpoint. |

Optional: `JUPITER_API_KEY`, `RIFT_API_KEY`, `MAX_ORDER_USD`, `FAIRFILL_DATA_MODE`, `PYTH_API_KEY`.

```bash
pnpm test
pnpm typecheck
pnpm build
pnpm scan-secrets
```

Secret scanning also runs in GitHub Actions via [gitleaks](https://github.com/gitleaks/gitleaks) plus `scripts/scan_secrets.py`. To use the script as a pre-commit hook: `ln -sf ../../scripts/scan-secrets.sh .git/hooks/pre-commit`.

## How CoinGecko API is used

The key is read on the server from `COINGECKO_API_KEY` and sent as `x-cg-demo-api-key` (or `x-cg-pro-api-key` if you switch the header). The browser never calls CoinGecko.

| Endpoint | What it decides |
|---|---|
| `GET /rwas/list` | Search. Symbol and name match against the RWA catalog. |
| `GET /rwas/{id}?tokens=true&tokenized_market_data=true` | Which tokenized versions exist, the Solana mint (`platforms.solana`), the issuer, and the tokenized consensus price. That consensus is not the stock price. If it is the only reference, the guard cannot return OK. |
| `GET /coins/{coinId}` | Solana decimals (`detail_platforms.solana.decimal_place`), with the mint account as the on-chain source when RPC answers. |
| `GET /simple/price` | USD price of the asset you pay with (USDC, SOL, ETH, BTC) and the USDT FX rate into BRL and MXN. |
| `GET /onchain/networks/solana/tokens/{mint}/pools` | Pool liquidity, 24h volume, and pool price when an API key is present. Without a key this returns 401, and the same schema is read from GeckoTerminal (`Powered by GeckoTerminal`). |

Screens that show market data include the line **Data by CoinGecko API**, linking to <https://www.coingecko.com/en/api>. This project is not a partner of CoinGecko and is not endorsed by CoinGecko.

## How Solana is used

- Phantom, through the Solana wallet adapter, signs a Jupiter Swap API v2 transaction when the funds are already on Solana. The app never holds a private key and never broadcasts by itself. The signed transaction is posted to Jupiter `/execute` by the server.
- The comparison is by funding origin, not “Rift versus Jupiter”. One card is “Already on Solana (USDC) via Jupiter”. The other is “Coming from Base, Ethereum, or Bitcoin via Rift (cross-chain)”. Rift can use Jupiter on the Solana leg. On a healthy quote the gap is mainly the cost of bringing funds from the other chain. [Rift’s public docs](https://www.rift.trade/docs) list Jupiter, Orca, Raydium, Meteora and others as venues; the quote’s `route` says which one ran. The docs do not say every Solana leg is Jupiter.
- A Rift fill far below the local Jupiter amount (observed on TSLAon: about 0.064 token per 100 USDC versus about 0.236) is labeled an anomalous quote and blocked. It is not shown as a normal route.
- The server reads the Token-2022 mint (`scaledUiAmount` multiplier, `pausableConfig`, `defaultAccountState`) over `SOLANA_RPC_URL` so the fair-price formula uses the on-chain multiplier and can block a paused or frozen mint.
- A Rift order, when the guard allows it, delivers to the connected Solana address. The user deposits from whatever wallet they already have. This app does not create an order unless the server-side guard is not BLOCK.
- There is no project-owned program and no custodial address.

## What you see

- **Fair price board** on the home page: tokenized US stocks and ETFs versus the Hyperliquid stock oracle, sortable, with a heatmap. The busiest names also get the closest Solana listing (xStocks, Ondo, or another issuer) once pool liquidity comes back.
- **Asset page:** best way to buy right now, Token-2022 multiplier and a corporate-action warning, 24h pool chart versus the stock print, and a Jupiter depth curve at $100 / $1k / $10k.
- **Buy desk:** one recommendation with the full breakdown and a guard meter. The other routes stay behind “Compare all routes”.
- **Blink:** `GET /api/actions/buy?mint=&rwaId=&usd=` and `GET /actions.json`. The action returns a Jupiter transaction only when the guard is not BLOCK. Nothing here signs it.
- **Alerts:** “watch premium below Y%” is stored in the browser only. The board and the asset page light up when the line is hit. No webhook.
- **Receipt:** share the page URL. Open Graph image is `GET /api/og?t=` from the signed snapshot.

## Screenshots

English UI, live prices. Pool charts and depth in these frames use the public GeckoTerminal fallback because this machine has no CoinGecko key. On Vercel, with a Pro key, pool liquidity is CoinGecko onchain and that extra line is omitted. The receipt is a signed quote snapshot, not a filled trade.

![Fair price board](docs/screenshots/01-home.png)

![Tesla versions, chart, and depth](docs/screenshots/02-versions.png)

![Recommended route blocked](docs/screenshots/03-guard.png)

![Shareable receipt](docs/screenshots/04-receipt.png)

## Disclosure

The author, João Kury, works in Business Development at Rift (rift.trade), whose API is one of the routes compared. Rift is treated as just another provider: no integrator fee, no preference beyond cost, and the Rift quote is submitted to the same guard.

The same text is on the methodology page.

## What is real, what is mocked

Live, when the network answers: CoinGecko catalog and asset payload, GeckoTerminal pools, Yahoo chart, Hyperliquid oracle, xStocks multiplier and trading period, Solana mint account, Jupiter `/order` quote, Rift `/quote`.

The Jupiter buy path asks Phantom to sign and then calls Jupiter `/execute`. The Rift buy path calls `POST /order` only after the guard passes. This repository’s tests never sign and never create an order. Do not point the app at a funded wallet unless you mean to trade. The order cap defaults to US$ 500 (`MAX_ORDER_USD`).

Recorded fixtures cover the Tesla catalog entry, a few other RWA payloads, pool snapshots, and one Jupiter/Rift quote around US$ 100 of TSLAx. They are scaled for other sizes and labeled in the UI. A recorded quote cannot open a Rift order.

## License

[MIT](LICENSE)
