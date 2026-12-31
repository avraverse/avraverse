import {
  type AvraverseProfile,
  DEFAULT_AVATAR,
  generateNickname,
  isProfileAvatar,
  isProfileLanguage,
  type ProfileAvatar,
  type ProfileDraft,
  type ProfileLanguage,
  profileAvatars,
  sanitizeNickname,
} from "@avraverse/platform/profile";
import { createLanguagePicker, type LanguagePicker } from "@avraverse/platform/ui";
import { DEFAULT_VOICE, isVoiceGender, type VoiceGender } from "./voice";

const $ = <T extends HTMLElement = HTMLElement>(id: string): T => document.getElementById(id) as T;

export type ProfileCopy = {
  nick: string;
  animal: string;
  lang: string;
  voice: string;
  voiceFemale: string;
  voiceMale: string;
  welcomeTitle: string;
  welcomeHint: string;
  play: string;
  shuffle: string;
  settings: string;
  save: string;
  close: string;
  profile: string;
};

export type SettingsDraft = ProfileDraft & { voice: VoiceGender };

const fillAvatars = (host: HTMLElement, selected: ProfileAvatar, onPick: (avatar: ProfileAvatar) => void): void => {
  host.replaceChildren(
    ...profileAvatars.map((emoji) => {
      const button = document.createElement("button");
      button.type = "button";
      button.dataset.avatar = emoji;
      button.textContent = emoji;
      button.setAttribute("aria-label", emoji);
      button.setAttribute("aria-pressed", String(emoji === selected));
      button.onclick = () => onPick(emoji);
      return button;
    }),
  );
};

export const ESCAPING_LOCALES = ["es", "en-US", "en-GB", "it", "fr", "de", "pt", "ko", "ja"] as const;
const ESCAPING_LOCALE_NAMES: Record<string, string> = {
  es: "Español", "en-US": "English (US)", "en-GB": "English (UK)", it: "Italiano", fr: "Français",
  de: "Deutsch", pt: "Português", ko: "한국어", ja: "日本語",
};
/** In-app bottom-sheet picker (never native select: Android clips ko/ja below the fold). */
const mountLanguagePicker = (hostId: string, value: string, label: string, onPick?: (language: ProfileLanguage) => void): LanguagePicker => {
  const picker = createLanguagePicker({
    className: "welcome-lang-picker",
    value: normalizeLocale(value),
    choices: ESCAPING_LOCALES.map((locale) => ({ value: locale, label: ESCAPING_LOCALE_NAMES[locale] as string })),
    label,
    onPick: onPick ? (picked) => onPick(picked as ProfileLanguage) : undefined,
  });
  $(hostId).replaceChildren(picker.root);
  return picker;
};
const normalizeLocale = (value: string): string => (value === "en" ? "en-US" : value);
const safeNickname = (language: string, avatar: ProfileAvatar): string =>
  generateNickname((isProfileLanguage(language) ? language : "en") as ProfileLanguage, avatar);

const pickers: Record<string, LanguagePicker> = {};
const readDraft = (nickId: string, langId: string, avatar: ProfileAvatar): ProfileDraft => {
  const picked = normalizeLocale(pickers[langId]?.getValue() ?? "en-US");
  return {
    nickname: sanitizeNickname($<HTMLInputElement>(nickId).value),
    avatar,
    language: ((ESCAPING_LOCALES as readonly string[]).includes(picked) ? picked : "en-US") as ProfileLanguage,
  };
};

export const renderProfilePill = (profile: Pick<AvraverseProfile, "nickname" | "avatar">, settingsLabel: string): void => {
  $("avatar").textContent = profile.avatar;
  $("pillNick").textContent = profile.nickname;
  $("profilePill").setAttribute("aria-label", `${profile.avatar} ${profile.nickname}. ${settingsLabel}`);
};

