import "server-only";
import { deviation, effectiveUsd, humanAmount, sharesFromRaw, toRawAmount } from "./fair";
import { getSpotPrices } from "./coingecko";
import { jupiterOrder } from "./quotes";
import { USDC_MINT } from "./origins";

const NOTIONALS = [100, 1_000, 10_000];

export async function depthCurve(input: { mint: string; decimals: number; multiplier: number; refUsd: number | null }) {
  const spot = await getSpotPrices();
  const points = [];
  for (const usd of NOTIONALS) {
    const human = humanAmount(usd, spot.usdc);
    if (human == null) {
      points.push({ usd, available: false, reason: "USDC price unavailable" });
      continue;
    }
    try {
      const quote = await jupiterOrder({
        inputMint: USDC_MINT,
        outputMint: input.mint,
        amount: toRawAmount(human, 6),
      });
      if (!quote.outAmount) {
        points.push({ usd, available: false, reason: quote.errorMessage || "No Jupiter route" });
        continue;
      }
      const shares = sharesFromRaw(quote.outAmount, input.decimals, input.multiplier);
      const cost = typeof quote.inUsdValue === "number" ? quote.inUsdValue : usd;
      const eff = effectiveUsd(cost, shares);
      const dev = eff != null && input.refUsd ? deviation(eff, input.refUsd) : null;
      points.push({
        usd,
        available: true,
        shares,
        effective: eff,
        deviation: dev,
        impact: typeof quote.priceImpact === "number" ? quote.priceImpact : null,
        feeBps: quote.feeBps ?? null,
      });
    } catch {
      points.push({ usd, available: false, reason: "Jupiter did not answer" });
    }
  }
  return { points, recorded: spot.recorded };
}
