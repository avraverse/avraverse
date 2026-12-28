import { describe, expect, it } from "vitest";
import spanish from "../../../../apps/workout/i18n/es.js?raw";
import html from "../../../../apps/workout/index.html?raw";
import lookPanel from "../../../../apps/workout/3d-test/look-panel.js?raw";
import looks from "../../../../apps/workout/3d-test/looks.js?raw";
import pwaUpdate from "../../../../apps/workout/pwa-update.js?raw";

const page: { AVRA_WORKOUT_MESSAGES?: Record<string, Record<string, string>> } = {};
new Function("window", spanish)(page);
const es = page.AVRA_WORKOUT_MESSAGES?.es ?? {};

const matches = (source: string, pattern: RegExp): string[] =>
  [...source.matchAll(pattern)].map((match) => match.slice(1).find((group) => group !== undefined) ?? "");

const body = html.slice(html.indexOf("<body>"));
const markup = body.slice(0, body.indexOf("<script"));
const plain = (text: string) => text.replaceAll("&amp;", "&").replace(/\s+/g, " ").trim();

/** The same in every language: names, numbers and symbols. */
const SAME = /^(?:YouTube|Instagram|TikTok|Facebook|X|Threads|Bluesky|WhatsApp|GitHub|AI Lounge|hello\.avraverse@gmail\.com|[^\p{L}]*|30 min · 315)$/u;

const needed = [
  // Written in the HTML
  ...matches(markup, />([^<]+)</g),
  ...matches(markup, /\s(?:aria-label|title|placeholder)="([^"]+)"/g),
  // tr('...'), and the names, cues and buttons that reach tr() through a variable
  ...matches(body, /\btr\('([^']+)'/g),
  ...matches(body, /\bt\('([^']+)'/g),
  ...matches(pwaUpdate, /\btr\('([^']+)'/g),
  ...matches(pwaUpdate, /\btr\("([^"]+)"/g),
  ...matches(body, /\bsetBtn\('([^']+)'\)/g),
  ...matches(body, /\btitle: '([^']+)'/g),
  ...matches(body, /^ {2}\['([A-Z][^']+)', (?:'\w', )?'[^']{20,}'\]/gm),
  ...matches(body, /^ {2}\['[A-Z][^']+', (?:'\w', )?'([^']{20,})'\]/gm),
  ...matches(body, /\blabels: \['([^']+)'/g),
  ...matches(body, /\blabels: \['[^']+', '([^']+)'/g),
  ...matches(body, /new Error\('([^']+)'\)/g),
  // The figure's look
  ...matches(lookPanel, /: "([A-Z][a-z]+)"/g),
  ...matches(lookPanel, /: "([A-Z][a-z]+)"/g)
    .filter((part) => ["Shirt", "Shorts", "Shoes", "Hair"].includes(part))
    .map((part) => `${part} colour`),
  ...matches(lookPanel, /"([A-Z][a-z]+ [a-z]+)"/g),
  ...matches(looks, /\bname: "([^"]+)"/g),
]
  .map((text) => (text.startsWith(" + ") ? text : plain(text)))
  .filter((text) => !SAME.test(text));

const placeholders = (text: string) => matches(text, /(\{\w+\})/g).sort();

describe("Avra Workout in Spanish", () => {
  it("finds the texts of the app", () => {
    expect(needed).toEqual(
      expect.arrayContaining(["Start", "Reset all", "Cossack Squats", "Shirt colour", "Dark brown", "{n} swings"]),
    );
  });

  it("has every text", () => {
    expect([...new Set(needed)].filter((text) => !es[text])).toEqual([]);
  });

  it("has no text that the app stopped using", () => {
    const known = new Set([...needed, "Short Swings"]);
    expect(Object.keys(es).filter((text) => !known.has(text))).toEqual([]);
  });

  it("keeps the placeholders of every text", () => {
    for (const [text, translated] of Object.entries(es)) {
      expect(placeholders(translated), text).toEqual(placeholders(text));
    }
  });
});
