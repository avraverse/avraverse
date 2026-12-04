import { brand, logoSvg } from "@avraverse/platform/brand";
import { pageTitle } from "./page-title";

document.title = pageTitle();

const logo = document.createElement("img");
logo.src = `data:image/svg+xml,${encodeURIComponent(logoSvg)}`;
logo.alt = "";
logo.width = 160;
logo.height = 160;

const name = document.createElement("h1");
name.textContent = brand.name;

document.querySelector("#app")?.replaceChildren(logo, name);
