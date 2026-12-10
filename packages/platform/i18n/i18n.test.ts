import { describe, expect, it } from "vitest";
import { t } from "./index";

describe("i18n", () => {
  it("fills placeholders in a translated text", () => {
    expect(t("myDay.progress", { completed: 2, total: 4 })).toBe("2 of 4");
  });

  it("returns a translated text without placeholders", () => {
    expect(t("myDay.done")).toBe("Done!");
  });
});
