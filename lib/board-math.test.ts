import { describe, expect, it } from "vitest";
import { chooseListing, marketPremium } from "./board-math";

describe("fair price board", () => {
  it("measures premium against the stock oracle", () => {
    expect(marketPremium(422, 421)).toBeCloseTo(422 / 421 - 1, 6);
    expect(marketPremium(null, 421)).toBeNull();
  });

  it("picks the Solana listing closest to fair when both have liquidity", () => {
    const best = chooseListing([
      { symbol: "tslaon", issuer: "Ondo", mint: "a", premium: -0.17, liquidityUsd: 3_000 },
      { symbol: "tslax", issuer: "xStocks", mint: "b", premium: 0.002, liquidityUsd: 2_000_000 },
    ]);
    expect(best?.symbol).toBe("tslax");
  });
});
