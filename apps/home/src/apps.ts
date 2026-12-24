import { appNames, appUrls } from "@avraverse/platform/brand";
import { t } from "@avraverse/platform/i18n";

export type AppEntry = {
  readonly id: string;
  /** Read when the screen is drawn, because some names change with the language. */
  readonly name: () => string;
  readonly about: () => string;
  /** The app's own icon, from `public/app-icons/`. */
  readonly icon: string;
  readonly audience: "family" | "grownUps";
  /** Missing until the app is online; its card then says it is not ready yet. */
  readonly url?: string;
};

/** Every small app, in the order the home screen shows them. */
export const apps: readonly AppEntry[] = [
  {
    id: "my-day",
    name: () => appNames.myDay,
    about: () => t("home.apps.myDay.about"),
    icon: "/app-icons/my-day.svg",
    audience: "family",
    url: appUrls.myDay,
  },
  {
    id: "escaping-letters",
    name: () => appNames.escapingLetters,
    about: () => t("home.apps.escapingLetters.about"),
    icon: "/app-icons/escaping-letters.png",
    audience: "family",
  },
  {
    id: "exam-practice",
    name: () => t("home.apps.examPractice.name"),
    about: () => t("home.apps.examPractice.about"),
    icon: "/app-icons/exam-practice.png",
    audience: "family",
  },
  {
    id: "family-pantry",
    name: () => appNames.familyPantry,
    about: () => t("home.apps.familyPantry.about"),
    icon: "/app-icons/family-pantry.png",
    audience: "family",
  },
  {
    id: "workout",
    name: () => appNames.workout,
    about: () => t("home.apps.workout.about"),
    icon: "/app-icons/workout.svg",
    audience: "grownUps",
    url: appUrls.workout,
  },
];
