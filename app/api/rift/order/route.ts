import { AppError, jsonError } from "@/lib/errors";
import { assertTradable, riftCreateOrder } from "@/lib/quotes";
import { clientIp, rateLimit } from "@/lib/rate-limit";
import { riftOrderSchema } from "@/lib/schemas";
import { HttpError } from "@/lib/http";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  try {
    if (!rateLimit(`rift-order:${clientIp(request)}`, 8, 60_000)) {
      throw new AppError(429, "RATE", "Too many requests. Wait a moment.");
    }
    const body = riftOrderSchema.parse(await request.json());
    const { snap, verdict } = await assertTradable(body.snapshotToken, body.thresholdPct);
    if (snap.provider !== "rift" && snap.provider !== "rift-restricted") {
      throw new AppError(400, "PROVIDER", "This quote is not a Rift quote.");
    }
    if (!snap.quoteId || snap.recorded) {
      throw new AppError(409, "RECORDED", "A recorded sample cannot open a real order. Refresh a live quote.");
    }
    try {
      const order = await riftCreateOrder({
        quote_id: snap.quoteId,
        to_address: body.toAddress,
        ...(body.refundAddress ? { refund_address: body.refundAddress } : {}),
      });
      return Response.json({ order, verdict });
    } catch (error) {
      if (error instanceof HttpError) {
        let message = "Rift did not create the order.";
        try {
          const parsed = JSON.parse(error.body) as { error?: string };
          if (parsed.error) message = parsed.error;
        } catch {
          /* keep generic */
        }
        throw new AppError(error.status === 422 ? 422 : 502, "RIFT", message);
      }
      throw error;
    }
  } catch (error) {
    if (error instanceof Error && error.name === "ZodError") {
      return Response.json({ error: "Invalid request.", code: "VALIDATION" }, { status: 400 });
    }
    return jsonError(error);
  }
}
