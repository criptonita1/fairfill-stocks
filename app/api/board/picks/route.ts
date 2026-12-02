import { getBoardPicks } from "@/lib/board";
import { AppError, jsonError } from "@/lib/errors";
import { clientIp, rateLimit } from "@/lib/rate-limit";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  try {
    if (!rateLimit(`picks:${clientIp(request)}`, 20, 60_000)) {
      throw new AppError(429, "RATE", "Too many listing lookups.");
    }
    const ids = (new URL(request.url).searchParams.get("ids") ?? "")
      .split(",")
      .map((id) => id.trim())
      .filter(Boolean)
      .slice(0, 6);
    if (!ids.length) return Response.json({ picks: [] });
    return Response.json({ picks: await getBoardPicks(ids) });
  } catch (error) {
    return jsonError(error);
  }
}
