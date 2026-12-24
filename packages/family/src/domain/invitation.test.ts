import { describe, expect, it } from "vitest";
import { FamilyError, canManagePeople, canSeeMoney, inviteAdult, inviteHelper } from ".";

describe("an invitation", () => {
  it("tidies up the email and repeated areas", () => {
    expect(inviteAdult(" Ana@Example.com ")).toEqual({
      email: "ana@example.com",
      role: "member",
      areas: [],
    });
    expect(inviteHelper("h@example.com", ["kitchen", "kitchen"]).areas).toEqual(["kitchen"]);
  });

  it.each(["", "ana", "ana@", "a b@example.com"])("rejects the email %j", (email) => {
    expect(() => inviteAdult(email)).toThrow(new FamilyError("email-invalid"));
  });

  it("needs at least one area for a helper", () => {
    expect(() => inviteHelper("h@example.com", [])).toThrow(new FamilyError("areas-missing"));
  });
});

describe("roles", () => {
  it("keep money for adults, and people for the owner", () => {
    const roles = ["owner", "member", "helper"] as const;
    expect(roles.map((role) => canSeeMoney({ role }))).toEqual([true, true, false]);
    expect(roles.map((role) => canManagePeople({ role }))).toEqual([true, false, false]);
  });
});
