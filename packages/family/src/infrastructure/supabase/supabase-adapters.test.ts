import type { SupabaseClient } from "@supabase/supabase-js";
import { describe, expect, it } from "vitest";
import { StorageError } from "../../application";
import { FamilyError, inviteHelper } from "../../domain";
import { SupabaseFamilyRepository } from "./supabase-family-repository";
import { SupabaseInvitationRepository } from "./supabase-invitation-repository";

/** A Supabase client that gives this answer to everything and writes down every call. */
const supabaseWith = (answer: { data?: unknown; error?: { message: string } }) => {
  const calls: [method: string, ...args: unknown[]][] = [];
  const settled = { data: null, error: null, ...answer };
  const query: unknown = new Proxy(
    {},
    {
      get: (_, method: string) =>
        method === "then"
          ? (resolve: (value: unknown) => void) => resolve(settled)
          : (...args: unknown[]) => {
              calls.push([method, ...args]);
              return query;
            },
    },
  );
  return { client: query as SupabaseClient, calls };
};

describe("SupabaseFamilyRepository", () => {
  it("reads the signed-in person's family groups, with their role in each", async () => {
    const { client, calls } = supabaseWith({
      data: [
        {
          family_group_id: "moons",
          role: "helper",
          helper_areas: ["cleaning"],
          family_groups: { name: "The Moons" },
        },
      ],
    });
    expect(await new SupabaseFamilyRepository(client).memberships("me")).toEqual([
      {
        familyGroupId: "moons",
        familyGroupName: "The Moons",
        role: "helper",
        areas: ["cleaning"],
      },
    ]);
    // An adult also sees the other people's rows, so the person must be in the question.
    expect(calls).toContainEqual(["eq", "user_id", "me"]);
  });

  it("removes one person from one family group", async () => {
    const { client, calls } = supabaseWith({});
    await new SupabaseFamilyRepository(client).removePerson("moons", "helper");
    expect(calls).toEqual([
      ["from", "family_members"],
      ["delete"],
      ["eq", "family_group_id", "moons"],
      ["eq", "user_id", "helper"],
    ]);
  });
});

describe("SupabaseInvitationRepository", () => {
  it("invites and returns the id for the link", async () => {
    const { client, calls } = supabaseWith({ data: "invitation" });
    const details = inviteHelper("h@example.com", ["kitchen"]);
    expect(await new SupabaseInvitationRepository(client).invite("moons", details)).toBe(
      "invitation",
    );
    expect(calls).toEqual([
      [
        "rpc",
        "invite_to_family_group",
        {
          p_family_group_id: "moons",
          p_email: "h@example.com",
          p_role: "helper",
          p_helper_areas: ["kitchen"],
        },
      ],
    ]);
  });

  it("tells a broken rule from a storage failure", async () => {
    const accept = (message: string) =>
      new SupabaseInvitationRepository(supabaseWith({ error: { message } }).client).accept("x");
    await expect(accept("invitation-other-email")).rejects.toThrow(
      new FamilyError("invitation-other-email"),
    );
    await expect(accept("connection lost")).rejects.toThrow(new StorageError("connection lost"));
  });
});
