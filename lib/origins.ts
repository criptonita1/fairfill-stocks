export type Origin = {
  id: string;
  chain: string;
  asset: "usdc" | "sol" | "eth" | "btc";
  label: string;
  short: string;
  jupiter: boolean;
  rift: boolean;
  riftFrom: string;
  mint: string | null;
  decimals: number;
  /** CoinGecko id usado para converter o valor em USD para unidades do ativo. */
  priceId: "usd-coin" | "solana" | "ethereum" | "bitcoin" | "tether";
};

export const USDC_MINT = "EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v";
export const SOL_MINT = "So11111111111111111111111111111111111111112";

export const ORIGINS: Origin[] = [
  {
    id: "solana.usdc",
    chain: "solana",
    asset: "usdc",
    label: "USDC on Solana",
    short: "Phantom · USDC",
    jupiter: true,
    rift: true,
    riftFrom: "solana.usdc",
    mint: USDC_MINT,
    decimals: 6,
    priceId: "usd-coin",
  },
  {
    id: "solana.sol",
    chain: "solana",
    asset: "sol",
    label: "SOL on Solana",
    short: "Phantom · SOL",
    jupiter: true,
    rift: true,
    riftFrom: "solana.sol",
    mint: SOL_MINT,
    decimals: 9,
    priceId: "solana",
  },
  {
    id: "base.usdc",
    chain: "base",
    asset: "usdc",
    label: "USDC on Base",
    short: "Base · USDC",
    jupiter: false,
    rift: true,
    riftFrom: "base.usdc",
    mint: null,
    decimals: 6,
    priceId: "usd-coin",
  },
  {
    id: "ethereum.usdc",
    chain: "ethereum",
    asset: "usdc",
    label: "USDC on Ethereum",
    short: "Ethereum · USDC",
    jupiter: false,
    rift: true,
    riftFrom: "ethereum.usdc",
    mint: null,
    decimals: 6,
    priceId: "usd-coin",
  },
  {
    id: "ethereum.eth",
    chain: "ethereum",
    asset: "eth",
    label: "ETH on Ethereum",
    short: "Ethereum · ETH",
    jupiter: false,
    rift: true,
    riftFrom: "ethereum.eth",
    mint: null,
    decimals: 18,
    priceId: "ethereum",
  },
  {
    id: "bitcoin.btc",
    chain: "bitcoin",
    asset: "btc",
    label: "BTC",
    short: "Bitcoin",
    jupiter: false,
    rift: true,
    riftFrom: "bitcoin.btc",
    mint: null,
    decimals: 8,
    priceId: "bitcoin",
  },
];

export function originById(id: string): Origin | undefined {
  return ORIGINS.find((o) => o.id === id);
}

export const EXAMPLES = [
  { symbol: "TSLA", rwaId: "tesla", name: "Tesla" },
  { symbol: "NVDA", rwaId: "nvidia", name: "Nvidia" },
  { symbol: "AAPL", rwaId: "apple", name: "Apple" },
  { symbol: "KO", rwaId: "coca-cola", name: "Coca-Cola" },
] as const;
