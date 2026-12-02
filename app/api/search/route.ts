import { getCatalog, searchCatalog } from "@/lib/coingecko";
import { AppError, jsonError } from "@/lib/errors";
import { clientIp, rateLimit } from "@/lib/rate-limit";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  try {
    if (!rateLimit(`search:${clientIp(request)}`, 60, 60_000)) {
      throw new AppError(429, "RATE", "Muitas buscas. Espere um instante.");
    }
    const query = new URL(request.url).searchParams.get("q") ?? "";
    if (query.length > 40) throw new AppError(400, "QUERY", "Busca muito longa.");
    if (query.trim().length < 1) return Response.json({ query, results: [], recorded: false });
    const catalog = await getCatalog();
    return Response.json({
      query,
      results: searchCatalog(catalog.items, query),
      recorded: catalog.recorded,
    });
  } catch (error) {
    return jsonError(error);
  }
}
