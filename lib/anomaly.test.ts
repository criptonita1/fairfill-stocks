import { describe, expect, it } from "vitest";
import { anomalousFillReason } from "./anomaly";

describe("cotação anômala", () => {
  it("marca o caso Ondo em que a Rift entrega uma fração do Jupiter local", () => {
    const reason = anomalousFillReason({
      sharesOut: 0.0641,
      fairShares: 100 / 422,
      localShares: 0.2365,
      deviation: 2.69,
    });
    expect(reason).toContain("Cotação anômala, bloqueada");
    expect(reason).toContain("não é o custo de trazer fundos");
  });

  it("não marca o custo pequeno de trazer USDC da Base até TSLAx", () => {
    expect(
      anomalousFillReason({
        sharesOut: 0.2359,
        fairShares: 100 / 422,
        localShares: 0.2365,
        deviation: 0.0026,
      }),
    ).toBeNull();
  });
});
