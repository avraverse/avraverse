import { StorageError } from "../../application";
import { FamilyError, type FamilyErrorCode } from "../../domain";

/** The rules that the database functions check. Their error text is the code. */
const DATABASE_CODES: readonly FamilyErrorCode[] = [
  "not-the-owner",
  "already-in-the-family",
  "invitation-not-found",
  "invitation-other-email",
];

/** Supabase reports a failure in its answer; here it becomes a `FamilyError` or a `StorageError`. */
export const check = <T extends { error: { message: string } | null }>(answer: T): T => {
  if (!answer.error) return answer;
  const { message } = answer.error;
  const code = DATABASE_CODES.find((known) => known === message);
  throw code ? new FamilyError(code) : new StorageError(message);
};
