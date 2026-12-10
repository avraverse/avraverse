import { brand } from "@avraverse/platform/brand";
import logoUrl from "@avraverse/platform/brand/logo.svg";
import {
  completeStep,
  LocalStorageRoutineProgressStore,
  localDate,
  restoreProgress,
} from "@avraverse/routines";
import { mountMyDay } from "./my-day";
import { morningRoutine } from "./my-day/sample-routine";
import { pageTitle } from "./page-title";

document.title = pageTitle();

const logo = document.createElement("img");
logo.src = logoUrl;
logo.alt = "";
logo.width = 96;
logo.height = 96;

const name = document.createElement("h1");
name.textContent = brand.name;

const app = document.querySelector<HTMLElement>("#app");
if (app) {
  app.append(logo, name);
  const progressStore = new LocalStorageRoutineProgressStore(window.localStorage);
  const today = () => localDate(new Date());
  mountMyDay(app, restoreProgress(morningRoutine, progressStore, today()), (routine, stepId) =>
    completeStep(routine, stepId, progressStore, today()),
  );
}
