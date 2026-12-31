/**
 * Deterministic recipe ideas from what is actually in the pantry.
 * No AI, no invented stock: an idea only lists products the family has
 * (stock > 0) as "uses", and everything else it needs as "missing".
 * Ideas that use something expiring soon rank first.
 */

export interface InventoryItem {
  readonly id: string;
  readonly name: string;
  readonly stock: number;
  readonly expiresAt: string | null;
}

export interface RecipeIdea {
  /** Stable id; the UI translates it. */
  readonly id: string;
  /** Inventory product names this idea uses. Never invented. */
  readonly uses: readonly string[];
  /** Canonical ingredient ids not in the pantry; the UI translates them. */
  readonly missing: readonly string[];
  /** True when it uses something expiring within 3 days. */
  readonly usesExpiringSoon: boolean;
  readonly vegetarian: boolean;
}

interface Template {
  readonly id: string;
  readonly vegetarian: boolean;
  /** Canonical ingredient id -> name fragments in the family's languages. */
  readonly needs: readonly (readonly [string, readonly string[]])[];
}

const EGGS = ["huevo", "egg", "uova", "oeuf", "œuf", "ei", "ovo"] as const;
const CHEESE = ["queso", "cheese", "formaggio", "fromage", "käse", "queijo"] as const;
const TOMATO = ["tomate", "tomato", "pomodoro", "tomate", "tomate", "tomate"] as const;
const PASTA = ["pasta", "fideo", "noodle", "spaghetti", "macarr", "nudel", "massa"] as const;
const RICE = ["arroz", "rice", "riso", "riz", "reis"] as const;
const CHICKEN = ["pollo", "chicken", "poulet", "hähnchen", "frango"] as const;
const POTATO = ["papa", "patata", "potato", "patate", "pomme de terre", "kartoffel", "batata"] as const;
const TUNA = ["atún", "atun", "tuna", "tonno", "thon", "thunfisch", "atum"] as const;
const BREAD = ["pan", "bread", "pane", "pain", "brot", "pão", "pao"] as const;
const BANANA = ["banana", "plátano", "platano", "banane"] as const;
const MILK = ["leche", "milk", "latte", "lait", "milch", "leite"] as const;
const VEG = ["verdura", "vegetable", "verdure", "légume", "legume", "gemüse", "legume", "zanahoria", "carrot", "cebolla", "onion"] as const;
const FLOUR = ["harina", "flour", "farina", "farine", "mehl", "farinha"] as const;

const TEMPLATES: readonly Template[] = [
  { id: "omelette", vegetarian: true, needs: [["huevos", EGGS], ["queso", CHEESE]] },
  { id: "pasta-tomato", vegetarian: true, needs: [["pasta", PASTA], ["tomate", TOMATO], ["queso", CHEESE]] },
  { id: "fried-rice", vegetarian: true, needs: [["arroz", RICE], ["huevos", EGGS], ["verduras", VEG]] },
  { id: "chicken-potatoes", vegetarian: false, needs: [["pollo", CHICKEN], ["papas", POTATO]] },
  { id: "tuna-salad", vegetarian: false, needs: [["atún", TUNA], ["tomate", TOMATO], ["huevos", EGGS]] },
  { id: "cheese-sandwich", vegetarian: true, needs: [["pan", BREAD], ["queso", CHEESE]] },
  { id: "banana-smoothie", vegetarian: true, needs: [["banana", BANANA], ["leche", MILK]] },
  { id: "quick-pizza", vegetarian: true, needs: [["harina", FLOUR], ["tomate", TOMATO], ["queso", CHEESE]] },
  { id: "veg-soup", vegetarian: true, needs: [["verduras", VEG], ["papas", POTATO]] },
  { id: "scrambled-eggs", vegetarian: true, needs: [["huevos", EGGS], ["pan", BREAD]] },
];

const SOON_MS = 3 * 24 * 60 * 60 * 1000;

export const generateRecipeIdeas = (
  inventory: readonly InventoryItem[],
  options: { vegetarianOnly?: boolean; now?: Date } = {},
): RecipeIdea[] => {
  const now = (options.now ?? new Date()).getTime();
  const available = inventory.filter((item) => item.stock > 0);
  const find = (fragments: readonly string[]) =>
    available.find((item) => {
      const name = item.name.toLowerCase();
      return fragments.some((fragment) => name.includes(fragment));
    });

  return TEMPLATES.filter((template) => !options.vegetarianOnly || template.vegetarian)
    .map((template) => {
      const uses: string[] = [];
      const missing: string[] = [];
      let usesExpiringSoon = false;
      for (const [ingredient, fragments] of template.needs) {
        const item = find(fragments);
        if (item) {
          uses.push(item.name);
          if (item.expiresAt) {
            const expiry = new Date(item.expiresAt).getTime();
            if (expiry >= now && expiry - now <= SOON_MS) usesExpiringSoon = true;
          }
        } else {
          missing.push(ingredient);
        }
      }
      return { id: template.id, uses, missing, usesExpiringSoon, vegetarian: template.vegetarian };
    })
    // An idea must use at least one real product; never invent a meal from nothing.
    .filter((idea) => idea.uses.length > 0)
    .sort(
      (a, b) =>
        Number(b.usesExpiringSoon) - Number(a.usesExpiringSoon) ||
        a.missing.length - b.missing.length ||
        b.uses.length - a.uses.length ||
        a.id.localeCompare(b.id),
    );
};
