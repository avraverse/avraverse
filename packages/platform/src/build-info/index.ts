export type BuildInfo = {
  /** Short id of the commit that was deployed. */
  readonly version: string;
  /** When it was deployed, as an ISO time in UTC. */
  readonly deployedAt: string;
};

/** "23 Dec 2026, 18:44" in the given language ("en" is written the British way), always in Spain time, summer or winter. */
export const formatDeployTime = (deployedAt: string, locale = "en"): string =>
  new Intl.DateTimeFormat(locale === "en" ? "en-GB" : locale, {
    timeZone: "Europe/Madrid",
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).format(new Date(deployedAt));

const STAMP_WORDS: Record<string, { version: string; updated: string; spainTime: string }> = {
  en: { version: "Version", updated: "Last updated", spainTime: "Spain time" },
  es: { version: "Versión", updated: "Última actualización", spainTime: "hora de España" },
  it: { version: "Versione", updated: "Ultimo aggiornamento", spainTime: "ora spagnola" },
  fr: { version: "Version", updated: "Dernière mise à jour", spainTime: "heure espagnole" },
  de: { version: "Version", updated: "Zuletzt aktualisiert", spainTime: "spanische Zeit" },
  pt: { version: "Versão", updated: "Última atualização", spainTime: "hora de Espanha" },
};

/**
 * The one version stamp every Avraverse app shows, same wording and order everywhere:
 * "Avra My Day v3 · Version a0567e3 · Last updated 30 Dec 2026, 08:41 (Spain time)".
 * Every app shows its human version after the name (Fabio, 2026-12-30):
 * "Avraverse Escaping Letters v44 · Version …". It is a required argument so
 * no app can ship a stamp without its version number.
 * Commit and build time come from the build (scripts/build-info.mjs), never typed by hand.
 */
export const versionStamp = (appName: string, info: BuildInfo, locale: string, humanVersion: string): string => {
  const words = STAMP_WORDS[locale] ?? (STAMP_WORDS.en as { version: string; updated: string; spainTime: string });
  const name = `${appName} ${humanVersion}`;
  return `${name} · ${words.version} ${info.version} · ${words.updated} ${formatDeployTime(info.deployedAt, locale)} (${words.spainTime})`;
};
