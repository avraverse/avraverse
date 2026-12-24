import { t } from "@avraverse/platform/i18n";
import type { AppEntry } from "./apps";
import "@avraverse/platform/ui/theme.css";
import "@avraverse/platform/ui/parts.css";
import "./home.css";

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

const renderIcon = (icon: string): HTMLElement => {
  if (!icon.startsWith("/")) {
    const emoji = element("span", "app-card__icon app-card__icon--emoji", icon);
    emoji.setAttribute("aria-hidden", "true");
    return emoji;
  }
  const image = element("img", "app-card__icon");
  image.src = icon;
  image.alt = "";
  return image;
};

/** A link to the app, or a plain card with nothing to tap while the app is not online. */
const renderCard = ({ name, about, icon, url }: AppEntry): HTMLElement => {
  const text = element(
    "span",
    "app-card__text",
    element("strong", "app-card__name", name()),
    element("span", "app-card__about", about()),
  );
  if (url === undefined) {
    text.append(element("span", "app-card__not-ready", t("home.notReady")));
    return element("div", "app-card app-card--not-ready", renderIcon(icon), text);
  }
  const link = element("a", "app-card", renderIcon(icon), text);
  link.href = url;
  return link;
};

const renderGroup = (title: string, apps: readonly AppEntry[]): HTMLElement =>
  element(
    "section",
    "home__group",
    element("h2", "home__group-title", title),
    element("ul", "home__apps", ...apps.map((app) => element("li", "", renderCard(app)))),
  );

/** The home screen: a card for each app, with the apps for grown-ups in a group of their own. */
export const renderHome = (apps: readonly AppEntry[]): HTMLElement => {
  const groups = [
    { title: t("home.forFamily"), apps: apps.filter((app) => app.audience === "family") },
    { title: t("home.forGrownUps"), apps: apps.filter((app) => app.audience === "grownUps") },
  ];
  return element(
    "div",
    "home",
    element("p", "home__intro", t("home.intro")),
    ...groups.filter((group) => group.apps.length > 0).map((group) => renderGroup(group.title, group.apps)),
  );
};
