import { describe, expect, it } from "vitest";
import { signPayload, verifyPayload } from "./hmac";

describe("snapshot HMAC", () => {
  it("aceita o payload original e recusa adulteração", () => {
    const token = signPayload("segredo-de-teste", { mint: "abc", cost: 100 });
    expect(verifyPayload(token.split(".")[0] ? "segredo-de-teste" : "", token)).toEqual({ mint: "abc", cost: 100 });
    const [body, sig] = token.split(".");
    expect(() => verifyPayload("segredo-de-teste", `${body}.${sig!.slice(0, -2)}aa`)).toThrow(/assinatura/);
    expect(() => verifyPayload("outro-segredo", token)).toThrow(/assinatura/);
  });
});
