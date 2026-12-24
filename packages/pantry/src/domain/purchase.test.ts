import { describe, expect, it } from "vitest";
import { checkEditable, manualExpense } from "./purchase";

const input = { storeName: "Corner shop", total: 12.5, date: "2026-05-04", tag: "diaria" };

describe("manualExpense", () => {
  it("accepts a complete expense", () => {
    expect(manualExpense(input)).toEqual(input);
  });

  it.each([
    [{ date: "" }, "purchase-date-invalid"],
    [{ total: 0 }, "amount-not-positive"],
    [{ total: Number.NaN }, "amount-not-positive"],
    [{ tag: " " }, "purchase-tag-missing"],
    [{ tag: "yearly" }, "purchase-tag-unknown"],
  ])("rejects %o", (change, code) => {
    expect(() => manualExpense({ ...input, ...change })).toThrow(code);
  });
});

describe("checkEditable", () => {
  it("lets the family edit only what was written by hand", () => {
    expect(() => checkEditable({ source: "manual" })).not.toThrow();
    expect(() => checkEditable({ source: "ticket" })).toThrow("purchase-not-manual");
  });
});