export const showWelcome = (draft: ProfileDraft, copy: ProfileCopy, onPlay: (draft: ProfileDraft) => void, onLanguage: (language: ProfileLanguage, draft: ProfileDraft) => void): void => {
  let avatar: ProfileAvatar = isProfileAvatar(draft.avatar) ? draft.avatar : DEFAULT_AVATAR;
  $("welcome").hidden = false;
  $("gameApp").hidden = true;
  $("welcomeTitle").textContent = copy.welcomeTitle;
  $("welcomeHint").textContent = copy.welcomeHint;
  $("welcomePlay").textContent = copy.play;
  $("welcomeShuffle").setAttribute("aria-label", copy.shuffle);
  $("welcomeNick").setAttribute("aria-label", copy.nick);
  $("welcomeAvatars").setAttribute("aria-label", copy.animal);
  $("welcomeLangLabel").textContent = copy.lang;
  $<HTMLInputElement>("welcomeNick").value = draft.nickname;
  pickers.welcomeLang = mountLanguagePicker("welcomeLang", draft.language, copy.lang, (language) => {
    const nick = $<HTMLInputElement>("welcomeNick");
    if (!nick.dataset.edited) nick.value = safeNickname(language, avatar);
    onLanguage(language, readDraft("welcomeNick", "welcomeLang", avatar));
  });

  const paintAvatars = (): void => {
    fillAvatars($("welcomeAvatars"), avatar, (next) => {
      avatar = next;
      const nick = $<HTMLInputElement>("welcomeNick");
      if (!nick.dataset.edited) {
        nick.value = safeNickname(pickers.welcomeLang?.getValue() ?? "en-US", avatar);
      }
      paintAvatars();
    });
  };
  paintAvatars();

  $<HTMLInputElement>("welcomeNick").oninput = () => {
    $<HTMLInputElement>("welcomeNick").dataset.edited = "1";
  };
  $("welcomeShuffle").onclick = () => {
    const nick = $<HTMLInputElement>("welcomeNick");
    nick.value = safeNickname(pickers.welcomeLang?.getValue() ?? "en-US", avatar);
    delete nick.dataset.edited;
  };
  $("welcomePlay").onclick = () => onPlay(readDraft("welcomeNick", "welcomeLang", avatar));
};

export const hideWelcome = (): void => {
  $("welcome").hidden = true;
  $("gameApp").hidden = false;
};

const readVoice = (): VoiceGender => {
  const value = $<HTMLSelectElement>("settingsVoice").value;
  return isVoiceGender(value) ? value : DEFAULT_VOICE;
};

export const openProfileModal = (
  profile: SettingsDraft,
  copy: ProfileCopy,
  onSave: (draft: SettingsDraft) => void,
): void => {
  let avatar: ProfileAvatar = isProfileAvatar(profile.avatar) ? profile.avatar : DEFAULT_AVATAR;
  $("profileTitle").textContent = copy.settings;
  $("settingsSave").textContent = copy.save;
  $("settingsClose").textContent = copy.close;
  $("settingsShuffle").setAttribute("aria-label", copy.shuffle);
  $("settingsNick").setAttribute("aria-label", copy.nick);
  $("settingsAvatars").setAttribute("aria-label", copy.animal);
  $("settingsLangLabel").textContent = copy.lang;
  $("settingsVoice").setAttribute("aria-label", copy.voice);
  $("settingsVoiceLabel").textContent = copy.voice;
  const voiceSelect = $<HTMLSelectElement>("settingsVoice");
  voiceSelect.replaceChildren(
    Object.assign(document.createElement("option"), { value: "female", textContent: copy.voiceFemale }),
    Object.assign(document.createElement("option"), { value: "male", textContent: copy.voiceMale }),
  );
  $<HTMLInputElement>("settingsNick").value = profile.nickname;
  pickers.settingsLang = mountLanguagePicker("settingsLang", profile.language, copy.lang);
  voiceSelect.value = isVoiceGender(profile.voice) ? profile.voice : DEFAULT_VOICE;

  const paintAvatars = (): void => {
    fillAvatars($("settingsAvatars"), avatar, (next) => {
      avatar = next;
      paintAvatars();
    });
  };
  paintAvatars();

  $("settingsShuffle").onclick = () => {
    $<HTMLInputElement>("settingsNick").value = safeNickname(
      pickers.settingsLang?.getValue() ?? "en-US",
      avatar,
    );
  };
  $("settingsSave").onclick = () => onSave({ ...readDraft("settingsNick", "settingsLang", avatar), voice: readVoice() });
  $("settingsClose").onclick = closeProfileModal;
  $("profileModal").hidden = false;
  $<HTMLInputElement>("settingsNick").focus();
};

export const closeProfileModal = (): void => {
  $("profileModal").hidden = true;
};

export const copyFromDict = (ui: Record<string, string> | undefined): ProfileCopy => ({
  nick: ui?.nick || "Nickname",
  animal: ui?.animal || "Animal",
  lang: ui?.lang || "Language",
  voice: ui?.voice || "Voice",
  voiceFemale: ui?.voiceFemale || "Female",
  voiceMale: ui?.voiceMale || "Male",
  welcomeTitle: ui?.welcomeTitle || "Welcome!",
  welcomeHint: ui?.welcomeHint || "Pick a nickname, an animal and a language. Then tap Play.",
  play: ui?.play || "Play",
  shuffle: ui?.shuffle || "New nickname",
  settings: ui?.settings || "Profile and settings",
  save: ui?.save || "Save",
  close: ui?.close || "Close",
  profile: ui?.profile || "Profile",
});
