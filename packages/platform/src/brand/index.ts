export { contactEmail, type SocialLink, socialLinks } from "./contact";
export { aiLoungeLinks, allLinksUrl, type ExtraLink, homeUrl, tipUrl } from "./links";

export const brand = {
  name: "Avraverse",
  domain: "avraverse.app",
  tagline: "A little universe of family apps — built in public",
} as const;

/** Home-screen and browser names, the same in every language. Published apps start with "Avra". */
export const appNames = {
  myDay: "Avra My Day",
  workout: "Avra Workout",
  escapingLetters: "Avraverse Escaping Letters",
  familyPantry: "Avra Pantry",
  examPractice: "Avra Exam Practice",
} as const;

/** Where each published app lives. An app that is not online yet has no address here. */
export const appUrls = {
  myDay: "https://avraverse-myday.pages.dev/",
  workout: "https://workout.avraverse.app/",
  escapingLetters: "https://escaping-letters.avraverse.app/",
} as const;

export const withBrand = (text: string): string =>
  text.replaceAll("{brandName}", brand.name);
