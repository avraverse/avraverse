import { describe, expect, it } from "vitest";
import { canSeeMenu, type Membership, mainMembership, type Role } from "./membership";

const home = (familyGroupId: string, role: Role): Membership => ({
  familyGroupId,
  familyGroupName: familyGroupId,
  role,
  areas: role === "helper" ? ["kitchen"] : [],
});

describe("mainMembership", () => {
  it("opens the person's own home before one where they help", () => {
    const homes = [home("work", "helper"), home("mine", "owner")];
    expect(mainMembership(homes)?.familyGroupId).toBe("mine");
  });

  it("opens the home where they help when it is the only one", () => {
    expect(mainMembership([home("work", "helper")])?.familyGroupId).toBe("work");
  });

  it("opens nothing without a home", () => {
    expect(mainMembership([])).toBeUndefined();
  });
});

describe("canSeeMenu", () => {
  it("is for the adults and for who helps in the kitchen", () => {
    expect(canSeeMenu({ role: "member", areas: [] })).toBe(true);
    expect(canSeeMenu({ role: "helper", areas: ["cleaning", "kitchen"] })).toBe(true);
    expect(canSeeMenu({ role: "helper", areas: ["cleaning"] })).toBe(false);
  });
});
