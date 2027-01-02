import { describe, expect, it } from "vitest";
import html from "../../../../apps/workout/index.html?raw";
import worker from "../../../../apps/workout/sw.js?raw";

const between = (start: string, end: string) => {
  const from = html.indexOf(start);
  const to = html.indexOf(end, from);
  if (from < 0 || to < 0) throw new Error(`index.html no longer has "${start}" before "${end}"`);
  return html.slice(from, to);
};

type HistoryHelpers = {
  detectTimeZone(): string;
  isValidTimeZone(tz: string): boolean;
  normalizeTimeZoneSetting(value: unknown): string;
  resolveTimeZone(setting: unknown, detected?: string): string | undefined;
  listTimeZones(detected?: string): string[];
  historyDayKey(iso: unknown, timeZone?: string): string;
  formatHistoryDate(iso: unknown, locale: string, timeZone?: string): string;
  formatHistoryClock(iso: unknown, locale: string, timeZone?: string): string;
  formatHistoryRange(startedAt: unknown, endedAt: unknown, locale: string, timeZone?: string): string;
  applyTimeZoneSetting(settings: Record<string, unknown>, value: unknown): Record<string, unknown>;
};

const helpers = new Function(
  `${between("/* TIMEZONE_HELPERS_START */", "/* TIMEZONE_HELPERS_END */")}
   return {
     detectTimeZone, isValidTimeZone, normalizeTimeZoneSetting, resolveTimeZone, listTimeZones,
     historyDayKey, formatHistoryDate, formatHistoryClock, formatHistoryRange, applyTimeZoneSetting
   };`,
)() as HistoryHelpers;

describe("Avra Workout history times", () => {
  it("shows start and end times, and stays readable for older entries", () => {
    expect(helpers.formatHistoryRange("2026-03-15T08:05:00.000Z", "2026-03-15T08:20:00.000Z", "en", "UTC")).toBe(
      "08:05 – 08:20",
    );
    expect(helpers.formatHistoryRange("2026-03-15T08:05:00.000Z", null, "en", "UTC")).toBe("08:05");
    expect(helpers.formatHistoryRange("not-a-date", "also-bad", "en", "UTC")).toBe("");
    expect(helpers.formatHistoryRange("not-a-date", "also-bad", "en", "UTC")).not.toContain("Invalid Date");
    expect(helpers.formatHistoryDate("2026-03-15T08:05:00.000Z", "en", "UTC")).toContain("March");
    expect(helpers.historyDayKey("2026-03-15T23:30:00.000Z", "UTC")).toBe("2026-03-15");
    expect(helpers.historyDayKey("2026-03-15T23:30:00.000Z", "Pacific/Auckland")).toBe("2026-03-16");
  });

  it("records startedAt and endedAt on saved sessions and keeps them in backups", () => {
    expect(html).toContain("startedAt: now.toISOString(), endedAt: null");
    expect(html).toContain("cur.endedAt = new Date().toISOString()");
    expect(html).toContain("o.endedAt = isoOf(s.endedAt ?? s.end ?? s.fin) || null");
    expect(html).toContain("data: {sessions: STORE.data.sessions, settings: STORE.data.settings, extra: STORE.data.extra, legacy}");
  });
});

