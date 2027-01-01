import { getLocale, type Locale, localeNames, locales, saveLocale, t } from "../../i18n";
import { loadProfile, saveProfile } from "../profile/index";

export type LanguageOption = { value: string; label: string };
export type LanguagePicker = {
  root: HTMLButtonElement;
  getValue: () => string;
  setValue: (value: string) => void;
  setLabel: (label: string) => void;
};

/**
 * In-app language picker: a button opening a bottom sheet (never a native
 * <select> popup, which Android clips below the fold with no visible scroll,
 * hiding the last languages). The sheet list scrolls inside
 * max-height: min(80dvh, ...) — see .avra-lang-* in parts.css.
 */
export const createLanguagePicker = (options: {
  id?: string;
  className?: string;
  value: string;
  choices: readonly LanguageOption[];
  label: string;
  onPick?: (value: string) => void;
}): LanguagePicker => {
  let value = options.value;
  let label = options.label;
  const root = document.createElement("button");
  root.type = "button";
  if (options.id) root.id = options.id;
  root.className = `avra-lang-trigger${options.className ? ` ${options.className}` : ""}`;
  root.setAttribute("aria-haspopup", "dialog");
  root.setAttribute("aria-expanded", "false");
  const paint = (): void => {
    const current = options.choices.find((choice) => choice.value === value);
    root.value = value;
    root.dataset.value = value;
    root.lang = value;
    root.setAttribute("aria-label", `${label}: ${current?.label ?? value}`);
    root.replaceChildren(
      Object.assign(document.createElement("span"), { textContent: current?.label ?? value }),
      Object.assign(document.createElement("span"), { textContent: "▾", ariaHidden: "true" }),
    );
  };
  paint();

  const open = (): void => {
    const backdrop = document.createElement("div");
    backdrop.className = "avra-lang-backdrop";
    const sheet = document.createElement("section");
    sheet.className = "avra-lang-sheet";
    sheet.setAttribute("role", "dialog");
    sheet.setAttribute("aria-modal", "true");
    sheet.setAttribute("aria-label", label);
    const handle = document.createElement("div");
    handle.className = "avra-lang-handle";
    handle.setAttribute("aria-hidden", "true");
    const title = document.createElement("p");
    title.className = "avra-lang-title";
    title.textContent = label;
    const list = document.createElement("div");
    list.className = "avra-lang-list";
    list.setAttribute("role", "listbox");
    list.setAttribute("aria-label", label);
    const close = (): void => {
      backdrop.remove();
      root.setAttribute("aria-expanded", "false");
      document.removeEventListener("keydown", onKey, true);
      root.focus();
    };
    const onKey = (event: KeyboardEvent): void => {
      if (event.key === "Escape") { event.preventDefault(); close(); }
    };
    const buttons = options.choices.map((choice) => {
      const button = document.createElement("button");
      button.type = "button";
      button.className = "avra-lang-option";
      button.dataset.value = choice.value;
      button.lang = choice.value;
      button.setAttribute("role", "option");
      button.setAttribute("aria-selected", String(choice.value === value));
      const name = document.createElement("span");
      name.textContent = choice.label;
      const check = document.createElement("span");
      check.className = "avra-lang-check";
      check.setAttribute("aria-hidden", "true");
      check.textContent = choice.value === value ? "✓" : "";
      button.append(name, check);
      button.addEventListener("click", () => {
        value = choice.value;
        paint();
        close();
        options.onPick?.(value);
      });
      return button;
    });
    list.append(...buttons);
    sheet.append(handle, title, list);
    backdrop.append(sheet);
    backdrop.addEventListener("click", (event) => { if (event.target === backdrop) close(); });
    document.addEventListener("keydown", onKey, true);
    document.body.append(backdrop);
    root.setAttribute("aria-expanded", "true");
    (buttons.find((button) => button.dataset.value === value) ?? buttons[0])?.focus();
  };
  root.addEventListener("click", open);
  return {
    root,
    getValue: () => value,
    setValue: (next) => { value = next; paint(); },
    setLabel: (next) => { label = next; paint(); },
  };
};

/**
 * Saves the language everywhere it is read from, then opens the app again in it.
 * The shared profile must move too: My Day starts from profile.language, so
 * saving only avraverse.locale left it stuck in the profile's old language.
 */
export const chooseLanguage = (locale: Locale, reload: () => void = () => window.location.reload()): void => {
  if (!saveLocale(window.localStorage, locale)) return;
  const profile = loadProfile();
  if (profile && profile.language !== locale) {
    saveProfile({ nickname: profile.nickname, avatar: profile.avatar, language: locale });
  }
  reload();
};

const saveAndReload = (locale: Locale): void => chooseLanguage(locale);

/** The language choice. Each language is written in its own words. */
export const renderLanguageChoice = (choose: (locale: Locale) => void = saveAndReload): HTMLElement => {
  const picker = createLanguagePicker({
    value: getLocale(),
    choices: locales.map((locale) => ({ value: locale, label: localeNames[locale] })),
    label: t("language.label"),
    onPick: (value) => choose(value as Locale),
  });
  const wrapper = document.createElement("div");
  wrapper.className = "language-choice";
  const text = document.createElement("span");
  text.textContent = t("language.label");
  wrapper.append(text, picker.root);
  return wrapper;
};
