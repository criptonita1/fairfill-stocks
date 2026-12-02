import { AppError, jsonError } from "@/lib/errors";
import { assertTradable, jupiterExecute } from "@/lib/quotes";
import { clientIp, rateLimit } from "@/lib/rate-limit";
import { jupiterExecuteSchema } from "@/lib/schemas";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  try {
    if (!rateLimit(`jup-exec:${clientIp(request)}`, 12, 60_000)) {
      throw new AppError(429, "RATE", "Muitas execuções. Espere um instante.");
    }
    const body = jupiterExecuteSchema.parse(await request.json());
    const { snap } = await assertTradable(body.snapshotToken, body.thresholdPct);
    if (snap.provider !== "jupiter" || snap.comparison) {
      throw new AppError(400, "PROVIDER", "Esta cotação não pode ser executada no Jupiter.");
    }
    const result = await jupiterExecute({
      signedTransaction: body.signedTransaction,
      requestId: body.requestId,
    });
    return Response.json(result);
  } catch (error) {
    if (error instanceof Error && error.name === "ZodError") {
      return Response.json({ error: "Pedido inválido.", code: "VALIDATION" }, { status: 400 });
    }
    return jsonError(error);
  }
}
