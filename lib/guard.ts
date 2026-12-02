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
      message: "Cotação expirou. Recote antes de comprar.",
    });
  }

  if (dev != null && Number.isFinite(dev)) {
    if (dev > x) {
      push(reasons, {
        code: "DEVIATION",
        level: "BLOCK",
        message: `Desvio ${formatPct(dev)} vs. justo, acima do limite de ${input.thresholdPct.toLocaleString("pt-BR")}% (${refBit}).`,
      });
    } else if (dev > x / 2) {
      push(reasons, {
        code: "DEVIATION",
        level: "WARN",
        message: `Desvio ${formatPct(dev)} vs. justo — passou da metade do limite de ${input.thresholdPct.toLocaleString("pt-BR")}% (${refBit}).`,
      });
    }
  }

  if (input.poolsKnown && input.liquidityUsd != null) {
    const liq = input.liquidityUsd;
    const orderFrac = liq > 0 ? input.orderUsd / liq : Number.POSITIVE_INFINITY;
    if (liq < guardDefaults.thinPoolBlockUsd || orderFrac > guardDefaults.thinPoolOrderFraction) {
      const why =
        liq < guardDefaults.thinPoolBlockUsd
          ? `liquidez de ${formatUsd(liq, 0)} (abaixo de ${formatUsd(guardDefaults.thinPoolBlockUsd, 0)})`
          : `a ordem é ${formatPct(orderFrac)} da liquidez de ${formatUsd(liq, 0)}`;
      push(reasons, {
        code: "THIN_POOL",
        level: "BLOCK",
        message: `Pool fino: ${why}.`,
      });
    } else if (
      liq < guardDefaults.thinPoolWarnUsd ||
      (input.volume24hUsd != null && input.volume24hUsd < guardDefaults.thinVolumeWarnUsd)
    ) {
      const vol =
        input.volume24hUsd != null ? ` Volume 24h ${formatUsd(input.volume24hUsd, 0)}.` : "";
      push(reasons, {
        code: "THIN_POOL",
        level: "WARN",
        message: `Liquidez de ${formatUsd(liq, 0)} — o preço do pool pode estar velho.${vol}`,
      });
    }
  } else if (!input.poolsKnown) {
    push(reasons, {
      code: "THIN_POOL",
      level: "WARN",
      message: "Liquidez dos pools indisponível nesta consulta.",
    });
  }

  if (input.phase !== "REGULAR") {
    const extreme = dev != null && dev > x + guardDefaults.offHoursExtraBlock;
    const when = input.phase === "EXTENDED" ? "horário estendido" : "mercado fechado";
    push(reasons, {
      code: "OFF_HOURS",
      level: extreme ? "BLOCK" : "WARN",
      message: extreme
        ? `${when[0]!.toUpperCase()}${when.slice(1)} e desvio ${formatPct(dev!)} acima do limite folgado (${(input.thresholdPct + 1).toLocaleString("pt-BR")}%). Prêmio fora do pregão não é erro pequeno.`
        : `${when[0]!.toUpperCase()}${when.slice(1)}: a referência da ação não é o pregão regular. Um prêmio aqui pode ser o mercado antecipando a abertura.`,
    });
  }

  if (!input.hasReference || input.onlyConsensus) {
    push(reasons, {
      code: "REF_UNCERTAIN",
      level: "WARN",
      message: input.onlyConsensus
        ? "A única referência é o consenso tokenizado da CoinGecko — preço do mercado dos tokens, não da ação. O guard não emite OK."
        : "Sem preço de referência da ação. O desvio não pôde ser medido.",
    });
  } else if (input.refDisagreement != null && input.refDisagreement > guardDefaults.refDisagree) {
    push(reasons, {
      code: "REF_UNCERTAIN",
      level: "WARN",
      message: `Fontes de referência divergem ${formatPct(input.refDisagreement)}.`,
    });
  }

  if (input.multiplierPending) {
    push(reasons, {
      code: "MULTIPLIER_PENDING",
      level: "BLOCK",
      message: "O multiplicador do mint muda em até 15 minutos. A xStocks recomenda pausar a compra nessa janela.",
    });
  }

  if (input.paused || input.tradingHalted || input.frozenDefault) {
    const bits = [
      input.paused ? "mint pausado" : null,
      input.tradingHalted ? "negociação suspensa pelo emissor" : null,
      input.frozenDefault ? "conta padrão congelada (pode exigir elegibilidade do emissor)" : null,
    ].filter(Boolean);
    push(reasons, {
      code: "TOKEN_RESTRICTED",
      level: "BLOCK",
      message: `Token restrito: ${bits.join("; ")}.`,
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
  if (level === "BLOCK") return "Bloqueado";
  if (level === "WARN") return "Atenção";
  return "Dentro do limite";
}
