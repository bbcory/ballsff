import { describe, expect, it } from "vitest";
import { WORDS } from "./words";

describe("Rebuild's hard words", () => {
  it("stays short: a word, what it is, what to do, all in plain lines", () => {
    for (const [k, w] of Object.entries(WORDS)) {
      expect(k).toMatch(/^(nba|nfl|mlb|nhl)\./);
      expect(w.t.length, k).toBeLessThanOrEqual(34);
      expect(w.what.length, k).toBeLessThanOrEqual(120);
      expect(w.can.length, k).toBeLessThanOrEqual(120);
    }
  });
});
