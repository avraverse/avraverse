import { describe, expect, it } from "vitest";
import html from "../../../../apps/learning/index.html?raw";

const table = html.match(/window\.AVRA_LEARNING_MESSAGES = [\s\S]*?\n\} \};/)?.[0] ?? "";
const page: { AVRA_LEARNING_MESSAGES?: Record<string, Record<string, string>> } = {};
new Function("window", table)(page);
const all = page.AVRA_LEARNING_MESSAGES ?? {};
const en = all["en-US"] ?? {};

const matches = (source: string, pattern: RegExp): string[] =>
  [...source.matchAll(pattern)].map((match) => match[1] ?? "");

const body = html.slice(html.indexOf("</head>"));
const markup = body.slice(0, body.indexOf("<!-- /page-scroll -->")).replace(/<script[\s\S]*?<\/script>/g, "");
const tools = matches(markup, /(<div class="mark-tools"[\s\S]*?<\/div>)/g).join("");
/** The page without the exam sheet, which stays in Spanish, but with the tools inside it. */
const interfaceMarkup =
  tools + markup.replace(/<(header|section)\b[^>]*translate="no"[\s\S]*?<\/\1>/g, "");

const needed = [
  ...matches(interfaceMarkup, />([^<]+)</g),
  ...matches(interfaceMarkup, /\saria-label="([^"]+)"/g),
  ...matches(body, /\btr\("([^"]+)"/g),
  "sin tiempo",
]
  .map((text) => text.replace(/\s+/g, " ").trim())
  .filter((text) => /\p{L}/u.test(text));

const placeholders = (text: string) => matches(text, /(\{\w+\})/g).sort();

describe("the exam simulator in the shared languages", () => {
  it("keeps both exams and their header in Spanish", () => {
    expect(matches(markup, /<(header|section)\b[^>]*lang="es" translate="no"/g)).toEqual(["header", "section", "section"]);
    expect(Object.keys(en)).not.toContain("Haz las operaciones:");
  });

  it("has every text of the interface", () => {
    expect(needed).toEqual(expect.arrayContaining(["Rotulador:", "Empezar examen", "Guardar nota", "En marcha"]));
    expect([...new Set(needed)].filter((text) => !en[text])).toEqual([]);
  });

  it("has no text that the app stopped using", () => {
    const known = new Set(needed);
    expect(Object.keys(en).filter((text) => !known.has(text))).toEqual([]);
  });

  it("keeps the placeholders of every text", () => {
    for (const [text, translated] of Object.entries(en)) {
      expect(placeholders(translated), text).toEqual(placeholders(text));
    }
  });

  it("has every interface text in en-GB, it, fr, de, pt, ko and ja too", () => {
    for (const lang of ["en-GB", "it", "fr", "de", "pt", "ko", "ja"]) {
      expect(Object.keys(all[lang] ?? {}).sort(), lang).toEqual(Object.keys(en).sort());
      for (const [text, translated] of Object.entries(all[lang] ?? {})) {
        expect(translated.trim(), `${lang} ${text}`).not.toBe("");
        expect(placeholders(translated), `${lang} ${text}`).toEqual(placeholders(text));
      }
    }
  });
});
