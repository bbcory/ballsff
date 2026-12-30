import { describe, expect, it } from "vitest";
import { QB_IDS, QB_LINES, QB_RULES, TAKE } from "./qb";

describe("the quarterback's takeovers", () => {
  it("each has an id, a line and a rule", () => {
    for (const take of Object.values(QB_IDS)) {
      expect(QB_LINES[take].length).toBeGreaterThan(10);
      expect(QB_RULES[take]).toBeTruthy();
    }
  });
  it("Keep It Yourself: the first man rarely gets him, the second as ever, and a lunge as ever", () => {
    const qb = {};
    const ctx = () =>
      ({ sim: { qb, t: 1, takeMemo: {}, takeSaid: () => undefined }, me: qb }) as never;
    const tackle = QB_RULES.keep.tackle!;
    const down = ctx();
    const hit = (how: "square" | "low", c: never) =>
      tackle(0.8, { move: null, fits: 0, how, timed: false }, c);
    expect(hit("square", down)).toBeCloseTo(0.8 * TAKE.keep.left);
    expect(hit("square", down)).toBe(0.8);
    expect(hit("low", ctx())).toBe(0.8);
  });
});
