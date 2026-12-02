import { tokenHistory } from "@/lib/history";
import { AppError, jsonError } from "@/lib/errors";
import { clientIp, rateLimit } from "@/lib/rate-limit";

export const dynamic = "force-dynamic";

export async function GET(request: Request, context: { params: Promise<{ rwaId: string }> }) {
  try {
    if (!rateLimit(`hist:${clientIp(request)}`, 30, 60_000)) {
      throw new AppError(429, "RATE", "Too many chart requests.");
    }
    const { rwaId } = await context.params;
    const url = new URL(request.url);
    const mint = url.searchParams.get("mint") ?? "";
    const ticker = (url.searchParams.get("ticker") ?? rwaId).toUpperCase();
    if (!/^[1-9A-HJ-NP-Za-km-z]{32,44}$/.test(mint)) {
      throw new AppError(400, "MINT", "Missing Solana mint for the chart.");
    }
    return Response.json(await tokenHistory(mint, ticker));
  } catch (error) {
    return jsonError(error);
  }
}
