import { brand } from "@avraverse/platform/brand";
import logoUrl from "@avraverse/platform/brand/logo.svg";
import { pageTitle } from "./page-title";

document.title = pageTitle();

const logo = document.createElement("img");
logo.src = logoUrl;
logo.alt = "";
logo.width = 96;
logo.height = 96;

const name = document.createElement("h1");
name.textContent = brand.name;

document.querySelector("#app")?.append(logo, name);
