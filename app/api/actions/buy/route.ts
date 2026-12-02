import { actionHeaders, actionJson } from "@/lib/action-headers";
import { getAsset } from "@/lib/asset";
import { orderAllowed } from "@/lib/guard";
import { compareRoutes, guardFreshOutput, jupiterOrder, readSnapshot } from "@/lib/quotes";
import { originById } from "@/lib/origins";

export const dynamic = "force-dynamic";

const pubkey = /^[1-9A-HJ-NP-Za-km-z]{32,44}$/;

function readQuery(request: Request) {
  const url = new URL(request.url);
  const mint = url.searchParams.get("mint") ?? "";
  const rwaId = url.searchParams.get("rwaId") ?? "";
  const usd = Number(url.searchParams.get("usd") ?? "100");
  return { mint, rwaId, usd: Number.isFinite(usd) ? Math.min(500, Math.max(1, usd)) : 100 };
}

export function OPTIONS() {
  return new Response(null, { status: 204, headers: actionHeaders() });
}

export async function GET(request: Request) {
  const { mint, rwaId, usd } = readQuery(request);
  const origin = new URL(request.url).origin;
  let title = "Buy a tokenized stock at a fair price";
  let description = "FairFill checks the premium versus the real stock and will not build a transaction when the guard blocks.";
  if (rwaId && pubkey.test(mint)) {
    try {
      const asset = await getAsset(rwaId);
      const version = asset.versions.find((item) => item.mint === mint);
      if (version) {
        title = `Buy ${version.symbol.toUpperCase()} at a fair price`;
        description = `${asset.name} on Solana via ${version.issuerName}. Default $${usd}. The guard blocks thin pools, stale quotes, and large premiums.`;
      }
    } catch {
      /* keep the generic title */
    }
  }
  const href = `${origin}/api/actions/buy?mint=${encodeURIComponent(mint)}&rwaId=${encodeURIComponent(rwaId)}&usd=${usd}`;
  return actionJson({
    type: "action",
    icon: `${origin}/icon.svg`,
    title,
    description,
    label: "Check fair price",
    links: {
      actions: [
        {
          label: `Buy about $${usd}`,
          href,
          parameters: [
            { name: "usd", label: "Dollars of USDC already on Solana", required: false },
          ],
        },
      ],
    },
  });
}

export async function POST(request: Request) {
  const query = readQuery(request);
  let account = "";
  let usd = query.usd;
  try {
    const body = (await request.json()) as { account?: string; data?: { usd?: string } };
    account = body.account ?? "";
    if (body.data?.usd) {
      const next = Number(body.data.usd);
      if (Number.isFinite(next)) usd = Math.min(500, Math.max(1, next));
    }
  } catch {
    return actionJson({ message: "Send the wallet account in the body." }, 400);
  }
  if (!pubkey.test(account) || !pubkey.test(query.mint) || !query.rwaId) {
    return actionJson({ message: "Need a Solana account, a mint, and an rwa id." }, 400);
  }
  try {
    const compared = await compareRoutes({
      rwaId: query.rwaId,
      mint: query.mint,
      originId: "solana.usdc",
      amount: usd,
      currency: "USD",
      thresholdPct: 1,
    });
    const route = compared.routes.find((item) => item.provider === "jupiter");
    if (!route?.available || route.anomalous || !route.snapshotToken || route.verdict.level === "BLOCK") {
      const reason = route?.anomalousReason || route?.verdict.reasons.map((item) => item.message).join(" ") || route?.unavailableReason || "No fair route.";
      return actionJson({ message: `Blocked. ${reason}` }, 400);
    }
    const origin = originById("solana.usdc");
    if (!origin?.mint || !route.amountInRaw) return actionJson({ message: "USDC on Solana is not configured." }, 400);
    const fresh = await jupiterOrder({
      inputMint: origin.mint,
      outputMint: query.mint,
      amount: route.amountInRaw,
      taker: account,
    });
    if (!fresh.transaction || !fresh.outAmount) {
      return actionJson({ message: fresh.errorMessage || fresh.error || "Jupiter did not build a transaction." }, 400);
    }
    const verdict = guardFreshOutput(
      readSnapshot(route.snapshotToken),
      1,
      fresh.outAmount,
      typeof fresh.inUsdValue === "number" ? fresh.inUsdValue : route.amountInUsd,
    );
    if (!orderAllowed(verdict)) {
      return actionJson({ message: `Blocked. ${verdict.reasons.map((item) => item.message).join(" ")}` }, 400);
    }
    return actionJson({
      transaction: fresh.transaction,
      message: `Sign to buy about $${usd} of this token if it is still within 1% of fair. Data by CoinGecko API.`,
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Could not build the action.";
    return actionJson({ message }, 400);
  }
}
