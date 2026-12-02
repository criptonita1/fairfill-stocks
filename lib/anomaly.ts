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

  const parts = ["Anomalous quote, blocked."];
  if (versusLocal && input.localShares != null) {
    parts.push(
      `You would receive ${formatShares(input.sharesOut)} tokens, less than half of the ${formatShares(input.localShares)} the local Solana swap returns for the same amount.`,
    );
  } else if (input.deviation != null) {
    parts.push(`Deviation versus fair is ${formatPct(input.deviation)}.`);
  }
  parts.push("This is not the cost of bringing funds from another chain.");
  return parts.join(" ");
}
