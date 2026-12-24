import type { SupabaseClient } from "@supabase/supabase-js";
import type { FamilyRepository } from "../../application";
import type { Area, FamilyPerson, Membership, Role } from "../../domain";
import { check } from "./check";

interface MembershipRow {
  family_group_id: string;
  role: Role;
  helper_areas: Area[];
  family_groups: { name: string };
}

interface PersonRow {
  user_id: string;
  email: string;
  role: Role;
  helper_areas: Area[];
}

export class SupabaseFamilyRepository implements FamilyRepository {
  constructor(private readonly supabase: SupabaseClient) {}

  async memberships(userId: string): Promise<Membership[]> {
    const { data } = check(
      await this.supabase
        .from("family_members")
        .select("family_group_id, role, helper_areas, family_groups(name)")
        .eq("user_id", userId)
        .order("created_at"),
    );
    return ((data ?? []) as unknown as MembershipRow[]).map((row) => ({
      familyGroupId: row.family_group_id,
      familyGroupName: row.family_groups.name,
      role: row.role,
      areas: row.helper_areas,
    }));
  }

  async people(familyGroupId: string): Promise<FamilyPerson[]> {
    const { data } = check(
      await this.supabase.rpc("family_people", { p_family_group_id: familyGroupId }),
    );
    return ((data ?? []) as PersonRow[]).map((row) => ({
      userId: row.user_id,
      email: row.email,
      role: row.role,
      areas: row.helper_areas,
    }));
  }

  async changeAreas(familyGroupId: string, userId: string, areas: readonly Area[]): Promise<void> {
    check(
      await this.supabase
        .from("family_members")
        .update({ helper_areas: areas })
        .eq("family_group_id", familyGroupId)
        .eq("user_id", userId),
    );
  }

  async removePerson(familyGroupId: string, userId: string): Promise<void> {
    check(
      await this.supabase
        .from("family_members")
        .delete()
        .eq("family_group_id", familyGroupId)
        .eq("user_id", userId),
    );
  }
}
