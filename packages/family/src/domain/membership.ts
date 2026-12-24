/** An owner is an adult too. A helper is someone from outside the family, such as a cleaner. */
export const ROLES = ["owner", "member", "helper"] as const;
export type Role = (typeof ROLES)[number];

/** What a helper takes care of. The database decides which products belong to each area. */
export const AREAS = ["kitchen", "cleaning"] as const;
export type Area = (typeof AREAS)[number];

/** A family group that the signed-in person belongs to, or helps in. */
export interface Membership {
  readonly familyGroupId: string;
  readonly familyGroupName: string;
  readonly role: Role;
  /** Empty unless the role is helper. */
  readonly areas: readonly Area[];
}

/** The home to open first: the person's own, before one where they only help. */
export const mainMembership = (memberships: readonly Membership[]): Membership | undefined =>
  memberships.find(({ role }) => role !== "helper") ?? memberships[0];

export interface FamilyPerson {
  readonly userId: string;
  readonly email: string;
  readonly role: Role;
  readonly areas: readonly Area[];
}

/** Prices, purchases and the budget are only for the adults of the family. */
export const canSeeMoney = ({ role }: Pick<Membership, "role">): boolean => role !== "helper";
/** The menu and its recipes are for whoever cooks. */
export const canSeeMenu = ({ role, areas }: Pick<Membership, "role" | "areas">): boolean =>
  role !== "helper" || areas.includes("kitchen");
export const canManagePeople = ({ role }: Pick<Membership, "role">): boolean => role === "owner";
