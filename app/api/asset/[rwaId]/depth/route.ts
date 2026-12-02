import { getAsset } from "@/lib/asset";
import { depthCurve } from "@/lib/depth";
import { AppError, jsonError } from "@/lib/errors";
import { clientIp, rateLimit } from "@/lib/rate-limit";

export const dynamic = "force-dynamic";

export async function GET(request: Request, context: { params: Promise<{ rwaId: string }> }) {
  try {
    if (!rateLimit(`depth:${clientIp(request)}`, 12, 60_000)) {
      throw new AppError(429, "RATE", "Too many depth checks.");
    }
    const { rwaId } = await context.params;
    const mint = new URL(request.url).searchParams.get("mint") ?? "";
    const asset = await getAsset(rwaId);
    const version = asset.versions.find((item) => item.mint === mint);
    if (!version) throw new AppError(400, "MINT", "That mint is not a Solana version of this asset.");
    const curve = await depthCurve({
      mint,
      decimals: version.decimals,
      multiplier: version.multiplier,
      refUsd: asset.ref.value,
    });
    return Response.json(curve);
  } catch (error) {
    return jsonError(error);
  }
}
