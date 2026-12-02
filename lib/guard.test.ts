import { describe, expect, it } from "vitest";
import { evaluateGuard, orderAllowed } from "./guard";
import type { GuardInput } from "./types";

function base(over: Partial<GuardInput> = {}): GuardInput {
  return {
    deviation: 0.002,
    liquidityUsd: 2_000_000,
    volume24hUsd: 1_000_000,
    orderUsd: 100,
    poolsKnown: true,
    phase: "REGULAR",
    refDisagreement: 0.002,
    onlyConsensus: false,
    hasReference: true,
    multiplierPending: false,
    paused: false,
    tradingHalted: false,
    frozenDefault: false,
    quoteStale: false,
    thresholdPct: 1,
    refLabel: "Yahoo",
    refClock: "19:45",
    ...over,
  };
}

describe("guard", () => {
  it("deixa passar um desvio pequeno no pregão", () => {
    const verdict = evaluateGuard(base());
    expect(verdict.level).toBe("OK");
    expect(orderAllowed(verdict)).toBe(true);
  });

  it("avisa na metade do limite e bloqueia acima de X", () => {
    expect(evaluateGuard(base({ deviation: 0.007 })).level).toBe("WARN");
    const blocked = evaluateGuard(base({ deviation: 0.015 }));
    expect(blocked.level).toBe("BLOCK");
    expect(blocked.reasons.some((reason) => reason.code === "DEVIATION" && reason.level === "BLOCK")).toBe(true);
    expect(orderAllowed(blocked)).toBe(false);
  });

  it("o limiar da UI muda o veredito", () => {
    const expensive = base({ deviation: 0.012 });
    expect(evaluateGuard(expensive).level).toBe("BLOCK");
    expect(evaluateGuard({ ...expensive, thresholdPct: 2 }).level).toBe("WARN");
    expect(evaluateGuard({ ...expensive, thresholdPct: 5 }).level).toBe("OK");
  });

  it("bloqueia pool fino e avisa liquidez ou volume baixos", () => {
    expect(evaluateGuard(base({ liquidityUsd: 45 })).reasons).toEqual(
      expect.arrayContaining([expect.objectContaining({ code: "THIN_POOL", level: "BLOCK" })]),
    );
    expect(evaluateGuard(base({ liquidityUsd: 100_000, orderUsd: 3_000 })).level).toBe("BLOCK");
    expect(evaluateGuard(base({ liquidityUsd: 50_000, volume24hUsd: 80_000 })).level).toBe("WARN");
    expect(evaluateGuard(base({ liquidityUsd: 150_000, volume24hUsd: 5_000 })).level).toBe("WARN");
  });

  it("trata fora do horário como aviso e só bloqueia se o desvio passar de X + 1pp", () => {
    const quiet = evaluateGuard(base({ phase: "CLOSED", deviation: 0.002 }));
    expect(quiet.level).toBe("WARN");
    expect(quiet.reasons.some((reason) => reason.code === "OFF_HOURS")).toBe(true);
    const wild = evaluateGuard(base({ phase: "EXTENDED", deviation: 0.025 }));
    expect(wild.reasons.some((reason) => reason.code === "OFF_HOURS" && reason.level === "BLOCK")).toBe(true);
    expect(wild.level).toBe("BLOCK");
  });

  it("não emite OK só com o consenso tokenizado", () => {
    const verdict = evaluateGuard(base({ onlyConsensus: true, refDisagreement: null }));
    expect(verdict.level).not.toBe("OK");
    expect(verdict.reasons.some((reason) => reason.code === "REF_UNCERTAIN")).toBe(true);
  });

  it("bloqueia multiplicador iminente, token restrito e cotação velha", () => {
    expect(evaluateGuard(base({ multiplierPending: true })).level).toBe("BLOCK");
    expect(evaluateGuard(base({ paused: true })).reasons.some((reason) => reason.code === "TOKEN_RESTRICTED")).toBe(true);
    expect(evaluateGuard(base({ frozenDefault: true })).level).toBe("BLOCK");
    expect(evaluateGuard(base({ quoteStale: true })).level).toBe("BLOCK");
    expect(evaluateGuard(base({ refDisagreement: 0.02 })).reasons.some((reason) => reason.code === "REF_UNCERTAIN")).toBe(true);
  });
});