describe("Avra Workout time zone setting", () => {
  it("defaults to auto, rejects invalid zones, and lists common IANA zones", () => {
    expect(helpers.normalizeTimeZoneSetting(undefined)).toBe("auto");
    expect(helpers.normalizeTimeZoneSetting("auto")).toBe("auto");
    expect(helpers.normalizeTimeZoneSetting("Europe/Madrid")).toBe("Europe/Madrid");
    expect(helpers.normalizeTimeZoneSetting("Not/AZone")).toBe("auto");
    expect(helpers.isValidTimeZone("America/New_York")).toBe(true);
    expect(helpers.resolveTimeZone("Not/AZone", "Europe/Madrid")).toBe("Europe/Madrid");
    expect(helpers.resolveTimeZone("America/Chicago", "Europe/Madrid")).toBe("America/Chicago");
    const zones = helpers.listTimeZones("Pacific/Chatham");
    for (const zone of [
      "Europe/Madrid",
      "Europe/London",
      "UTC",
      "America/New_York",
      "America/Chicago",
      "America/Denver",
      "America/Los_Angeles",
      "America/Mexico_City",
      "America/Bogota",
      "America/Buenos_Aires",
      "Asia/Tokyo",
      "Pacific/Chatham",
    ]) {
      expect(zones).toContain(zone);
    }
  });

  it("persists the chosen zone and formats history in that zone", () => {
    const settings: Record<string, unknown> = {};
    helpers.applyTimeZoneSetting(settings, "America/New_York");
    expect(settings.timeZone).toBe("America/New_York");
    helpers.applyTimeZoneSetting(settings, "auto");
    expect(settings.timeZone).toBe("auto");
    expect(helpers.formatHistoryClock("2026-03-15T12:00:00.000Z", "en", "UTC")).toBe("12:00");
    expect(helpers.formatHistoryClock("2026-03-15T12:00:00.000Z", "en", "America/New_York")).toBe("08:00");
    expect(html).toContain('id="c-timeZone"');
    expect(html).toContain("setTimeZone(ev.target.value)");
    expect(html).toContain("setTimeZone('auto')");
    expect(html).toContain('id="historyBtn"');
    expect(html).toContain("history:'main'");
    expect(worker).toContain('const CACHE_NAME = "avraverse-workout-v35"');
  });
});

describe("Avra Workout history controls v29", () => {
  it("puts a small bin beside the swappable status pill in one row", () => {
    expect(html).toContain('class="hcontrols"');
    expect(html).toContain(".hrow .hcontrols{position:absolute;right:10px;top:10px;display:flex");
    expect(html).toContain(".hrow .hdel{");
    expect(html).toContain("width:32px;height:32px");
    expect(html).toContain(".hrow .hdel svg{width:14px;height:14px");
    expect(html).not.toContain("hactions");
    expect(html).toContain("e.querySelector('.hcontrols').appendChild(del)");
  });

  it("shows a circular two-arrow swap icon and toggle state on the pill", () => {
    expect(html).toContain("M20 12a8 8 0 0 1-13.7 5.7M4 12a8 8 0 0 1 13.7-5.7");
    expect(html).toContain("M18.5 2.8v4h-4M5.5 21.2v-4h4");
    expect(html).toContain("badge.setAttribute('aria-pressed'");
    expect(html).toContain("badge.addEventListener('click', ()=> toggleSessionStatus(s.id))");
    expect(html).toContain("del.setAttribute('aria-label', tr('Delete')");
    expect(html).toContain("APP_VERSION = 'v0.35.0'");
  });
});

describe("Avra Workout in-app confirmation modal v29", () => {
  it("never uses native browser confirm and uses an accessible dialog", () => {
    expect(html).not.toMatch(/(^|[^A-Za-z])confirm\(/);
    expect(html).not.toMatch(/(^|[^A-Za-z])alert\(/);
    expect(html).toContain('<dialog class="app-modal" id="appConfirm"');
    expect(html).toContain('aria-labelledby="appConfirmText"');
    expect(html).toContain("dlg.showModal()");
    expect(html).toContain("cancel.focus()");
    expect(html).toContain("dlg.addEventListener('cancel', onCancel)");
    expect(html).toContain("await appConfirm(tr('Delete this workout from history?");
    expect(html).toContain("await appConfirm(tr('Mark this workout as {status}?");
    expect(html).toContain("cancel.textContent = tr('Cancel')");
  });
});

describe("Avra Workout 3D rotation v29", () => {
  it("auto-rotates by default, tap fixes, drag fixes, tap again resumes", () => {
    expect(html).toContain("setCamMode('auto'); /* auto-rotate is the default");
    expect(html).toContain("function toggleFigRotation()");
    expect(html).toContain("camMode = 'manual'; /* fix at current yaw */");
    expect(html).toContain("camMode = 'manual'; /* drag modifies position, then it stays fixed */");
    expect(html).toContain("camAutoOffset = camYaw - base - t * 0.56");
    expect(html).toContain("if(wasTap) toggleFigRotation()");
    expect(html).toContain('id="figStage" role="button" tabindex="0" aria-pressed="true"');
    expect(html).toContain("3D figure rotating automatically. Tap to fix the position, or drag to rotate.");
    expect(html).toContain("3D figure position fixed. Tap to resume rotating, or drag to rotate.");
    expect(html).toContain("ev.key === 'ArrowLeft'");
  });
});
