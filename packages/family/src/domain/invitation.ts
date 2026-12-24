import { FamilyError } from "./family-error";
import type { Area } from "./membership";

/** Who the owner invites: another adult of the family, or a helper with at least one area. */
export type InvitationDetails =
  | { readonly email: string; readonly role: "member"; readonly areas: readonly [] }
  | { readonly email: string; readonly role: "helper"; readonly areas: readonly Area[] };

export interface Invitation {
  readonly id: string;
  readonly details: InvitationDetails;
  /** ISO date and time. */
  readonly expiresAt: string;
}

const tidyEmail = (input: string): string => {
  const email = input.trim().toLowerCase();
  // Only a typing check: the invited person proves the address when they sign in.
  if (!/^[^\s@]+@[^\s@]+$/.test(email)) throw new FamilyError("email-invalid");
  return email;
};

export const inviteAdult = (email: string): InvitationDetails => ({
  email: tidyEmail(email),
  role: "member",
  areas: [],
});

/** A helper has at least one area. */
export const helperAreas = (areas: readonly Area[]): Area[] => {
  if (areas.length === 0) throw new FamilyError("areas-missing");
  return [...new Set(areas)];
};

export const inviteHelper = (email: string, areas: readonly Area[]): InvitationDetails => ({
  email: tidyEmail(email),
  role: "helper",
  areas: helperAreas(areas),
});
