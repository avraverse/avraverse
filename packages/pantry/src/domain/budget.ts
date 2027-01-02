import { type CalendarDate, calendarDate, isCalendarDate } from "./calendar-date";
import { PantryError } from "./pantry-error";
import type { Purchase } from "./purchase";

export const BUDGET_PERIODS = ["monthly", "biweekly"] as const;
export type BudgetPeriod = (typeof BUDGET_PERIODS)[number];

export const CURRENCIES = ["EUR", "USD", "GBP", "ARS", "MXN", "BRL", "CHF", "JPY", "KRW"] as const;
export type Currency = (typeof CURRENCIES)[number];
export const DEFAULT_CURRENCY: Currency = "EUR";

/** How much the family wants to spend on shopping between two days, both included. */
export interface BudgetPlan {
  readonly amount: number;
  readonly period: BudgetPeriod;
  readonly startDate: CalendarDate;
  readonly endDate: CalendarDate;
  readonly currency: Currency;
}

export interface Budget extends BudgetPlan {
  readonly id: string;
}

/** In UTC, so that a change of clocks inside the period never moves the last day. */
const endOfPeriod = (startDate: CalendarDate, period: BudgetPeriod): CalendarDate => {
  const end = new Date(startDate);
  if (Number.isNaN(end.getTime())) throw new PantryError("start-date-invalid");
  if (period === "monthly") end.setUTCMonth(end.getUTCMonth() + 1);
  else end.setUTCDate(end.getUTCDate() + 14);
  return calendarDate(end);
};

export const planBudget = (input: {
  amount: number;
  period: string;
  startDate: string;
  currency: string;
}): BudgetPlan => {
  const { amount, startDate } = input;
  const period = BUDGET_PERIODS.find((known) => known === input.period);
  const currency = CURRENCIES.find((known) => known === input.currency);
  if (!(amount > 0)) throw new PantryError("amount-not-positive");
  if (!period) throw new PantryError("period-unknown");
  if (!isCalendarDate(startDate)) throw new PantryError("start-date-invalid");
  if (!currency) throw new PantryError("currency-unknown");
  return { amount, period, startDate, endDate: endOfPeriod(startDate, period), currency };
};

export interface BudgetSummary {
  readonly budget: Budget;
  readonly spent: number;
  /** Below zero once the family has spent more than planned. */
  readonly remaining: number;
  /** How much of the budget is spent, never above 100. */
  readonly percentage: number;
  readonly spentByHand: number;
  readonly spentOnTickets: number;
  readonly purchases: readonly Purchase[];
}

const totalOf = (purchases: readonly Purchase[]): number =>
  purchases.reduce((sum, { total }) => sum + total, 0);

export const summarizeBudget = (
  budget: Budget,
  purchases: readonly Purchase[],
): BudgetSummary => {
  const spent = totalOf(purchases);
  return {
    budget,
    spent,
    remaining: budget.amount - spent,
    percentage: Math.min(100, Math.round((spent / budget.amount) * 100)),
    spentByHand: totalOf(purchases.filter(({ source }) => source === "manual")),
    spentOnTickets: totalOf(purchases.filter(({ source }) => source === "ticket")),
    purchases,
  };
};
