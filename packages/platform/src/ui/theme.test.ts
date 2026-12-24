import { describe, expect, it } from "vitest";
import theme from "./theme.css?raw";

const token = (name: string): string => {
  const value = theme.match(new RegExp(`--avra-${name}:\\s*([^;]+);`))?.[1];
  if (!value) throw new Error(`Missing --avra-${name}`);
  return value;
};

/** WCAG relative luminance of a "#rrggbb" colour. */
const luminance = (hex: string): number => {
  const [r = 0, g = 0, b = 0] = [1, 3, 5].map((start) => {
    const channel = Number.parseInt(hex.slice(start, start + 2), 16) / 255;
    return channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};

const contrast = (one: string, other: string): number => {
  const [light = 0, dark = 0] = [luminance(token(one)), luminance(token(other))].sort((a, b) => b - a);
  return (light + 0.05) / (dark + 0.05);
};

describe("shared theme", () => {
  it.each([
    ["ink", "surface"],
    ["ink-soft", "surface"],
    ["hint", "surface"],
    ["error", "surface"],
    ["success", "surface"],
    ["success", "success-surface"],
    ["ink", "success-surface"],
  ])("keeps %s text readable on %s (WCAG AA, 4.5 to 1)", (text, background) => {
    expect(contrast(text, background)).toBeGreaterThanOrEqual(4.5);
  });

  it("keeps the focus ring visible (WCAG AA, 3 to 1)", () => {
    expect(contrast("focus", "surface")).toBeGreaterThanOrEqual(3);
  });

  it("makes touch targets at least 48px, for small fingers", () => {
    expect(Number.parseFloat(token("touch-target")) * 16).toBeGreaterThanOrEqual(48);
  });
});
