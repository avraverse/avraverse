// @vitest-environment happy-dom
import { describe, expect, it } from "vitest";
import { mountMyDay } from "./my-day";
import { morningRoutine } from "./my-day/sample-routine";

describe("language choice", () => {
  it("is in the parents' view, not in the kids' view", () => {
    const screen = document.createElement("div");
    mountMyDay(screen, morningRoutine());
    expect(screen.querySelector(".language-choice")).toBeNull();
    screen.querySelector<HTMLButtonElement>(".my-day__for-parents")?.click();
    expect(screen.querySelector(".language-choice")).not.toBeNull();
  });
});
