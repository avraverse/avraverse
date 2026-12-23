export { contactEmail, type SocialLink, socialLinks } from "./contact";

export const brand = {
  name: "Avraverse",
  domain: "avraverse.app",
  tagline: "A little universe of family apps — built in public",
} as const;

/** Home-screen and browser names. Each public app name starts with "Avra". */
export const appNames = {
  myDay: "Avra My Day",
  workout: "Avra Workout",
} as const;

export const withBrand = (text: string): string =>
  text.replaceAll("{brandName}", brand.name);
