import { describe, expect, it } from "vitest";
import { HONORS, honorChangeSchema, honorDefinition } from "./profile-honors";
import { checkHonorAdmin } from "./profile-honors.server";

describe("admin-only profile honors", () => {
  it("includes manually awarded Day One recognition in its own catalog", () => {
    expect(honorDefinition("day-one")?.key).toBe("day-one");
    expect(HONORS.map(h => h.key)).toHaveLength(5);
    expect(honorChangeSchema.safeParse({ userId: "a1f62532-f6e3-4029-92b5-86b5bed771bd", key: "badge_snap44", award: true }).success).toBe(false);
  });
  it("rejects a non-admin", async () => {
    await expect(checkHonorAdmin(async () => ({ data: false, error: null }))).rejects.toThrow("Site admin only.");
  });
  it("fails closed when the role check errors even with a truthy response", async () => {
    await expect(checkHonorAdmin(async () => ({ data: true, error: { message: "unavailable" } }))).rejects.toThrow("Site admin only.");
  });
  it("accepts a server-validated site admin", async () => {
    await expect(checkHonorAdmin(async () => ({ data: true, error: null }))).resolves.toBeUndefined();
  });
});
