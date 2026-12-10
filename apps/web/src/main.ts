import { brand } from "@avraverse/platform/brand";
import logoUrl from "@avraverse/platform/brand/logo.svg";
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
  mountMyDay(app, morningRoutine);
}
