import { formatPct, formatShares } from "./format";

/** Metade do que o justo ou o swap local entregaria já não é “custo de ponte”. */
const HALF = 0.5;
const WILD_DEVIATION = 0.5;

export function anomalousFillReason(input: {
  sharesOut: number;
  fairShares: number | null;
  localShares: number | null;
  deviation: number | null;
}): string | null {
  const versusLocal =
    input.localShares != null && input.localShares > 0 && input.sharesOut < input.localShares * HALF;
  const versusFair =
    input.fairShares != null && input.fairShares > 0 && input.sharesOut < input.fairShares * HALF;
  const wild = input.deviation != null && input.deviation > WILD_DEVIATION;
  if (!versusLocal && !versusFair && !wild) return null;

  const parts = ["Cotação anômala, bloqueada."];
  if (versusLocal && input.localShares != null) {
    parts.push(
      `Chegam ${formatShares(input.sharesOut)} tokens, menos da metade dos ${formatShares(input.localShares)} que o swap local na Solana entrega para o mesmo valor.`,
    );
  } else if (input.deviation != null) {
    parts.push(`O desvio contra o justo é ${formatPct(input.deviation)}.`);
  }
  parts.push("Isso não é o custo de trazer fundos de outra rede.");
  return parts.join(" ");
}
