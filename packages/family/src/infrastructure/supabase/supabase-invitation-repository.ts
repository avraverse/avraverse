import type { SupabaseClient } from "@supabase/supabase-js";
import type { InvitationRepository } from "../../application";
import type { Invitation, InvitationDetails } from "../../domain";
import { check } from "./check";

interface InvitationRow {
  id: string;
  email: string;
  role: InvitationDetails["role"];
  helper_areas: InvitationDetails["areas"];
  expires_at: string;
}

export class SupabaseInvitationRepository implements InvitationRepository {
  constructor(private readonly supabase: SupabaseClient) {}

  async invite(familyGroupId: string, details: InvitationDetails): Promise<string> {
    const { data } = check(
      await this.supabase.rpc("invite_to_family_group", {
        p_family_group_id: familyGroupId,
        p_email: details.email,
        p_role: details.role,
        p_helper_areas: details.areas,
      }),
    );
    return data as string;
  }

  async pending(familyGroupId: string, now: Date): Promise<Invitation[]> {
    const { data } = check(
      await this.supabase
        .from("invitations")
        .select("id, email, role, helper_areas, expires_at")
        .eq("family_group_id", familyGroupId)
        .gt("expires_at", now.toISOString())
        .order("created_at"),
    );
    return ((data ?? []) as InvitationRow[]).map((row) => ({
      id: row.id,
      details: { email: row.email, role: row.role, areas: row.helper_areas } as InvitationDetails,
      expiresAt: row.expires_at,
    }));
  }

  async cancel(invitationId: string): Promise<void> {
    check(await this.supabase.from("invitations").delete().eq("id", invitationId));
  }

  async accept(invitationId: string): Promise<string> {
    const { data } = check(
      await this.supabase.rpc("accept_invitation", { p_invitation_id: invitationId }),
    );
    return data as string;
  }
}
