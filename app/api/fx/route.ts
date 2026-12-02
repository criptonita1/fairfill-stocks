import { getSpotPrices } from "@/lib/coingecko";
import { jsonError, AppError } from "@/lib/errors";
import { clientIp, rateLimit } from "@/lib/rate-limit";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  try {
    if (!rateLimit(`fx:${clientIp(request)}`, 60, 60_000)) {
      throw new AppError(429, "RATE", "Muitas consultas de câmbio.");
    }
    const currency = new URL(request.url).searchParams.get("c") ?? "BRL";
    if (!["USD", "BRL", "MXN"].includes(currency)) {
      throw new AppError(400, "CURRENCY", "Moeda aceita: USD, BRL ou MXN.");
    }
    const spot = await getSpotPrices();
    const rate = currency === "BRL" ? spot.tether.brl : currency === "MXN" ? spot.tether.mxn : 1;
    return Response.json({
      currency,
      rate,
      usd: spot.tether.usd,
      brl: spot.tether.brl,
      mxn: spot.tether.mxn,
      recorded: spot.recorded,
    });
  } catch (error) {
    return jsonError(error);
  }
}
