import { describe, expect, it } from "vitest";
import { askGateQuestion, passesGate } from "./index";

describe("parental gate", () => {
  it("asks for a product of two numbers from 6 to 9", () => {
    expect(askGateQuestion(() => 0)).toEqual({ a: 6, b: 6 });
    expect(askGateQuestion(() => 0.999)).toEqual({ a: 9, b: 9 });
  });

  it("opens only for the right answer", () => {
    expect(passesGate({ a: 7, b: 8 }, " 56 ")).toBe(true);
    expect(passesGate({ a: 7, b: 8 }, "54")).toBe(false);
    expect(passesGate({ a: 7, b: 8 }, "")).toBe(false);
  });
});
