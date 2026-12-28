/** Public page that lists every Avraverse app and social profile. */
export const allLinksUrl = "https://avraverse.app/links";

/** The home app, listed first on the links page. */
export const homeUrl = "https://avraverse.app/";

/**
 * Optional tip jar. Leave this empty to hide the button on the links page.
 * Set a Ko-fi address, for example "https://ko-fi.com/avraverse", to show it.
 */
export const tipUrl = "";

export type ExtraLink = {
  readonly id: string;
  /** i18n key for the visible label. */
  readonly labelKey: string;
  readonly url: string;
};

/** Extra public profiles shown on the links page, with a clear label for each. */
export const aiLoungeLinks: readonly ExtraLink[] = [
  {
    id: "ai-lounge-profile",
    labelKey: "links.aiLoungeProfile",
    url: "https://lounge.ai/@fgiaquintaruiz",
  },
  {
    id: "ai-lounge-invite",
    labelKey: "links.aiLoungeInvite",
    url: "https://lounge.ai/join/FGIAQUINTARUIZ",
  },
];
