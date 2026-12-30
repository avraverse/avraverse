import { describe, expect, it } from "vitest";
import escapingCss from "../../../../apps/escaping-letters/src/styles.css?raw";
import myDayCss from "../../../../apps/web/src/my-day/my-day.css?raw";
import workoutHtml from "../../../../apps/workout/index.html?raw";
import worker from "../../../../apps/workout/sw.js?raw";

// Fabio, 2026-12-30: tapping the H/C/T/R letter grid selected the letter and
// Android opened its dictionary popup ("R, the eighteenth letter...").
// Interactive UI must not be selectable; footer email text stays selectable.
describe("no text selection on interactive UI", () => {
  it("Workout letters, buttons and timer cannot be selected", () => {
    expect(workoutHtml).toContain(
      "button,.ladder span,.list li,.stage,.exlist li{-webkit-user-select:none;user-select:none;",
    );
    expect(workoutHtml).toContain("-webkit-touch-callout:none");
    expect(workoutHtml).toContain("touch-action:manipulation");
    expect(workoutHtml).toContain(
      ".foot p,.foot-mail{-webkit-user-select:text;user-select:text;",
    );
    expect(worker).toContain('const CACHE_NAME = "avraverse-workout-v22"');
  });

  it("Escaping Letters tiles and buttons cannot be selected", () => {
    expect(escapingCss).toContain(
      "button,.cell,.slot,.word-chip,.status span,.target{-webkit-user-select:none;user-select:none;",
    );
    expect(escapingCss).toContain("-webkit-touch-callout:none");
    expect(escapingCss).toContain(
      ".foot p,.foot-mail{-webkit-user-select:text;user-select:text;",
    );
  });

  it("My Day step buttons cannot be selected", () => {
    expect(myDayCss).toContain(".my-day button {");
    expect(myDayCss).toContain("-webkit-user-select: none;");
    expect(myDayCss).toContain("user-select: none;");
    expect(myDayCss).toContain("-webkit-touch-callout: none;");
    expect(myDayCss).toContain("touch-action: manipulation;");
  });
});
