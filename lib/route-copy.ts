import type { Origin } from "./origins";

export function jupiterCopy(origin: Origin, comparison: boolean): { label: string; detail: string } {
  if (comparison || origin.chain !== "solana") {
    return {
      label: "Já na Solana (USDC) via Jupiter",
      detail: "Comparação: o mesmo valor se o USDC já estivesse na Solana. Não é o ponto de partida escolhido.",
    };
  }
  const asset = origin.asset === "sol" ? "SOL" : "USDC";
  return {
    label: `Já na Solana (${asset}) via Jupiter`,
    detail: "O dinheiro já está na Solana. É um swap local, sem trazer fundos de outra rede.",
  };
}

export function riftCopy(origin: Origin, restricted: boolean): { label: string; detail: string } {
  if (restricted) {
    return {
      label: "Mesma origem, só a Orca",
      detail: "A mesma vinda, com a cotação da Rift restrita ao venue Orca. Não é outro ponto de partida.",
    };
  }
  if (origin.chain === "solana") {
    const asset = origin.asset === "sol" ? "SOL" : "USDC";
    return {
      label: `Já na Solana (${asset}), cotado pela Rift`,
      detail: "Os fundos já estão na Solana. Aqui a Rift não cobra a vinda de outra rede. A perna Solana pode ser o próprio Jupiter.",
    };
  }
  const from =
    origin.chain === "base"
      ? "da Base"
      : origin.chain === "ethereum"
        ? "da Ethereum"
        : origin.chain === "bitcoin"
          ? "do Bitcoin"
          : "de outra rede";
  const asset = origin.asset === "eth" ? " (ETH)" : origin.asset === "btc" ? "" : " (USDC)";
  return {
    label: `Vindo ${from}${origin.chain === "bitcoin" ? "" : asset} via Rift (cross-chain)`,
    detail: "O dinheiro ainda está em outra rede. A diferença para o Jupiter local é sobretudo o custo de trazer os fundos. Na perna Solana a Rift pode usar o próprio Jupiter.",
  };
}
