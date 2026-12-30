import { appNames, appUrls } from "@avraverse/platform/brand";
import { t } from "@avraverse/platform/i18n";

export type AppEntry = {
  readonly id: string;
  /** Read when the screen is drawn, because some names change with the language. */
  readonly name: () => string;
  readonly about: () => string;
  /** The app's own icon, from `public/app-icons/`. */
  readonly icon: string;
  /** Missing until the app is online; its card then says it is not ready yet. */
  readonly url?: string;
};

/** Every small app, in the order the home screen shows them: the ones that open come first. */
export const apps: readonly AppEntry[] = [
  {
    id: "my-day",
    name: () => appNames.myDay,
    about: () => t("home.apps.myDay.about"),
    icon: "/app-icons/my-day.svg",
    url: appUrls.myDay,
  },
  {
    id: "workout",
    name: () => appNames.workout,
    about: () => t("home.apps.workout.about"),
    icon: "/app-icons/workout.svg",
    url: appUrls.workout,
  },
  {
    id: "escaping-letters",
    name: () => appNames.escapingLetters,
    about: () => t("home.apps.escapingLetters.about"),
    icon: "/app-icons/escaping-letters.png",
    url: appUrls.escapingLetters,
  },
  {
    id: "chat-rpg",
    name: () => "Avra Realms",
    about: () => "18+ invite-only play-by-chat worlds: The Lantern Shore and The Three Tides.",
    icon: "/app-icons/chat-rpg.svg",
    url: "https://rpg.avraverse.app/",
  },
  {
    id: "roadmap",
    name: () => "Roadmap",
    about: () => "Now, next and later: where Avraverse is going.",
    icon: "/app-icons/roadmap.svg",
    url: "https://avraverse.app/roadmap",
  },
  {
    id: "family-pantry",
    name: () => appNames.familyPantry,
    about: () => t("home.apps.familyPantry.about"),
    icon: "/app-icons/family-pantry.png",
    url: "https://pantry.avraverse.app/",
  },
  {
    id: "exam-practice",
    name: () => t("home.apps.examPractice.name"),
    about: () => t("home.apps.examPractice.about"),
    icon: "/app-icons/exam-practice.png",
  },
];

/** Apps that already have a public address, in the same order as the home screen. */
export const activeApps: readonly (AppEntry & { readonly url: string })[] = apps.filter(
  (app): app is AppEntry & { readonly url: string } => app.url !== undefined,
);
