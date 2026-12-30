import { socialLinks } from "@avraverse/platform/brand";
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

const svgIcon = (path: string, color?: string): SVGSVGElement => {
  const ns = "http://www.w3.org/2000/svg";
  const svg = document.createElementNS(ns, "svg");
  svg.setAttribute("viewBox", "0 0 24 24");
  svg.setAttribute("aria-hidden", "true");
  svg.setAttribute("focusable", "false");
  svg.classList.add("home__social-icon");
  const shape = document.createElementNS(ns, "path");
  shape.setAttribute("d", path);
  shape.setAttribute("fill-rule", "evenodd");
  if (color) shape.setAttribute("fill", color);
  svg.append(shape);
  return svg;
};

const devToIcon = (): SVGSVGElement => {
  const ns = "http://www.w3.org/2000/svg";
  const svg = document.createElementNS(ns, "svg");
  svg.setAttribute("viewBox", "0 0 24 24");
  svg.setAttribute("aria-hidden", "true");
  svg.setAttribute("focusable", "false");
  svg.classList.add("home__social-icon");
  const box = document.createElementNS(ns, "rect");
  box.setAttribute("x", "1"); box.setAttribute("y", "4");
  box.setAttribute("width", "22"); box.setAttribute("height", "16");
  box.setAttribute("rx", "3"); box.setAttribute("fill", "none");
  box.setAttribute("stroke", "currentColor"); box.setAttribute("stroke-width", "2");
  const label = document.createElementNS(ns, "text");
  label.setAttribute("x", "12"); label.setAttribute("y", "15.5");
  label.setAttribute("text-anchor", "middle"); label.setAttribute("font-size", "7");
  label.setAttribute("font-weight", "800"); label.setAttribute("fill", "currentColor");
  label.textContent = "DEV";
  svg.append(box, label);
  return svg;
};

/** Every canonical social profile (AI Lounge included) plus dev.to: the one socials section. */
const renderSocials = (): HTMLElement => {
  const entries = [
    ...socialLinks.map((link) => ({ ...link, glyph: svgIcon(link.icon, link.iconColor) })),
    { id: "dev-to", name: "dev.to", url: "https://dev.to/avraverse", glyph: devToIcon() },
  ];
  const heading = element("h2", "home__social-title", t("links.social"));
  heading.id = "home-social-title";
  const section = element(
    "section",
    "home__social",
    heading,
    element(
      "ul",
      "home__social-list",
      ...entries.map((link) => {
        const anchor = element("a", "home__social-link", link.glyph);
        anchor.href = link.url;
        anchor.target = "_blank";
        anchor.rel = "noopener noreferrer";
        anchor.title = link.name;
        anchor.setAttribute("aria-label", `${link.id === "ai-lounge" ? "Fabio" : "Avraverse"} on ${link.name} (opens in a new tab)`);
        return element("li", "", anchor);
      }),
    ),
  );
  section.setAttribute("aria-labelledby", heading.id);
  return section;
};

/** The home screen: a card for each app (Roadmap included), then every social profile. */
export const renderHome = (apps: readonly AppEntry[]): HTMLElement =>
  element(
    "div",
    "home",
    element("p", "home__intro", t("home.intro")),
    element("ul", "home__apps", ...apps.map((app) => element("li", "", renderCard(app)))),
    renderSocials(),
  );
