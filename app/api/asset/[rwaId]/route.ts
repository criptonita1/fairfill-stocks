import { getAsset } from "@/lib/asset";
import { jsonError } from "@/lib/errors";
import { clientIp, rateLimit } from "@/lib/rate-limit";

export const dynamic = "force-dynamic";

export async function GET(request: Request, context: { params: Promise<{ rwaId: string }> }) {
  try {
    if (!rateLimit(`asset:${clientIp(request)}`, 40, 60_000)) {
      return Response.json({ error: "Muitas consultas. Espere um instante.", code: "RATE" }, { status: 429 });
    }
    const { rwaId } = await context.params;
    const asset = await getAsset(rwaId);
    return Response.json(asset);
  } catch (error) {
    return jsonError(error);
  }
}
