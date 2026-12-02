import { describe, expect, it } from "vitest";
import { parseMintInfo } from "./mint-parse";
import { priceOfMint, summarizePools } from "./pools";

describe("pools e mint", () => {
  it("lê o preço do mint mesmo quando ele é o quote", () => {
    const mint = "XsDoVfqeBukxuZHWhdvWHBhgEHjGNst4MLodqsJHzoB";
    const price = priceOfMint(
      {
        baseId: "solana_GROK",
        quoteId: `solana_${mint}`,
        basePriceUsd: "0.000049",
        quotePriceUsd: "421.05",
        tokenPriceUsd: "421.05",
      },
      mint,
    );
    expect(price).toBeCloseTo(421.05, 2);
  });

  it("soma a liquidez dos cinco maiores pools", () => {
    const rows = [
      { name: "a", liquidityUsd: 100, volume24hUsd: 10, priceUsd: 1, dex: "orca" },
      { name: "b", liquidityUsd: 2_000_000, volume24hUsd: 50, priceUsd: 421, dex: "raydium" },
      { name: "c", liquidityUsd: 80_000, volume24hUsd: 20, priceUsd: 420, dex: "orca" },
    ];
    const summary = summarizePools(rows);
    expect(summary.liquidityUsd).toBe(2_080_100);
    expect(summary.priceUsd).toBe(421);
    expect(summary.dex).toBe("raydium");
  });

  it("lê scaled UI, pausa e conta congelada do Token-2022", () => {
    const state = parseMintInfo({
      decimals: 9,
      extensions: [
        { extension: "scaledUiAmountConfig", state: { multiplier: "1", newMultiplier: "1", newMultiplierEffectiveTimestamp: 1792155555 } },
        { extension: "pausableConfig", state: { paused: false } },
        { extension: "defaultAccountState", state: { accountState: "frozen" } },
      ],
    });
    expect(state.decimals).toBe(9);
    expect(state.multiplier).toBe(1);
    expect(state.paused).toBe(false);
    expect(state.frozenDefault).toBe(true);
  });
});
