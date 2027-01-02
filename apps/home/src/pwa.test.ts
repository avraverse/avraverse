import { brand } from "@avraverse/platform/brand";
import { describe, expect, it } from "vitest";
import html from "../index.html?raw";
import linksHtml from "../links/index.html?raw";
import headers from "../public/_headers?raw";
import redirects from "../public/_redirects?raw";
import manifestText from "../public/manifest.webmanifest?raw";
import worker from "../public/sw.js?raw";
import { HOME_VERSION } from "./app-version";
import { apps } from "./apps";
import main from "./main.tsx?raw";
import homeCss from "./home.css?raw";

const pngModules = import.meta.glob<string>("../public/*.png", {
  query: "?inline",
  import: "default",
  eager: true,
});

const icoModules = import.meta.glob<string>("../public/*.ico", {
  query: "?inline",
  import: "default",
  eager: true,
});

const pngSizeFromDataUrl = (dataUrl: string): { width: number; height: number } => {
  const base64 = dataUrl.split(",")[1] ?? "";
  const binary = atob(base64);
  const bytes = Uint8Array.from(binary, (char) => char.charCodeAt(0));
  const view = new DataView(bytes.buffer);
  return { width: view.getUint32(16), height: view.getUint32(20) };
};

const publicPng = (name: string): string => {
  const match = Object.entries(pngModules).find(([path]) => path.endsWith(`/${name}`));
  if (!match) throw new Error(`Missing ${name}`);
  return match[1];
};

const appIcons = Object.keys(import.meta.glob("../public/app-icons/*"));

describe("Avraverse PWA", () => {
  it("keeps the profile block inside the app-card margins on mobile", () => {
    expect(homeCss).toContain("width: calc(100% - 2rem)");
    expect(homeCss).toContain("box-sizing: border-box");
  });

  it("has the icon file of every card", () => {
    for (const { icon } of apps) expect(appIcons).toContain(`../public${icon}`);
  });

  it("names the installable app after the brand", () => {
    const manifest = JSON.parse(manifestText) as {
      name: string;
      short_name: string;
      start_url: string;
      scope: string;
      display: string;
      background_color: string;
      theme_color: string;
      icons: Array<{ src: string; sizes: string; purpose: string }>;
    };

    expect(manifest.name).toBe(brand.name);
    expect(manifest.short_name).toBe(brand.name);
    expect(manifest.start_url).toBe("/");
    expect(manifest.scope).toBe("/");
    expect(manifest.display).toBe("standalone");
    expect(manifest.background_color).toBe("#0a1432");
    expect(manifest.theme_color).toBe("#0a1432");
    expect(manifest.icons).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ src: "/icon-192.png", sizes: "192x192", purpose: "any" }),
        expect.objectContaining({ src: "/icon-512.png", sizes: "512x512", purpose: "any" }),
        expect.objectContaining({
          src: "/icon-maskable-192.png",
          sizes: "192x192",
          purpose: "maskable",
        }),
        expect.objectContaining({
          src: "/icon-maskable-512.png",
          sizes: "512x512",
          purpose: "maskable",
        }),
      ]),
    );
  });

  it("ships the install icons at the sizes phones expect", () => {
    expect(pngSizeFromDataUrl(publicPng("icon-192.png"))).toEqual({ width: 192, height: 192 });
    expect(pngSizeFromDataUrl(publicPng("icon-512.png"))).toEqual({ width: 512, height: 512 });
    expect(pngSizeFromDataUrl(publicPng("icon-maskable-192.png"))).toEqual({ width: 192, height: 192 });
    expect(pngSizeFromDataUrl(publicPng("icon-maskable-512.png"))).toEqual({ width: 512, height: 512 });
    expect(pngSizeFromDataUrl(publicPng("apple-touch-icon.png"))).toEqual({ width: 180, height: 180 });
    expect(Object.keys(icoModules).some((path) => path.endsWith("/favicon.ico"))).toBe(true);
  });

  it("links the manifest, icons, and home-screen titles from the page", () => {
    expect(html).toContain('<link rel="manifest" href="/manifest.webmanifest"');
    expect(html).toContain('<link rel="icon" href="/icon-192.png"');
    expect(html).toContain('<link rel="apple-touch-icon" href="/apple-touch-icon.png"');
    expect(html).toContain('<meta name="theme-color" content="#0a1432"');
    expect(html).toContain('<meta name="apple-mobile-web-app-capable" content="yes"');
    expect(html).toContain('<meta name="apple-mobile-web-app-title" content="Avraverse"');
    expect(html).toContain('<meta name="application-name" content="Avraverse"');
  });

  it("registers a lightweight offline worker and keeps install files fresh", () => {
    expect(worker).toContain(`const CACHE_NAME = "avraverse-home-v${HOME_VERSION.split(".")[1]}"`);
    expect(worker).toContain("/manifest.webmanifest");
    expect(worker).toContain("/links/index.html");
    expect(worker).toContain("networkFirst");
    for (const { icon } of apps) expect(worker).toContain(`"${icon}"`);
    expect(headers).toContain("/sw.js");
    expect(headers).toContain("Cache-Control: no-cache");
    expect(headers).toContain("/manifest.webmanifest");
    expect(main).toContain('installUpdateBanner()');
  });

  it("serves the links page at /links, with its own title and meta tags", () => {
    expect(linksHtml).toContain("<title>All links · Avraverse</title>");
    expect(linksHtml).toContain('name="description"');
    expect(linksHtml).toContain('rel="canonical" href="https://avraverse.app/links"');
    expect(linksHtml).toContain('property="og:url" content="https://avraverse.app/links"');
    expect(linksHtml).toContain('src="/src/links-main.ts"');
    expect(redirects).toContain("/links /links/index.html 200");
    expect(redirects).toContain("/links/ /links/index.html 200");
    expect(main).toContain('path === "/links"');
  });
});
