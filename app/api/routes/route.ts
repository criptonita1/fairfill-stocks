import { jsonError } from "@/lib/errors";
import { compareRoutes } from "@/lib/quotes";
import { clientIp, rateLimit } from "@/lib/rate-limit";
import { routesSchema } from "@/lib/schemas";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  try {
    if (!rateLimit(`routes:${clientIp(request)}`, 20, 60_000)) {
      return Response.json({ error: "Muitas cotações. Espere um instante.", code: "RATE" }, { status: 429 });
    }
    const body = routesSchema.parse(await request.json());
    const result = await compareRoutes(body);
    return Response.json(result);
  } catch (error) {
    if (error instanceof Error && error.name === "ZodError") {
      return Response.json({ error: "Pedido inválido.", code: "VALIDATION" }, { status: 400 });
    }
    return jsonError(error);
  }
}
