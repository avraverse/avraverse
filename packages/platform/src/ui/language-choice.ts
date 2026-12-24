import { getLocale, type Locale, localeNames, locales, saveLocale, t } from "../../i18n";

/** Saves the language and opens the app again in it, so apps must save their own data as it changes. */
const saveAndReload = (locale: Locale): void => {
  if (saveLocale(window.localStorage, locale)) window.location.reload();
};

/** The language choice. Each language is written in its own words. */
export const renderLanguageChoice = (choose: (locale: Locale) => void = saveAndReload): HTMLElement => {
  const select = document.createElement("select");
  select.append(
    ...locales.map((locale) => {
      const option = document.createElement("option");
      option.value = locale;
      option.lang = locale;
      option.textContent = localeNames[locale];
      return option;
    }),
  );
  select.value = getLocale();
  select.addEventListener("change", () => choose(select.value as Locale));

  const label = document.createElement("label");
  label.className = "language-choice";
  label.append(t("language.label"), select);
  return label;
};
