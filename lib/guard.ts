import { guardDefaults } from "./guard.config";
import { formatPct, formatUsd } from "./format";
import type { GuardInput, GuardLevel, GuardReason, GuardVerdict } from "./types";

function push(reasons: GuardReason[], reason: GuardReason) {
  reasons.push(reason);
}

function highest(reasons: GuardReason[]): GuardLevel {
  if (reasons.some((r) => r.level === "BLOCK")) return "BLOCK";
  if (reasons.some((r) => r.level === "WARN")) return "WARN";
  return "OK";
}

/**
 * Guard puro. `deviation` e `refDisagreement` são frações (0,01 = 1%).
 * `thresholdPct` é X em pontos percentuais (1 = 1%).
 */
export function evaluateGuard(input: GuardInput): GuardVerdict {
  const reasons: GuardReason[] = [];
  const x = input.thresholdPct / 100;
  const dev = input.deviation;
  const refBit = input.refClock ? `ref. ${input.refClock}` : input.refLabel;

  if (input.quoteStale) {
    push(reasons, {
      code: "QUOTE_STALE",
      level: "BLOCK",
      message: "Quote expired. Refresh it before buying.",
    });
  }

  if (dev != null && Number.isFinite(dev)) {
    if (dev > x) {
      push(reasons, {
        code: "DEVIATION",
        level: "BLOCK",
        message: `Deviation ${formatPct(dev)} vs fair, above the ${input.thresholdPct.toLocaleString("en-US")}% limit (${refBit}).`,
      });
    } else if (dev > x / 2) {
      push(reasons, {
        code: "DEVIATION",
        level: "WARN",
        message: `Deviation ${formatPct(dev)} vs fair — past half of the ${input.thresholdPct.toLocaleString("en-US")}% limit (${refBit}).`,
      });
    }
  }

  if (input.poolsKnown && input.liquidityUsd != null) {
    const liq = input.liquidityUsd;
    const orderFrac = liq > 0 ? input.orderUsd / liq : Number.POSITIVE_INFINITY;
    if (liq < guardDefaults.thinPoolBlockUsd || orderFrac > guardDefaults.thinPoolOrderFraction) {
      const why =
        liq < guardDefaults.thinPoolBlockUsd
          ? `liquidity ${formatUsd(liq, 0)} (below ${formatUsd(guardDefaults.thinPoolBlockUsd, 0)})`
          : `the order is ${formatPct(orderFrac)} of ${formatUsd(liq, 0)} liquidity`;
      push(reasons, {
        code: "THIN_POOL",
        level: "BLOCK",
        message: `Thin pool: ${why}.`,
      });
    } else if (
      liq < guardDefaults.thinPoolWarnUsd ||
      (input.volume24hUsd != null && input.volume24hUsd < guardDefaults.thinVolumeWarnUsd)
    ) {
      const vol = input.volume24hUsd != null ? ` 24h volume ${formatUsd(input.volume24hUsd, 0)}.` : "";
      push(reasons, {
        code: "THIN_POOL",
        level: "WARN",
        message: `Liquidity ${formatUsd(liq, 0)} — the pool price may be stale.${vol}`,
      });
    }
  } else if (!input.poolsKnown) {
    push(reasons, {
      code: "THIN_POOL",
      level: "WARN",
      message: "Pool liquidity was unavailable for this check.",
    });
  }

  if (input.phase !== "REGULAR") {
    const extreme = dev != null && dev > x + guardDefaults.offHoursExtraBlock;
    const when = input.phase === "EXTENDED" ? "Extended hours" : "Market closed";
    push(reasons, {
      code: "OFF_HOURS",
      level: extreme ? "BLOCK" : "WARN",
      message: extreme
        ? `${when} and deviation ${formatPct(dev!)} is above the looser ${(input.thresholdPct + 1).toLocaleString("en-US")}% line. An off-hours premium this large is not a small timing gap.`
        : `${when}: the stock reference is not the regular session. A premium here can be the token market leaning into the open.`,
    });
  }

  if (!input.hasReference || input.onlyConsensus) {
    push(reasons, {
      code: "REF_UNCERTAIN",
      level: "WARN",
      message: input.onlyConsensus
        ? "The only reference is CoinGecko's tokenized consensus — the token market, not the stock. The guard will not return OK."
        : "No stock reference price. Deviation could not be measured.",
    });
  } else if (input.refDisagreement != null && input.refDisagreement > guardDefaults.refDisagree) {
    push(reasons, {
      code: "REF_UNCERTAIN",
      level: "WARN",
      message: `Reference sources disagree by ${formatPct(input.refDisagreement)}.`,
    });
  }

  if (input.multiplierPending) {
    push(reasons, {
      code: "MULTIPLIER_PENDING",
      level: "BLOCK",
      message: "The mint multiplier changes within 15 minutes. xStocks recommends pausing buys in that window.",
    });
  }

  if (input.paused || input.tradingHalted || input.frozenDefault) {
    const bits = [
      input.paused ? "mint paused" : null,
      input.tradingHalted ? "issuer halted trading" : null,
      input.frozenDefault ? "default token account is frozen (the issuer may require eligibility)" : null,
    ].filter(Boolean);
    push(reasons, {
      code: "TOKEN_RESTRICTED",
      level: "BLOCK",
      message: `Restricted token: ${bits.join("; ")}.`,
    });
  }

  let level = highest(reasons);
  if (level === "OK" && (input.onlyConsensus || !input.hasReference)) level = "WARN";

  return {
    level,
    reasons,
    thresholdPct: input.thresholdPct,
    deviation: dev,
  };
}

export function orderAllowed(verdict: GuardVerdict): boolean {
  return verdict.level !== "BLOCK";
}

export function verdictHeadline(level: GuardLevel): string {
  if (level === "BLOCK") return "Blocked";
  if (level === "WARN") return "Caution";
  return "Within the limit";
}
