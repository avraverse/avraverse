import {
  type AvraverseProfile,
  DEFAULT_AVATAR,
  generateNickname,
  NICKNAME_MAX_LENGTH,
  type ProfileAvatar,
  type ProfileDraft,
  type ProfileLanguage,
  profileAvatars,
  profileLanguageNames,
  profileLanguages,
} from "@avraverse/platform/profile";
import { t } from "@avraverse/platform/i18n";
import { createLanguagePicker } from "@avraverse/platform/ui";

const element = <K extends keyof HTMLElementTagNameMap>(
  tag: K,
  className: string,
  ...children: (Node | string)[]
): HTMLElementTagNameMap[K] => {
  const node = document.createElement(tag);
  node.className = className;
  node.append(...children);
  return node;
};

export type HomeProfileEditor = {
  root: HTMLElement;
  read: () => ProfileDraft;
};

/** Nickname, avatar and language editor for the shared Avraverse profile. */
export const renderProfileEditor = (
  initial: ProfileDraft | AvraverseProfile,
  onSave: (draft: ProfileDraft) => void,
  saved = true,
): HomeProfileEditor => {
  const nickname = element("input", "home-profile__nick") as HTMLInputElement;
  nickname.id = "homeNick";
  nickname.maxLength = NICKNAME_MAX_LENGTH;
  nickname.value = initial.nickname;
  nickname.setAttribute("aria-label", t("home.nickname"));
  nickname.autocomplete = "off";

  const shuffle = element("button", "home-profile__shuffle", t("home.shuffle")) as HTMLButtonElement;
  shuffle.type = "button";
  shuffle.id = "homeShuffle";

  let avatar: ProfileAvatar = initial.avatar || DEFAULT_AVATAR;
  const avatars = element("div", "home-profile__avatars");
  avatars.setAttribute("role", "listbox");
  avatars.setAttribute("aria-label", t("home.avatar"));
  const avatarButtons = profileAvatars.map((emoji) => {
    const button = element("button", "home-profile__avatar", emoji) as HTMLButtonElement;
    button.type = "button";
    button.dataset.avatar = emoji;
    button.setAttribute("aria-label", emoji);
    button.setAttribute("aria-pressed", String(emoji === avatar));
    button.addEventListener("click", () => {
      avatar = emoji;
      for (const each of avatarButtons) each.setAttribute("aria-pressed", String(each.dataset.avatar === avatar));
      nickname.dispatchEvent(new Event("input"));
    });
    return button;
  });
  avatars.append(...avatarButtons);

  const languagePicker = createLanguagePicker({
    id: "homeProfileLang",
    className: "home-profile__lang",
    value: initial.language,
    choices: profileLanguages.map((code) => ({ value: code, label: profileLanguageNames[code] })),
    label: t("home.profileLanguage"),
    onPick: () => { status.textContent = ""; refreshSummary(); },
  });
  const language = languagePicker.root;

  shuffle.addEventListener("click", () => {
    nickname.value = generateNickname(languagePicker.getValue() as ProfileLanguage, avatar);
    nickname.dispatchEvent(new Event("input"));
  });

  const read = (): ProfileDraft => ({
    nickname: nickname.value,
    avatar,
    language: languagePicker.getValue() as ProfileLanguage,
  });

  const summaryText = element("span", "home-profile__summary-text");
  const status = element("span", "home-profile__status");
  status.id = "homeProfileStatus";
  status.setAttribute("aria-live", "polite");
  const summary = element(
    "summary",
    "home-profile__summary",
    summaryText,
    status,
    element("span", "home-profile__edit", t("home.profileEdit")),
  );
  const refreshSummary = (): void => {
    const draft = read();
    summaryText.textContent = `${draft.avatar} ${draft.nickname} · ${profileLanguageNames[draft.language]}`;
  };

  const save = element("button", "home-profile__save", t("home.saveProfile")) as HTMLButtonElement;
  save.type = "button";
  save.id = "homeSaveProfile";
  save.addEventListener("click", () => {
    onSave(read());
    refreshSummary();
    status.textContent = `✓ ${t("home.profileSaved")}`;
    root.open = false;
  });
  for (const input of [nickname]) input.addEventListener("input", () => { status.textContent = ""; refreshSummary(); });

  const body = element(
    "div",
    "home-profile__body",
    element("h2", "home-profile__title", t("home.profileTitle")),
    element("p", "home-profile__hint", t("home.profileHint")),
    element("label", "home-profile__label", t("home.nickname"), nickname),
    shuffle,
    avatars,
    element("div", "home-profile__label", t("home.profileLanguage"), language),
    save,
  );
  const root = element("details", "home-profile", summary, body) as HTMLDetailsElement;
  root.id = "homeProfile";
  root.open = !saved;
  refreshSummary();

  return { root, read };
};
