// @vitest-environment happy-dom
import { contactEmail } from "@avraverse/platform/brand";
import { describe, expect, it } from "vitest";
import { mountMyDay } from "./my-day";
import { morningRoutine } from "./my-day/sample-routine";

describe("contact and feedback", () => {
  it("never shows a link in the kids' view, and none before the gate in the parents' view", () => {
    const screen = document.createElement("div");
    mountMyDay(screen, morningRoutine());
    expect(screen.querySelector("a, .contact")).toBeNull();

    screen.querySelector<HTMLButtonElement>(".my-day__for-parents")?.click();
    expect(screen.querySelector(".contact")).not.toBeNull();
    expect(screen.querySelector("a")).toBeNull();
    expect(screen.textContent).not.toContain(contactEmail);
  });
});
