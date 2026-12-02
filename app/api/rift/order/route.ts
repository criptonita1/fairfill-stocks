import { AppError, jsonError } from "@/lib/errors";
import { assertTradable, riftCreateOrder } from "@/lib/quotes";
import { clientIp, rateLimit } from "@/lib/rate-limit";
import { riftOrderSchema } from "@/lib/schemas";
import { HttpError } from "@/lib/http";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  try {
    if (!rateLimit(`rift-order:${clientIp(request)}`, 8, 60_000)) {
      throw new AppError(429, "RATE", "Muitos pedidos. Espere um instante.");
    }
    const body = riftOrderSchema.parse(await request.json());
    const { snap, verdict } = await assertTradable(body.snapshotToken, body.thresholdPct);
    if (snap.provider !== "rift" && snap.provider !== "rift-restricted") {
      throw new AppError(400, "PROVIDER", "Esta cotação não é da Rift.");
    }
    if (!snap.quoteId || snap.recorded) {
      throw new AppError(409, "RECORDED", "Amostra gravada não abre ordem real. Atualize a cotação ao vivo.");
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
        let message = "A Rift não criou a ordem.";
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
      return Response.json({ error: "Pedido inválido.", code: "VALIDATION" }, { status: 400 });
    }
    return jsonError(error);
  }
}
