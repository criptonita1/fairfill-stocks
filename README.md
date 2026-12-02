# FairFill Stocks

See every tokenized version of a US stock on Solana, compare what a route actually costs against a reference price, and refuse the trade when it is too expensive.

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

## Screenshots

English UI. Home, versions, and the blocked Ondo desk use live prices. Liquidity in these frames comes from the public GeckoTerminal fallback because the screenshot environment has no CoinGecko key. On the Vercel deployment, with a Pro key, the same pools are read from CoinGecko onchain (`source: "coingecko"`) and the GeckoTerminal line is omitted. The receipt is a signed snapshot of a quote, not a filled trade: nothing was signed and no Rift order was created.

![Home](docs/screenshots/01-home.png)

![TSLA versions](docs/screenshots/02-versions.png)

![Guard blocking an anomalous Ondo quote](docs/screenshots/03-guard.png)

![Receipt](docs/screenshots/04-receipt.png)

## Disclosure

The author, João Kury, works in Business Development at Rift (rift.trade), whose API is one of the routes compared. Rift is treated as just another provider: no integrator fee, no preference beyond cost, and the Rift quote is submitted to the same guard.

The same text is on the methodology page.

## What is real, what is mocked

Live, when the network answers: CoinGecko catalog and asset payload, GeckoTerminal pools, Yahoo chart, Hyperliquid oracle, xStocks multiplier and trading period, Solana mint account, Jupiter `/order` quote, Rift `/quote`.

The Jupiter buy path asks Phantom to sign and then calls Jupiter `/execute`. The Rift buy path calls `POST /order` only after the guard passes. This repository’s tests never sign and never create an order. Do not point the app at a funded wallet unless you mean to trade. The order cap defaults to US$ 500 (`MAX_ORDER_USD`).

Recorded fixtures cover the Tesla catalog entry, a few other RWA payloads, pool snapshots, and one Jupiter/Rift quote around US$ 100 of TSLAx. They are scaled for other sizes and labeled in the UI. A recorded quote cannot open a Rift order.

## License

[MIT](LICENSE)
