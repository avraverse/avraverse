import { LOOK_COLORS, canGoShirtless, normalizeLook } from "./looks.js";

// Kept apart from "avraverse.workout", so workout history and backups are never touched.
// Each figure keeps its own look. The man came first, so the plain key is his.
const lookKey = (body) => `avraverse.workout.figure-look${body === "man" ? "" : `.${body}`}`;
// The timer sets AVRA_TR to translate; the test page has no other languages.
const tr = (text) => (globalThis.AVRA_TR ? globalThis.AVRA_TR(text) : text);
const PART_NAMES = { shirt: "Shirt", shorts: "Shorts", shoes: "Shoes", hair: "Hair" };

export function loadLook(body = "man") {
  try {
    return normalizeLook(JSON.parse(localStorage.getItem(lookKey(body))), body);
  } catch {
    return normalizeLook(null, body);
  }
}

function saveLook(look, body) {
  try {
    localStorage.setItem(lookKey(body), JSON.stringify(look));
  } catch {
    // Storage can be full or blocked. The look still applies until the page closes.
  }
}

function element(tag, properties, ...children) {
  const node = Object.assign(document.createElement(tag), properties);
  node.append(...children);
  return node;
}

/** The colour and shirt choices. Every change is saved and passed to `onChange`. Styles: look-panel.css. */
export function createLookPanel(startLook, onChange, body = "man") {
  let look = startLook;

  const shirtButtons = [true, false].map((shirtOn) => {
    const button = element("button", { type: "button", textContent: tr(shirtOn ? "Shirt on" : "Shirt off") });
    button.dataset.shirt = shirtOn ? "on" : "off";
    button.addEventListener("click", () => change({ shirtOn }));
    return button;
  });

  const swatches = [];
  const rows = Object.entries(LOOK_COLORS).map(([part, colors]) => {
    const group = element("div", { className: "swatches" });
    group.dataset.part = part;
    group.setAttribute("role", "group");
    group.setAttribute("aria-label", tr(`${PART_NAMES[part]} colour`));
    for (const { id, name, hex } of colors) {
      const button = element("button", { type: "button", className: "swatch", title: tr(name) });
      button.dataset.color = id;
      button.style.setProperty("--swatch", hex);
      button.setAttribute("aria-label", tr(name));
      // Picking a shirt colour also puts the shirt back on.
      button.addEventListener("click", () => change({ [part]: id, ...(part === "shirt" && { shirtOn: true }) }));
      swatches.push({ button, part, id });
      group.append(button);
    }
    return element("div", { className: "look-row" }, element("span", { className: "look-name", textContent: tr(PART_NAMES[part]) }), group);
  });

  const reset = element("button", { type: "button", className: "look-reset", textContent: tr("Reset look") });
  reset.addEventListener("click", () => change(normalizeLook(null, body)));

  function show() {
    for (const { button, part, id } of swatches) {
      button.setAttribute("aria-pressed", String(look[part] === id));
      if (part === "shirt") button.parentElement.dataset.off = String(!look.shirtOn);
    }
    for (const button of shirtButtons) {
      button.setAttribute("aria-pressed", String((button.dataset.shirt === "on") === look.shirtOn));
    }
  }

  function change(next) {
    look = normalizeLook({ ...look, ...next }, body);
    saveLook(look, body);
    show();
    onChange(look);
  }

  show();
  const toggle = canGoShirtless(body) ? [element("div", { className: "look-toggle" }, ...shirtButtons)] : [];
  return element("div", { className: "look-panel" }, ...toggle, ...rows, reset);
}
