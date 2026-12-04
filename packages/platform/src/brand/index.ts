export const brand = {
  name: "Avraverse",
  domain: "avraverse.app",
  tagline: "A little universe of family apps — built in public",
} as const;

export { logoSvg } from "./logo";

export const withBrand = (text: string): string =>
  text.replaceAll("{brandName}", brand.name);
