import type { Role } from '@avraverse/family';

/** A row of `family_members`, as Supabase gives it. */
export const membership = (familyGroupId: string, role: Role = 'owner') => ({
  family_group_id: familyGroupId,
  role,
  helper_areas: role === 'helper' ? ['kitchen'] : [],
  family_groups: { name: 'Home' },
});
