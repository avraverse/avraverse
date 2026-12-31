import { type Locale, normalizeLocale } from "../../i18n/locale";

export type BuildInfo = {
  /** Short id of the commit that was deployed. */
  readonly version: string;
  /** When it was deployed, as an ISO time in UTC. */
  readonly deployedAt: string;
};

/**
 * The deployment time in the given language, always in Spain time, summer or
 * winter: "Dec 23, 2026, 6:44 PM" in en-US, "23 Dec 2026, 18:44" in en-GB.
 * A legacy bare "en" reads as en-US, the default English.
 */
export const formatDeployTime = (deployedAt: string, locale: string = "en-US"): string =>
  new Intl.DateTimeFormat(normalizeLocale(locale) ?? "en-US", {
    timeZone: "Europe/Madrid",
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).format(new Date(deployedAt));

const STAMP_WORDS: Record<Locale, { version: string; updated: string; spainTime: string }> = {
  "en-US": { version: "Version", updated: "Last updated", spainTime: "Spain time" },
  "en-GB": { version: "Version", updated: "Last updated", spainTime: "Spain time" },
  es: { version: "Versión", updated: "Última actualización", spainTime: "hora de España" },
  it: { version: "Versione", updated: "Ultimo aggiornamento", spainTime: "ora spagnola" },
  fr: { version: "Version", updated: "Dernière mise à jour", spainTime: "heure espagnole" },
  de: { version: "Version", updated: "Zuletzt aktualisiert", spainTime: "spanische Zeit" },
  pt: { version: "Versão", updated: "Última atualização", spainTime: "hora de Espanha" },
  ko: { version: "버전", updated: "마지막 업데이트", spainTime: "스페인 시간" },
  ja: { version: "バージョン", updated: "最終更新", spainTime: "スペイン時間" },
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
  const words = STAMP_WORDS[normalizeLocale(locale) ?? "en-US"];
  const name = `${appName} ${humanVersion}`;
  return `${name} · ${words.version} ${info.version} · ${words.updated} ${formatDeployTime(info.deployedAt, locale)} (${words.spainTime})`;
};
