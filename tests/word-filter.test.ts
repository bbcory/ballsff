import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { hasBlockedName, hasBlockedTerm, NAME_WORD_LIST, SQUASHED_PATTERN, WORD_LIST } from "../src/lib/word-filter";

describe("word filter", () => {
  it("blocks slurs in chat, including spaced and leetspeak spellings", () => {
    expect(hasBlockedTerm("you f@ggot")).toBe(true);
    expect(hasBlockedTerm("n i g g e r")).toBe(true);
    expect(hasBlockedTerm("what a retard")).toBe(true);
  });

  it("allows normal trash talk and look-alike words", () => {
    for (const ok of ["this trade is shit", "fuck off lol", "raccoon", "Fagin", "spicy take", "begin gaming", "Hancock", "scrape by", "cocktail", ""]) {
      expect(hasBlockedTerm(ok)).toBe(false);
    }
    expect(hasBlockedName("Hancock")).toBe(false);
    expect(hasBlockedName("Cocktail Hour")).toBe(false);
  });

  it("is stricter for public names", () => {
    expect(hasBlockedTerm("slut")).toBe(false);
    expect(hasBlockedName("Slut Machine")).toBe(true);
    expect(hasBlockedName("Big Balls")).toBe(false);
    expect(hasBlockedName("Touchin Jeantyals")).toBe(false);
  });

  it("matches the database copy in migration 0211", () => {
    const sql = readFileSync(new URL("../drizzle/migrations/0211_app_audit_fixes.sql", import.meta.url), "utf8");
    expect(sql).toContain(SQUASHED_PATTERN);
    expect(sql).toContain(`(${WORD_LIST.join("|")})`);
    expect(sql).toContain(`(${NAME_WORD_LIST.join("|")})`);
  });
});
