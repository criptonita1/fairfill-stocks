import "server-only";
import { cached } from "./cache";
import { dataMode, solanaRpcUrl } from "./env";
import { parseMintInfo, type MintState } from "./mint-parse";
import { recordedBundle } from "./recorded";

export type { MintState };
export { parseMintInfo };

export async function readMint(mint: string): Promise<{ state: MintState; recorded: boolean }> {
  const recorded = (recordedBundle().mints as Record<string, { decimals?: number; multiplier?: number; newMultiplier?: number; newMultiplierEffectiveTimestamp?: number; paused?: boolean; defaultAccountState?: string }>)[mint];
  const fromRecorded = (): MintState =>
    parseMintInfo(
      recorded
        ? {
            decimals: recorded.decimals,
            extensions: [
              {
                extension: "scaledUiAmountConfig",
                state: {
                  multiplier: recorded.multiplier,
                  newMultiplier: recorded.newMultiplier,
                  newMultiplierEffectiveTimestamp: recorded.newMultiplierEffectiveTimestamp,
                },
              },
              { extension: "pausableConfig", state: { paused: recorded.paused } },
              { extension: "defaultAccountState", state: { accountState: recorded.defaultAccountState } },
            ],
          }
        : null,
    );

  if (dataMode() === "replay") return { state: fromRecorded(), recorded: Boolean(recorded) };

  try {
    const state = await cached(`mint:${mint}`, 60_000, async () => {
      const rpc = solanaRpcUrl();
      const response = await fetch(rpc, {
        method: "POST",
        headers: { "content-type": "application/json" },
        cache: "no-store",
        signal: AbortSignal.timeout(12_000),
        body: JSON.stringify({
          jsonrpc: "2.0",
          id: 1,
          method: "getAccountInfo",
          params: [mint, { encoding: "jsonParsed" }],
        }),
      });
      if (!response.ok) throw new Error(`rpc ${response.status}`);
      const payload = (await response.json()) as {
        result?: { value?: { data?: { parsed?: { info?: Parameters<typeof parseMintInfo>[0] } } } };
      };
      return parseMintInfo(payload.result?.value?.data?.parsed?.info);
    });
    return { state, recorded: false };
  } catch (error) {
    if (dataMode() === "live") throw error;
    return { state: fromRecorded(), recorded: Boolean(recorded) };
  }
}
