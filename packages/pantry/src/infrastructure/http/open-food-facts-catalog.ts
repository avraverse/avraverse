import type { CatalogProduct, ProductCatalog } from "../../application";
import { type Category, DEFAULT_CATEGORY } from "../../domain";

const API = "https://world.openfoodfacts.org";
const SEARCH_TIMEOUT_MS = 3000;

const CATEGORY_MAP: Array<[string, Category]> = [
  ['en:beverages', 'frescos'],
  ['en:water', 'frescos'],
  ['en:dairy', 'frescos'],
  ['en:milk', 'frescos'],
  ['en:meats', 'frescos'],
  ['en:fish', 'frescos'],
  ['en:hygiene', 'higiene'],
  ['en:beauty', 'higiene'],
  ['en:baby', 'bebe'],
  ['en:baby-foods', 'bebe'],
  ['en:cleaning', 'limpieza'],
  ['en:household', 'limpieza'],
  ['en:medications', 'farmacia'],
  ['en:health', 'farmacia'],
];

function mapCategory(tags: string[]): Category {
  for (const tag of tags) {
    for (const [key, category] of CATEGORY_MAP) {
      if (tag === key) return category;
    }
  }
  return DEFAULT_CATEGORY;
}

const capitalizeWords = (text: string): string =>
  text
    .split(" ")
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1).toLowerCase())
    .join(" ");

/** Open Food Facts, a free public database of products. */
export class OpenFoodFactsCatalog implements ProductCatalog {
  async findByBarcode(barcode: string): Promise<CatalogProduct | null> {
    try {
      const response = await fetch(
        `${API}/api/v2/product/${barcode}.json?fields=product_name,brands,categories_tags`,
      );
      const data = (await response.json()) as {
        status: number;
        product?: {
          product_name?: string | null;
          brands?: string | null;
          categories_tags?: string[] | null;
        };
      };
      if (data.status !== 1 || !data.product) return null;

      const { product_name, brands } = data.product;
      const tags = data.product.categories_tags ?? [];
      return {
        name: capitalizeWords(product_name ?? ""),
        brand: brands?.split(",")[0]?.trim() || null,
        category: tags.length > 0 ? mapCategory(tags) : null,
        barcode,
      };
    } catch {
      return null;
    }
  }

  /** The brand and name of the first product found. */
  async searchByName(name: string): Promise<{ brand?: string; productName?: string }> {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), SEARCH_TIMEOUT_MS);
    try {
      const response = await fetch(
        `${API}/cgi/search.pl?search_terms=${encodeURIComponent(name)}&json=1&page_size=1&fields=brands,product_name`,
        { signal: controller.signal },
      );
      if (!response.ok) return {};
      const data = (await response.json()) as {
        products?: { brands?: string; product_name?: string }[];
      };
      const hit = data.products?.[0];
      const brand = hit?.brands || undefined;
      const productName = hit?.product_name || undefined;
      return brand || productName ? { brand, productName } : {};
    } catch {
      return {};
    } finally {
      clearTimeout(timeoutId);
    }
  }
}
