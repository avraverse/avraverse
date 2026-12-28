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
    });
    return button;
  });
  avatars.append(...avatarButtons);

  const language = element("select", "home-profile__lang") as HTMLSelectElement;
  language.id = "homeProfileLang";
  language.setAttribute("aria-label", t("home.profileLanguage"));
  language.append(
    ...profileLanguages.map((code) => {
      const option = document.createElement("option");
      option.value = code;
      option.lang = code;
      option.textContent = profileLanguageNames[code];
      return option;
    }),
  );
  language.value = initial.language;

  shuffle.addEventListener("click", () => {
    nickname.value = generateNickname(language.value as ProfileLanguage, avatar);
  });

  const save = element("button", "home-profile__save", t("home.saveProfile")) as HTMLButtonElement;
  save.type = "button";
  save.id = "homeSaveProfile";
  save.addEventListener("click", () => onSave(read()));

  const read = (): ProfileDraft => ({
    nickname: nickname.value,
    avatar,
    language: language.value as ProfileLanguage,
  });

  const root = element(
    "section",
    "home-profile",
    element("h2", "home-profile__title", t("home.profileTitle")),
    element("p", "home-profile__hint", t("home.profileHint")),
    element("label", "home-profile__label", t("home.nickname"), nickname),
    shuffle,
    avatars,
    element("label", "home-profile__label", t("home.profileLanguage"), language),
    save,
  );
  root.id = "homeProfile";

  return { root, read };
};
