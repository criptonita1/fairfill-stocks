import { describe, expect, it } from "vitest";
import {
  deviation,
  effectiveMultiplier,
  effectiveUsd,
  multiplierPending,
  sharesFromHuman,
  sharesFromRaw,
  tokenPremium,
} from "./fair";

describe("preço justo", () => {
  it("desfaz o prêmio falso do KOx quando aplica o multiplicador", () => {
    const ref = 94.16;
    const pool = 96.14;
    const multiplier = 1.0265;
    const naive = tokenPremium(pool, ref, 1);
    const adjusted = tokenPremium(pool, ref, multiplier);
    expect(naive).toBeCloseTo(0.021, 3);
    expect(adjusted).toBeCloseTo(pool / (ref * multiplier) - 1, 6);
    expect(adjusted).toBeLessThan(0);
    expect(adjusted!).toBeGreaterThan(-0.01);
  });

  it("converte a saída bruta do Jupiter em ações equivalentes", () => {
    const shares = sharesFromRaw("23672403", 8, 1);
    expect(shares).toBeCloseTo(0.23672403, 8);
    const cost = 99.96108283023825;
    const eff = effectiveUsd(cost, shares);
    expect(eff).toBeCloseTo(cost / shares, 6);
    expect(deviation(eff!, 421.95)).toBeCloseTo(eff! / 421.95 - 1, 6);
  });

  it("trata a saída formatada da Rift como quantidade humana", () => {
    expect(sharesFromHuman(0.23610575, 1)).toBeCloseTo(0.23610575, 8);
    expect(sharesFromHuman(0.23610575, 1.0265)).toBeCloseTo(0.23610575 * 1.0265, 8);
  });

  it("troca o multiplicador só depois do timestamp e marca a janela de 15 min", () => {
    const at = 1796175000;
    const before = at * 1000 - 60_000;
    const after = at * 1000 + 1_000;
    expect(effectiveMultiplier(before, 1.0017, 1.00282, at)).toBeCloseTo(1.0017, 6);
    expect(effectiveMultiplier(after, 1.0017, 1.00282, at)).toBeCloseTo(1.00282, 6);
    expect(multiplierPending(at * 1000, 1.0017, 1.00282, at)).toBe(true);
    expect(multiplierPending(at * 1000 - 16 * 60 * 1000, 1.0017, 1.00282, at)).toBe(false);
    expect(multiplierPending(before, 1, 0, 0)).toBe(false);
  });
});
