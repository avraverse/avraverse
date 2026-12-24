import { StorageError } from "../../application";
import { PantryError, type PantryErrorCode } from "../../domain";

/** The pantry errors that the database functions raise, with the code as the message. */
const DATABASE_CODES: readonly string[] = [
  "item-not-found",
  "out-of-stock",
  "purchase-not-found",
] satisfies PantryErrorCode[];

/** Supabase reports a failure in its answer; here it becomes a `PantryError` or a `StorageError`. */
export const check = <T extends { error: { message: string } | null }>(answer: T): T => {
  if (!answer.error) return answer;
  const { message } = answer.error;
  if (DATABASE_CODES.includes(message)) throw new PantryError(message as PantryErrorCode);
  throw new StorageError(message);
};
