import type { Origin } from "./origins";

export function jupiterCopy(origin: Origin, comparison: boolean): { label: string; detail: string } {
  if (comparison || origin.chain !== "solana") {
    return {
      label: "Already on Solana (USDC) via Jupiter",
      detail: "Comparison: the same amount if the USDC were already on Solana. This is not the funding origin you picked.",
    };
  }
  const asset = origin.asset === "sol" ? "SOL" : "USDC";
  return {
    label: `Already on Solana (${asset}) via Jupiter`,
    detail: "The funds are already on Solana. This is a local swap, not a bridge from another chain.",
  };
}

export function riftCopy(origin: Origin, restricted: boolean): { label: string; detail: string } {
  if (restricted) {
    return {
      label: "Same origin, Orca only",
      detail: "The same cross-chain quote restricted to the Orca venue. Not a different starting point.",
    };
  }
  if (origin.chain === "solana") {
    const asset = origin.asset === "sol" ? "SOL" : "USDC";
    return {
      label: `Already on Solana (${asset}), quoted by Rift`,
      detail: "Funds are already on Solana, so this is not the cost of arriving from another chain. Rift may still use Jupiter for the Solana leg.",
    };
  }
  const from =
    origin.chain === "base" ? "Base" : origin.chain === "ethereum" ? "Ethereum" : origin.chain === "bitcoin" ? "Bitcoin" : "another chain";
  const asset = origin.asset === "eth" ? " (ETH)" : origin.asset === "btc" || origin.chain === "bitcoin" ? "" : " (USDC)";
  return {
    label: `Coming from ${from}${asset} via Rift (cross-chain)`,
    detail: "The funds are still on another chain. Versus the local Jupiter price, the gap is mainly the cost of bringing them over. Rift can use Jupiter on the Solana leg.",
  };
}
