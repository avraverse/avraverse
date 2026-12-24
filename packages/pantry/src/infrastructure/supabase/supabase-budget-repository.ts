import type { SupabaseClient } from "@supabase/supabase-js";
import type { BudgetRepository } from "../../application";
import type { Budget, BudgetPlan, CalendarDate } from "../../domain";
import { check } from "./check";
import { type BudgetRow, budgetFromRow } from "./rows";

export class SupabaseBudgetRepository implements BudgetRepository {
  constructor(private readonly supabase: SupabaseClient) {}

  async find(familyGroupId: string, budgetId: string): Promise<Budget | undefined> {
    // `single` also answers with an error when there is no such row.
    const { data, error } = await this.supabase
      .from("budgets")
      .select("*")
      .eq("id", budgetId)
      .eq("family_group_id", familyGroupId)
      .single();
    return error || !data ? undefined : budgetFromRow(data as BudgetRow);
  }

  async activeOn(familyGroupId: string, day: CalendarDate): Promise<Budget | undefined> {
    const { data } = check(
      await this.supabase
        .from("budgets")
        .select("*")
        .eq("family_group_id", familyGroupId)
        .eq("is_active", true)
        .lte("starts_on", day)
        .gte("ends_on", day)
        .order("starts_on", { ascending: false })
        .limit(1)
        .maybeSingle(),
    );
    return data ? budgetFromRow(data as BudgetRow) : undefined;
  }

  async start(familyGroupId: string, plan: BudgetPlan): Promise<string> {
    check(
      await this.supabase
        .from("budgets")
        .update({ is_active: false })
        .eq("family_group_id", familyGroupId)
        .eq("is_active", true),
    );
    const { data } = check(
      await this.supabase
        .from("budgets")
        .insert({
          family_group_id: familyGroupId,
          amount: plan.amount,
          period: plan.period,
          starts_on: plan.startDate,
          ends_on: plan.endDate,
          is_active: true,
          currency: plan.currency,
        })
        .select("id")
        .single(),
    );
    return (data as { id: string }).id;
  }
}
