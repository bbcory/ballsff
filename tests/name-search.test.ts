import { describe, expect, it } from "vitest";
import { nameMatches, namePattern, nameRank, nameTokens } from "@/lib/name-search";

describe("finding players typed without punctuation", () => {
  it("finds names with apostrophes, periods and hyphens", () => {
    expect(nameMatches("Ja'Marr Chase", "jamarr chase")).toBe(true);
    expect(nameMatches("Ja'Marr Chase", "jamarr")).toBe(true);
    expect(nameMatches("Ja'Marr Chase", "ja'marr chase")).toBe(true);
    expect(nameMatches("A.J. Brown", "aj brown")).toBe(true);
    expect(nameMatches("Amon-Ra St. Brown", "amon ra st brown")).toBe(true);
    expect(nameMatches("Amon-Ra St. Brown", "amonra")).toBe(true);
    expect(nameMatches("D'Andre Swift", "dandre swift")).toBe(true);
    expect(nameMatches("De'Von Achane", "devon achane")).toBe(true);
    expect(nameMatches("Kenneth Walker III", "kenneth walker")).toBe(true);
    expect(nameMatches("José Ramírez", "jose ramirez")).toBe(true);
  });
  it("still says no to a different name", () => {
    expect(nameMatches("Jamal Chase", "jamarr chase")).toBe(false);
    expect(nameMatches("Chase Brown", "jamarr")).toBe(false);
    expect(nameMatches("Ja'Marr Chase", "chase jamarr")).toBe(false);
  });
  it("builds a safe pattern from whatever is typed", () => {
    expect(namePattern("  ")).toBeNull();
    expect(namePattern("a")).toBeNull();
    expect(namePattern("(.*)+$")).toBeNull();
    expect(namePattern("jo")).toBe("j[^a-z0-9]*o");
    expect(nameTokens("Ja'Marr  CHASE!!")).toEqual(["jamarr", "chase"]);
    // Nothing typed can reach the database as pattern syntax.
    expect(namePattern("a.b*c|d")).toBe("a[^a-z0-9]*b[^a-z0-9]*c[^a-z0-9]*d");
  });
  it("ranks a name that starts with the typed text first", () => {
    expect(nameRank("Ja'Marr Chase", "jamarr")).toBe(0);
    expect(nameRank("Chase Brown", "brown")).toBe(1);
    expect(nameRank("Marquise Brown", "quise")).toBe(2);
  });
});
