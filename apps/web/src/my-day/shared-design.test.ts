import theme from "@avraverse/platform/ui/theme.css?raw";
import { describe, expect, it } from "vitest";
import css from "./my-day.css?raw";

describe("My Day's design", () => {
  it("takes every colour from the shared theme", () => {
    expect(css).toContain("var(--avra-ink)");
    expect(css).not.toMatch(/#[0-9a-f]{3,8}\b|rgb|hsl/i);
  });

  it("only uses values the shared theme has", () => {
    const used = [...css.matchAll(/var\((--[\w-]+)\)/g)].map((match) => match[1]);
    expect(used.length).toBeGreaterThan(0);
    for (const name of used) expect(theme).toContain(`${name}:`);
  });
});
