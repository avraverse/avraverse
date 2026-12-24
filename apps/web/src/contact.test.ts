// @vitest-environment happy-dom
import { contactEmail, socialLinks } from "@avraverse/platform/brand";
import { describe, expect, it } from "vitest";
import { renderBuildInfo } from "./build-info";
import { renderContact } from "./contact";
import { mountMyDay } from "./my-day";
import { morningRoutine } from "./my-day/sample-routine";

const answer = (section: HTMLElement, text: string) => {
  const input = section.querySelector("input");
  if (!input) throw new Error("No question");
  input.value = text;
  section.querySelector("form")?.dispatchEvent(new Event("submit", { cancelable: true }));
};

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

  it("keeps the links hidden after a wrong answer", () => {
    const section = renderContact(() => 0); // 6 × 6
    answer(section, "35");
    expect(section.querySelector("a")).toBeNull();
    expect(section.textContent).toContain("That's not it");
  });

  it("shows the email, every social link and the thank you after the right answer", () => {
    const section = renderContact(() => 0);
    answer(section, "36");
    const links = [...section.querySelectorAll("a")].map((link) => link.getAttribute("href"));
    expect(links).toEqual([
      `mailto:${contactEmail}?subject=Avra%20My%20Day%20feedback`,
      ...socialLinks.map((link) => link.url),
    ]);
    expect(section.textContent).toContain("Thank you in advance!");
  });
});

describe("version line", () => {
  it("shows the version and the deployment time in Spain", () => {
    expect(renderBuildInfo({ version: "a0310e1", deployedAt: "2026-12-23T17:44:52Z" }).textContent).toBe(
      "Version a0310e1 · Last updated 23 Dec 2026, 18:44 (Spain time)",
    );
  });
});
