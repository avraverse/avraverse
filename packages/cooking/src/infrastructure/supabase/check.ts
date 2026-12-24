import { StorageError } from "../../application";
import { CookingError, type CookingErrorCode } from "../../domain";

/** The rules that the database functions check. Their error text is the code. */
const DATABASE_CODES: readonly CookingErrorCode[] = [
  "recipe-not-found",
  "meal-not-found",
  "meal-already-confirmed",
  "meal-not-confirmed",
  "product-not-found",
];

/** Supabase reports a failure in its answer; here it becomes a `CookingError` or a `StorageError`. */
export const check = <T extends { error: { message: string } | null }>(answer: T): T => {
  if (!answer.error) return answer;
  const { message } = answer.error;
  const code = DATABASE_CODES.find((known) => known === message);
  throw code ? new CookingError(code) : new StorageError(message);
};
