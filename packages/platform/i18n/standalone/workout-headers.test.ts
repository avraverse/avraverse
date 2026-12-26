import { describe, expect, it } from "vitest";
import headers from "../../../../apps/workout/_headers?raw";
import html from "../../../../apps/workout/index.html?raw";
import worker from "../../../../apps/workout/sw.js?raw";

const headersFor = (path: string): string => {
  const block = headers.split(/\n(?=\S)/).find((entry: string) => entry.startsWith(`${path}\n`));
  if (!block) throw new Error(`Missing _headers rule for ${path}`);
  return block;
};

describe("Avra Workout cache headers", () => {
  it("asks Cloudflare Pages to revalidate the worker and version on every visit", () => {
    expect(headersFor("/sw.js")).toContain("Cache-Control: no-cache");
    expect(headersFor("/sw.js")).toContain("Service-Worker-Allowed: /");
    expect(headersFor("/version.js")).toContain("Cache-Control: no-cache");
    expect(headersFor("/manifest.webmanifest")).toContain("Cache-Control: no-cache");
    expect(headersFor("/manifest.webmanifest")).toContain(
      "Content-Type: application/manifest+json; charset=utf-8",
    );
    expect(html).toContain('<script src="version.js"></script>');
    expect(worker).toContain('"/version.js"');
  });
});
