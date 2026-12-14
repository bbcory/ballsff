import { describe, expect, it } from "vitest";
import { packProfile, unpackProfile, PROFILE_CACHE_MAX_AGE } from "@/lib/profile-cache";

const roles = { isCommish: false, isSiteAdmin: true, isCreator: false, isBeta: true };
const profile = { user_id: "u1", username: "cory", display_name: "Cory" };

describe("saved profile for a fast launch", () => {
  const now = 1_800_000_000_000;
  const raw = packProfile("u1", profile, roles, now);
  it("comes back for the same account", () => {
    expect(unpackProfile(raw, "u1", now + 1000)).toEqual({ id: "u1", at: now, profile, roles });
  });
  it("is never used for a different account", () => {
    expect(unpackProfile(raw, "u2", now)).toBeNull();
    expect(unpackProfile(packProfile("u2", profile, roles, now), "u2", now)).toBeNull(); // profile belongs to u1
  });
  it("expires, and damaged copies are ignored", () => {
    expect(unpackProfile(raw, "u1", now + PROFILE_CACHE_MAX_AGE + 1)).toBeNull();
    expect(unpackProfile("{oops", "u1", now)).toBeNull();
    expect(unpackProfile(null, "u1", now)).toBeNull();
    expect(unpackProfile(JSON.stringify({ id: "u1", at: now, profile }), "u1", now)).toBeNull();
  });
  it("only an exact true grants a role flag", () => {
    const loose = JSON.stringify({ id: "u1", at: now, profile, roles: { isSiteAdmin: "yes", isBeta: 1 } });
    expect(unpackProfile(loose, "u1", now)!.roles).toEqual({ isCommish: false, isSiteAdmin: false, isCreator: false, isBeta: false });
  });
});
