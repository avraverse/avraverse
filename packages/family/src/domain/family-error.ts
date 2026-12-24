export type FamilyErrorCode =
  | "email-invalid"
  | "areas-missing"
  | "not-the-owner"
  | "already-in-the-family"
  | "invitation-not-found"
  | "invitation-other-email";

/** A broken family rule. Apps turn the code into a text in the family's language. */
export class FamilyError extends Error {
  constructor(readonly code: FamilyErrorCode) {
    super(code);
    this.name = "FamilyError";
  }
}
