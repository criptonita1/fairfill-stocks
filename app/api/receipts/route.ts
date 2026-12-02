import { AppError, jsonError } from "@/lib/errors";
import { readSnapshot } from "@/lib/quotes";
import { buildReceipt, signReceipt } from "@/lib/receipt";
import { clientIp, rateLimit } from "@/lib/rate-limit";
import { receiptSchema } from "@/lib/schemas";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  try {
    if (!rateLimit(`receipt:${clientIp(request)}`, 20, 60_000)) {
      throw new AppError(429, "RATE", "Muitos recibos.");
    }
    const body = receiptSchema.parse(await request.json());
    const snap = readSnapshot(body.snapshotToken);
    const receipt = buildReceipt(snap, body.thresholdPct, {
      signature: body.signature,
      riftOrderId: body.riftOrderId,
      riftStatus: body.riftStatus,
      depositTx: body.depositTx,
      payoutTx: body.payoutTx,
      actualOutHuman: body.actualOutHuman,
    });
    return Response.json({ receipt, token: signReceipt(receipt) });
  } catch (error) {
    if (error instanceof Error && error.name === "ZodError") {
      return Response.json({ error: "Pedido inválido.", code: "VALIDATION" }, { status: 400 });
    }
    if (error instanceof Error && error.message.includes("assinatura")) {
      return jsonError(new AppError(400, "BAD_SNAPSHOT", "Cotação inválida."));
    }
    return jsonError(error);
  }
}
