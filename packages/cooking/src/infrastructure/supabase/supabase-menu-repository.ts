import type { SupabaseClient } from "@supabase/supabase-js";
import type { MenuRepository, StockAfterMeal } from "../../application";
import type { MealSlot, NewMeal, PlannedMeal, ProductUse } from "../../domain";
import { check } from "./check";
import { RECIPE_COLUMNS, type RecipeRow, recipeFromRow } from "./recipe-row";

const MEAL_COLUMNS = `id, planned_on, slot, servings, confirmed_at, recipes(${RECIPE_COLUMNS})`;

interface MealRow {
  id: string;
  planned_on: string;
  slot: MealSlot;
  servings: number;
  confirmed_at: string | null;
  recipes: RecipeRow;
}

interface StockRow {
  name: string;
  unit: string | null;
  stock: number | string;
  min_stock: number | string;
}

const mealFromRow = (row: MealRow): PlannedMeal => ({
  id: row.id,
  day: row.planned_on,
  slot: row.slot,
  servings: row.servings,
  recipe: recipeFromRow(row.recipes),
  confirmed: row.confirmed_at !== null,
});

export class SupabaseMenuRepository implements MenuRepository {
  constructor(private readonly supabase: SupabaseClient) {}

  async meals(familyGroupId: string, from: string, to: string): Promise<PlannedMeal[]> {
    const { data } = check(
      await this.supabase
        .from("planned_meals")
        .select(MEAL_COLUMNS)
        .eq("family_group_id", familyGroupId)
        .gte("planned_on", from)
        .lte("planned_on", to)
        .order("created_at"),
    );
    return ((data ?? []) as unknown as MealRow[]).map(mealFromRow);
  }

  async find(familyGroupId: string, mealId: string): Promise<PlannedMeal | undefined> {
    // As with the recipes: an id that is not a UUID is a meal that is not there.
    const { data } = await this.supabase
      .from("planned_meals")
      .select(MEAL_COLUMNS)
      .eq("id", mealId)
      .eq("family_group_id", familyGroupId)
      .maybeSingle();
    return data ? mealFromRow(data as unknown as MealRow) : undefined;
  }

  async plan(familyGroupId: string, meal: NewMeal): Promise<void> {
    check(
      await this.supabase.from("planned_meals").insert({
        family_group_id: familyGroupId,
        recipe_id: meal.recipeId,
        planned_on: meal.day,
        slot: meal.slot,
        servings: meal.servings,
      }),
    );
  }

  async remove(mealId: string): Promise<void> {
    check(await this.supabase.from("planned_meals").delete().eq("id", mealId));
  }

  async confirm(mealId: string, uses: readonly ProductUse[]): Promise<StockAfterMeal[]> {
    const { data } = check(
      await this.supabase.rpc("confirm_meal", {
        p_meal_id: mealId,
        p_uses: uses.map(({ pantryItemId, quantity }) => ({ item_id: pantryItemId, quantity })),
      }),
    );
    return ((data ?? []) as StockRow[]).map((row) => ({
      name: row.name,
      unit: row.unit,
      stock: Number(row.stock),
      minStock: Number(row.min_stock),
    }));
  }

  async undo(mealId: string): Promise<void> {
    check(await this.supabase.rpc("undo_meal", { p_meal_id: mealId }));
  }
}
