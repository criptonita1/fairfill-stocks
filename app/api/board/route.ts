import { getBoard } from "@/lib/board";
import { jsonError, AppError } from "@/lib/errors";
import { clientIp, rateLimit } from "@/lib/rate-limit";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  try {
    if (!rateLimit(`board:${clientIp(request)}`, 30, 60_000)) {
      throw new AppError(429, "RATE", "Too many board refreshes. Wait a moment.");
    }
    return Response.json(await getBoard());
  } catch (error) {
    return jsonError(error);
  }
}
