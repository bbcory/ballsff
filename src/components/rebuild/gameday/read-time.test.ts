import { describe, expect, it } from "vitest";
import { readFor, standsFor } from "./read-time";

describe("how long a result stands", () => {
  it("as long as the words that are there, and no longer for one that isn't told again", () => {
    expect(standsFor("", false)).toBe(0);
    expect(standsFor("You beat him to the corner for nine", true)).toBeCloseTo(readFor("You beat him to the corner for nine Your grade up"));
    expect(standsFor("", true)).toBeCloseTo(readFor("Your grade up"));
    expect(standsFor("Nine yards", false)).toBeLessThan(standsFor("Nine yards", true));
  });
});
