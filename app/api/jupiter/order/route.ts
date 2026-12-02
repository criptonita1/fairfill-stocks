import { AppError, jsonError } from "@/lib/errors";
import { orderAllowed } from "@/lib/guard";
import { assertTradable, guardFreshOutput, jupiterOrder } from "@/lib/quotes";
import { originById } from "@/lib/origins";
import { clientIp, rateLimit } from "@/lib/rate-limit";
import { jupiterOrderSchema } from "@/lib/schemas";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  try {
    if (!rateLimit(`jup-order:${clientIp(request)}`, 12, 60_000)) {
      throw new AppError(429, "RATE", "Too many transaction requests. Wait a moment.");
    }
    const body = jupiterOrderSchema.parse(await request.json());
    const { snap } = await assertTradable(body.snapshotToken, body.thresholdPct);
    if (snap.provider !== "jupiter") throw new AppError(400, "PROVIDER", "This quote is not a Jupiter quote.");
    if (snap.comparison) {
      throw new AppError(400, "COMPARISON", "This card is only a comparison. Switch the origin to USDC or SOL on Solana to sign.");
    }
    const origin = originById(snap.originId);
    if (!origin?.jupiter || !origin.mint || !snap.amountInRaw) {
      throw new AppError(400, "ORIGIN", "Jupiter only builds a transaction for USDC or SOL on Solana.");
    }

    const fresh = await jupiterOrder({
      inputMint: origin.mint,
      outputMint: snap.mint,
      amount: snap.amountInRaw,
      taker: body.taker,
    });
    if (!fresh.transaction || !fresh.outAmount) {
      throw new AppError(422, fresh.errorCode || "JUPITER", fresh.errorMessage || fresh.error || "Jupiter did not return a transaction. Check the balance and the network.");
    }
    const costUsd = typeof fresh.inUsdValue === "number" ? fresh.inUsdValue : snap.costUsd;
    const verdict = guardFreshOutput(snap, body.thresholdPct, fresh.outAmount, costUsd);
    if (!orderAllowed(verdict)) {
      throw new AppError(403, "BLOCK", "The server refused the transaction: the guard is BLOCK on the fresh quote.", { verdict });
    }
    return Response.json({
      transaction: fresh.transaction,
      requestId: fresh.requestId,
      inAmount: fresh.inAmount,
      outAmount: fresh.outAmount,
      verdict,
    });
  } catch (error) {
    if (error instanceof Error && error.name === "ZodError") {
      return Response.json({ error: "Invalid request.", code: "VALIDATION" }, { status: 400 });
    }
    return jsonError(error);
  }
}
