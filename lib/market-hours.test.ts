import { describe, expect, it } from "vitest";
import { calendarPhase, phaseFromXstocks, phaseFromYahoo, stricterPhase } from "./market-hours";

describe("horário NYSE", () => {
  it("classifica pregão, estendido, noite, fim de semana e feriado", () => {
    expect(calendarPhase(new Date("2026-12-01T20:00:00Z"))).toBe("REGULAR");
    expect(calendarPhase(new Date("2026-12-01T23:30:00Z"))).toBe("EXTENDED");
    expect(calendarPhase(new Date("2026-12-02T02:30:00Z"))).toBe("CLOSED");
    expect(calendarPhase(new Date("2026-12-05T17:00:00Z"))).toBe("CLOSED");
    expect(calendarPhase(new Date("2026-12-25T17:00:00Z"))).toBe("CLOSED");
    expect(calendarPhase(new Date("2026-11-26T15:00:00Z"))).toBe("CLOSED");
  });

  it("fecha mais cedo na véspera de Natal e no dia seguinte ao Thanksgiving", () => {
    expect(calendarPhase(new Date("2026-11-27T16:30:00Z"))).toBe("REGULAR");
    expect(calendarPhase(new Date("2026-11-27T18:30:00Z"))).toBe("CLOSED");
    expect(calendarPhase(new Date("2026-12-24T17:30:00Z"))).toBe("REGULAR");
    expect(calendarPhase(new Date("2026-12-24T18:30:00Z"))).toBe("CLOSED");
  });

  it("cruza xStocks e Yahoo e fica com a fase mais restrita", () => {
    expect(phaseFromXstocks("market")).toBe("REGULAR");
    expect(phaseFromXstocks("extended")).toBe("EXTENDED");
    expect(phaseFromXstocks("overnight")).toBe("CLOSED");
    const yahoo = phaseFromYahoo(1796160000, {
      pre: { start: 1796115600, end: 1796135400 },
      regular: { start: 1796135400, end: 1796158800 },
      post: { start: 1796158800, end: 1796173200 },
    });
    expect(yahoo).toBe("EXTENDED");
    expect(stricterPhase(["REGULAR", "EXTENDED", null])).toBe("EXTENDED");
    expect(stricterPhase(["EXTENDED", "CLOSED"])).toBe("CLOSED");
  });
});
