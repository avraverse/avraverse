/** The colours of the figure's clothes and hair. No imports, so the tests can read this file on its own. */

/** What people can choose. The first colour of each part is the man's default. */
export const LOOK_COLORS = {
  shirt: [
    { id: "teal", name: "Teal", hex: "#1f9e94" },
    { id: "blue", name: "Blue", hex: "#2f6fd6" },
    { id: "red", name: "Red", hex: "#c8373f" },
    { id: "yellow", name: "Yellow", hex: "#f0b429" },
    { id: "purple", name: "Purple", hex: "#7b4fc4" },
    { id: "white", name: "White", hex: "#e6eaf0" },
    { id: "black", name: "Black", hex: "#23262e" },
  ],
  shorts: [
    { id: "slate", name: "Slate", hex: "#343c4e" },
    { id: "black", name: "Black", hex: "#1a1c22" },
    { id: "grey", name: "Grey", hex: "#7d8696" },
    { id: "blue", name: "Blue", hex: "#24509e" },
    { id: "red", name: "Red", hex: "#a02c34" },
    { id: "green", name: "Green", hex: "#3d6b45" },
  ],
  shoes: [
    { id: "white", name: "White", hex: "#dfe5ee" },
    { id: "black", name: "Black", hex: "#262a33" },
    { id: "red", name: "Red", hex: "#c8373f" },
    { id: "blue", name: "Blue", hex: "#2f6fd6" },
  ],
  hair: [
    { id: "brown", name: "Dark brown", hex: "#3a2417" },
    { id: "black", name: "Black", hex: "#15120f" },
    { id: "chestnut", name: "Chestnut", hex: "#6b3a1e" },
    { id: "blond", name: "Blond", hex: "#c79a52" },
    { id: "red", name: "Red", hex: "#a3451c" },
    { id: "grey", name: "Grey", hex: "#8d9096" },
  ],
};

/** The colours the other figures start with. */
const START_LOOKS = {
  woman: { shirt: "purple", shorts: "black", shoes: "white", hair: "chestnut" },
  girl: { shirt: "yellow", shorts: "blue", shoes: "red", hair: "brown" },
  boy: { shirt: "red", shorts: "slate", shoes: "blue", hair: "chestnut" },
};

/** Only the man can take the shirt off. The woman, the girl and the boy always wear it. */
export const canGoShirtless = (body) => body === "man";

/** Fills gaps and replaces unknown values with the defaults, so stored looks are always safe to use. */
export function normalizeLook(look, body = "man") {
  const known = { shirtOn: look?.shirtOn !== false || !canGoShirtless(body) };
  for (const [part, colors] of Object.entries(LOOK_COLORS)) {
    const has = (id) => colors.some((color) => color.id === id);
    known[part] = [look?.[part], START_LOOKS[body]?.[part]].find(has) || colors[0].id;
  }
  return known;
}
