import { allLinksUrl, contactEmail, socialLinks, withBrand } from "../brand";
import { t } from "../../i18n";
import { askGateQuestion, passesGate } from "../parental-gate";

const EMAIL_ICON = "M2 4h20v16H2zM4 7v11h16V7l-8 6zm1.5-1L12 11l6.5-5z";

const icon = (path: string, color?: string): SVGSVGElement => {
  const ns = "http://www.w3.org/2000/svg";
  const svg = document.createElementNS(ns, "svg");
  svg.setAttribute("viewBox", "0 0 24 24");
  svg.setAttribute("aria-hidden", "true");
  const shape = document.createElementNS(ns, "path");
  shape.setAttribute("d", path);
  shape.setAttribute("fill-rule", "evenodd");
  if (color) shape.setAttribute("fill", color);
  svg.append(shape);
  return svg;
};

const renderLinks = (app: string, includeSocials = true, includeAllLinks = true): HTMLElement[] => {
  const invite = document.createElement("p");
  invite.textContent = t("contact.invite");
  invite.tabIndex = -1;

  const email = document.createElement("a");
  email.className = "contact__email";
  const subject = encodeURIComponent(t("contact.emailSubject", { app }));
  email.href = `mailto:${contactEmail}?subject=${subject}`;
  email.append(icon(EMAIL_ICON), contactEmail);

  const social = document.createElement("ul");
  social.className = "contact__social";
  social.setAttribute("aria-label", withBrand(t("contact.social")));
  social.append(
    ...socialLinks.map((link) => {
      const anchor = document.createElement("a");
      anchor.href = link.url;
      anchor.target = "_blank";
      anchor.rel = "noopener noreferrer";
      anchor.title = link.name;
      anchor.setAttribute("aria-label", link.name);
      anchor.append(icon(link.icon, link.iconColor));
      const item = document.createElement("li");
      item.append(anchor);
      return item;
    }),
  );

  const allLinks = document.createElement("a");
  allLinks.className = "contact__all-links";
  allLinks.href = allLinksUrl;
  allLinks.textContent = t("contact.allLinks");

  return [invite, email, ...(includeSocials ? [social] : []), ...(includeAllLinks ? [allLinks] : [])];
};

export type ContactOptions = {
  /** Kids' apps keep the grown-up multiplication; public pages can turn it off. */
  readonly gate?: boolean;
  /** Turn off when the page already shows its one socials section elsewhere. */
  readonly socials?: boolean;
  /** Turn off on Home, where the app cards and social row already are the links. */
  readonly allLinks?: boolean;
};

/**
 * Contact and feedback about `app`, its public name. By default the links leave the app, so
 * they are not on the page until a grown-up answers the parental gate. `random` picks the question.
 */
export const renderContact = (
  app: string,
  random: () => number = Math.random,
  options: ContactOptions = {},
): HTMLElement => {
  const title = document.createElement("h2");
  title.className = "contact__title";
  title.textContent = t("contact.title");

  const input = document.createElement("input");
  input.inputMode = "numeric";
  input.autocomplete = "off";
  input.required = true;

  const questionText = document.createElement("span");
  const label = document.createElement("label");
  label.className = "contact__question";
  label.append(questionText, input);

  const submit = document.createElement("button");
  submit.textContent = t("contact.gateSubmit");

  const message = document.createElement("p");
  message.className = "contact__message";
  message.setAttribute("role", "alert");

  let question = askGateQuestion(random);
  const showQuestion = () => {
    questionText.textContent = t("contact.gateQuestion", { a: question.a, b: question.b });
  };
  showQuestion();

  const gate = document.createElement("form");
  gate.className = "contact__gate";
  gate.append(label, submit, message);
  gate.addEventListener("submit", (event) => {
    event.preventDefault();
    if (passesGate(question, input.value)) {
      const links = renderLinks(app, options.socials !== false, options.allLinks !== false);
      gate.replaceWith(...links);
      links[0]?.focus();
      return;
    }
    question = askGateQuestion(random);
    showQuestion();
    input.value = "";
    message.textContent = t("contact.gateWrong");
    input.focus();
  });

  const section = document.createElement("section");
  section.className = "contact";
  if (options.gate === false) {
    section.append(title, ...renderLinks(app, options.socials !== false, options.allLinks !== false));
    return section;
  }
  section.append(title, gate);
  return section;
};
