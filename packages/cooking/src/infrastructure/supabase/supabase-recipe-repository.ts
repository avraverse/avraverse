import type { SupabaseClient } from "@supabase/supabase-js";
import type { RecipeRepository } from "../../application";
import type { Recipe, RecipeDetails } from "../../domain";
import { check } from "./check";
import { RECIPE_COLUMNS, type RecipeRow, recipeFromRow } from "./recipe-row";

export class SupabaseRecipeRepository implements RecipeRepository {
  constructor(private readonly supabase: SupabaseClient) {}

  async list(familyGroupId: string): Promise<Recipe[]> {
    const { data } = check(
      await this.supabase
        .from("recipes")
        .select(RECIPE_COLUMNS)
        .eq("family_group_id", familyGroupId)
        .order("name"),
    );
    return ((data ?? []) as RecipeRow[]).map(recipeFromRow);
  }

  async find(familyGroupId: string, recipeId: string): Promise<Recipe | undefined> {
    // An id that is not a UUID is an error for Postgres, and here it is a recipe that is not there.
    const { data } = await this.supabase
      .from("recipes")
      .select(RECIPE_COLUMNS)
      .eq("id", recipeId)
      .eq("family_group_id", familyGroupId)
      .maybeSingle();
    return data ? recipeFromRow(data as RecipeRow) : undefined;
  }

  async save(familyGroupId: string, details: RecipeDetails, recipeId?: string): Promise<string> {
    const { data } = check(
      await this.supabase.rpc("save_recipe", {
        p_family_group_id: familyGroupId,
        p_recipe_id: recipeId ?? null,
        p_name: details.name,
        p_servings: details.servings,
        p_ingredients: details.ingredients.map(({ pantryItemId, name, quantity }) => ({
          item_id: pantryItemId,
          name,
          amount: quantity?.amount ?? null,
          measure: quantity?.measure ?? null,
        })),
      }),
    );
    return data as string;
  }

  async remove(recipeId: string): Promise<void> {
    check(await this.supabase.from("recipes").delete().eq("id", recipeId));
  }
}
