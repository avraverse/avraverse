import { describe, expect, it } from "vitest";
import { amountInputText, connectedDefaults, formatAmount, parseAmount, parseConnected } from "./money";
describe("settings + two decimals", () => {
  it("amount inputs always two decimals, grouped, locale separator", () => {
    expect(amountInputText(1251.61, "es")).toBe("1251,61");
    expect(amountInputText(12561.61, "es")).toBe("12.561,61");
    expect(amountInputText(1251.61, "en-US")).toBe("1,251.61");
    expect(amountInputText(41.1, "es")).toBe("41,10");
    expect(parseAmount("1.251,61")).toBe(1251.61);
    expect(parseAmount("1251.61")).toBe(1251.61);
  });
  it("totals two decimals even JPY/KRW", () => {
    expect(formatAmount(1251.61, "EUR", "es")).toContain("1251,61");
    expect(formatAmount(100, "JPY", "ja")).toMatch(/100\.00/);
    expect(formatAmount(100, "KRW", "ko")).toMatch(/100\.00/);
  });
  it("connected defaults: only pantry supermarket on", () => {
    const d = connectedDefaults();
    expect(d["pantry-supermarket"]).toBe(true);
    expect(Object.values(d).filter(Boolean)).toHaveLength(1);
    expect(parseConnected('{"pets-vet":true}')["pets-vet"]).toBe(true);
    expect(parseConnected("broken")["pantry-supermarket"]).toBe(true);
  });
});
