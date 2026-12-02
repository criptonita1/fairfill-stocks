export type MintState = {
  decimals: number | null;
  multiplier: number | null;
  newMultiplier: number | null;
  effectiveAtSec: number | null;
  paused: boolean;
  frozenDefault: boolean;
  known: boolean;
};

type Extension = { extension?: string; state?: Record<string, unknown> };

export function parseMintInfo(info: { decimals?: number; extensions?: Extension[] } | null | undefined): MintState {
  if (!info) {
    return {
      decimals: null,
      multiplier: null,
      newMultiplier: null,
      effectiveAtSec: null,
      paused: false,
      frozenDefault: false,
      known: false,
    };
  }
  const extensions = info.extensions ?? [];
  const scaled = extensions.find((ext) => ext.extension === "scaledUiAmountConfig" || ext.extension === "scaledUiAmount");
  const pause = extensions.find((ext) => ext.extension === "pausableConfig");
  const account = extensions.find((ext) => ext.extension === "defaultAccountState");
  const accountState = String(account?.state?.accountState ?? "");
  return {
    decimals: typeof info.decimals === "number" ? info.decimals : null,
    multiplier: positive(scaled?.state?.multiplier),
    newMultiplier: positive(scaled?.state?.newMultiplier),
    effectiveAtSec: unix(scaled?.state?.newMultiplierEffectiveTimestamp),
    paused: pause?.state?.paused === true,
    frozenDefault: accountState === "frozen",
    known: true,
  };
}

function positive(value: unknown): number | null {
  const n = typeof value === "string" || typeof value === "number" ? Number(value) : NaN;
  return Number.isFinite(n) && n > 0 ? n : null;
}

function unix(value: unknown): number | null {
  const n = typeof value === "string" || typeof value === "number" ? Number(value) : NaN;
  return Number.isFinite(n) && n > 0 ? n : null;
}
