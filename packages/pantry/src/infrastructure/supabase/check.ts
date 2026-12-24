import { StorageError } from "../../application";

/** Supabase reports a failure in its answer; here it becomes a `StorageError`. */
export const check = <T extends { error: { message: string } | null }>(answer: T): T => {
  if (answer.error) throw new StorageError(answer.error.message);
  return answer;
};
