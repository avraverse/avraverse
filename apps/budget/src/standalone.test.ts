import { describe, expect, it } from "vitest";
import { monthLabel, sampleRows } from "./money";
describe("standalone onboarding coherence", () => {
  it("sample categories match UI language", () => {
    expect(sampleRows("en-US").map((r) => r.category)).toContain("salary");
    expect(sampleRows("es").map((r) => r.category)).toContain("salario");
  });
  it("month label is full, never truncated", () => {
    expect(monthLabel("2027-01", "en-US")).toBe("January 2027");
    expect(monthLabel("2027-01", "es")).toContain("2027");
  });
});
