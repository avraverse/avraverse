import type { Area, FamilyPerson, Invitation, InvitationDetails, Membership } from "../domain";

// Every port acts as the signed-in person. It rejects with a `FamilyError` when a rule is broken
// and with a `StorageError` when the storage fails.

export interface FamilyRepository {
  /** Every family group the person is in, the oldest first. Someone can help in one and have another. */
  memberships(userId: string): Promise<Membership[]>;
  /** Everyone in the family group. Empty for a helper. */
  people(familyGroupId: string): Promise<FamilyPerson[]>;
  changeAreas(familyGroupId: string, userId: string, areas: readonly Area[]): Promise<void>;
  /** The owner removes someone, or a person leaves. The owner always stays. */
  removePerson(familyGroupId: string, userId: string): Promise<void>;
}

export interface InvitationRepository {
  /** Returns the invitation's id, which goes in the link. Replaces an older one for the same email. */
  invite(familyGroupId: string, details: InvitationDetails): Promise<string>;
  /** Those still open. Empty for everyone but the owner. */
  pending(familyGroupId: string, now: Date): Promise<Invitation[]>;
  cancel(invitationId: string): Promise<void>;
  /** Returns the family group the person is now in. */
  accept(invitationId: string): Promise<string>;
}
