import { appNames } from "@avraverse/platform/brand";
import logoUrl from "@avraverse/platform/brand/logo.svg";
import { savedLocale, setLocale, startLocale } from "@avraverse/platform/i18n";
import { loadProfile } from "@avraverse/platform/profile";
import { installUpdateBanner, renderBuildInfo } from "@avraverse/platform/ui";
import {
  completeStep,
  editRoutine,
  LocalStorageRoutineProgressStore,
  LocalStorageRoutineStore,
  localDate,
  restoreProgress,
  restoreRoutine,
} from "@avraverse/routines";
import { MY_DAY_VERSION } from "./app-version";
import { mountMyDay } from "./my-day";
import { inCurrentLanguage, morningRoutine } from "./my-day/sample-routine";
import { pageTitle } from "./page-title";

const sharedProfile = loadProfile();
// An explicit in-app choice wins over the shared profile: the parents' language
// picker saves avraverse.locale, and it must not be overridden on reload.
const locale =
  savedLocale(window.localStorage) ??
  sharedProfile?.language ??
  startLocale(window.localStorage, navigator.languages);
setLocale(locale);
document.documentElement.lang = locale;
document.title = pageTitle();

const logo = document.createElement("img");
logo.src = logoUrl;
logo.alt = "";
logo.width = 96;
logo.height = 96;

const name = document.createElement("h1");
name.textContent = appNames.myDay;

const app = document.querySelector<HTMLElement>("#app");
if (app) {
  app.append(logo, name);
  if (sharedProfile) {
    const chip = document.createElement("p");
    chip.className = "shared-profile-chip";
    chip.textContent = `${sharedProfile.avatar} ${sharedProfile.nickname}`;
    app.append(chip);
  }
  const routineStore = new LocalStorageRoutineStore(window.localStorage);
  const progressStore = new LocalStorageRoutineProgressStore(window.localStorage);
  mountMyDay(
    app,
    restoreProgress(
      inCurrentLanguage(restoreRoutine(routineStore, morningRoutine())),
      progressStore,
      localDate(new Date()),
    ),
    (routine, stepId, date) => completeStep(routine, stepId, progressStore, date),
    undefined,
    undefined,
    (routine, change) => editRoutine(routine, change, routineStore),
  );
  app.append(renderBuildInfo(__BUILD_INFO__, appNames.myDay, MY_DAY_VERSION));
}

installUpdateBanner();
