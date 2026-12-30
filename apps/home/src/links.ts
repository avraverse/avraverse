import { aiLoungeLinks, brand, homeUrl, socialLinks, tipUrl, withBrand } from "@avraverse/platform/brand";
import { t } from "@avraverse/platform/i18n";
import { activeApps } from "./apps";
import "@avraverse/platform/ui/theme.css";
import "@avraverse/platform/ui/parts.css";
import "./links.css";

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

const renderIcon = (icon: string): HTMLImageElement => {
  const image = element("img", "links-card__icon");
  image.src = icon;
  image.alt = "";
  return image;
};

const renderSvgIcon = (path: string, color?: string): SVGSVGElement => {
  const ns = "http://www.w3.org/2000/svg";
  const svg = document.createElementNS(ns, "svg");
  svg.setAttribute("viewBox", "0 0 24 24");
  svg.setAttribute("aria-hidden", "true");
  svg.classList.add("links-card__glyph");
  const shape = document.createElementNS(ns, "path");
  shape.setAttribute("d", path);
  shape.setAttribute("fill-rule", "evenodd");
  if (color) shape.setAttribute("fill", color);
  svg.append(shape);
  return svg;
};

const renderCard = (
  href: string,
  name: string,
  about: string,
  icon?: string | SVGSVGElement,
  external = false,
): HTMLAnchorElement => {
  const text = element(
    "span",
    "links-card__text",
    element("strong", "links-card__name", name),
    ...(about ? [element("span", "links-card__about", about)] : []),
  );
  const glyph = typeof icon === "string" ? renderIcon(icon) : icon;
  const link = element("a", "links-card", ...(glyph ? [glyph] : []), text);
  link.href = href;
  if (external) {
    link.target = "_blank";
    link.rel = "noopener noreferrer";
  }
  return link;
};

const renderList = (label: string, cards: HTMLElement[]): HTMLElement =>
  element(
    "section",
    "links-group",
    element("h2", "links-group__title", label),
    element("ul", "links-group__list", ...cards.map((card) => element("li", "", card))),
  );

export type LinksPageOptions = {
  readonly tipUrl?: string;
};

/** The public links page: apps, socials, AI Lounge, and an optional tip jar. */
export const renderLinksPage = ({ tipUrl: tip = tipUrl }: LinksPageOptions = {}): HTMLElement => {
  const appCards = [
    renderCard(homeUrl, brand.name, t("links.homeAbout"), "/icon.svg"),
    ...activeApps.map((app) => renderCard(app.url, app.name(), app.about(), app.icon)),
  ];
  // One icon-only social row (AI Lounge profile included); More keeps only the invite.
  const socialRow = element(
    "ul",
    "links-social-row",
    ...socialLinks.map((link) => {
      const anchor = element("a", "links-social-link", renderSvgIcon(link.icon, link.iconColor));
      anchor.href = link.url;
      anchor.target = "_blank";
      anchor.rel = "noopener noreferrer";
      anchor.title = link.name;
      anchor.setAttribute("aria-label", `${link.id === "ai-lounge" ? "Fabio" : "Avraverse"} on ${link.name} (opens in a new tab)`);
      return element("li", "", anchor);
    }),
  );
  const moreCards = aiLoungeLinks
    .filter((link) => link.id === "ai-lounge-invite")
    .map((link) => renderCard(link.url, t(link.labelKey), "", undefined, true));

  const page = element(
    "div",
    "links-page",
    element("p", "links-page__intro", withBrand(t("links.description"))),
    renderList(t("links.apps"), appCards),
    element("section", "links-group", element("h2", "links-group__title", t("links.social")), socialRow),
    renderList(t("links.more"), moreCards),
  );

  if (tip.trim() !== "") {
    const coffee = renderCard(tip, t("links.tip"), "", undefined, true);
    coffee.classList.add("links-card--tip");
    page.append(renderList(t("links.tip"), [coffee]));
  }

  return page;
};
