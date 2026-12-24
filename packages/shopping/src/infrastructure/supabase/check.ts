import { StorageError } from "../../application";
import { ShoppingError, type ShoppingErrorCode } from "../../domain";

/** The rules that the database functions check. Their error text is the code. */
const DATABASE_CODES: readonly ShoppingErrorCode[] = ["not-an-adult", "nothing-ticked"];

/** Supabase reports a failure in its answer; here it becomes a `ShoppingError` or a `StorageError`. */
export const check = <T extends { error: { message: string } | null }>(answer: T): T => {
  if (!answer.error) return answer;
  const { message } = answer.error;
  const code = DATABASE_CODES.find((known) => known === message);
  throw code ? new ShoppingError(code) : new StorageError(message);
};
