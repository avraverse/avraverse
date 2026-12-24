import { PURCHASE_TAGS, type Purchase, type PurchaseTag } from "./purchase";

export interface TagAverage {
  readonly tag: PurchaseTag;
  readonly average: number;
  readonly count: number;
}

/** The average purchase of each tag in use, always in the same order. */
export const averageByTag = (
  purchases: readonly Pick<Purchase, "tag" | "total">[],
): TagAverage[] =>
  PURCHASE_TAGS.flatMap((tag) => {
    const totals = purchases.filter((purchase) => purchase.tag === tag).map(({ total }) => total);
    if (totals.length === 0) return [];
    const sum = totals.reduce((acc, total) => acc + total, 0);
    return [{ tag, average: sum / totals.length, count: totals.length }];
  });
