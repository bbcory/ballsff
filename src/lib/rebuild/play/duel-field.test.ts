import { describe, expect, it } from "vitest";
import { DuelField, FIELD, HABITS } from "./duel-field";

describe("receiver against corner, for the man who throws", () => {
  it("a won cut is a window: open inside it, a beat late after it, nothing to say once that has passed", () => {
    const f = new DuelField();
    expect(f.cut("wr", "cb", 1, 1.2, 0.9)).toBeCloseTo(FIELD.open[0]);
    expect(f.says("wr", 1.3)).toBe("open");
    expect(f.ring("wr", 1.3, 0, true)).toBe(2);
    expect(f.promise("wr", 1.3, 0.2, true)).toBe(FIELD.worth.open);
    const after = 1.2 + FIELD.open[0] + 0.1;
    expect(f.says("wr", after)).toBe("late");
    expect(f.ring("wr", after, 2, true)).toBe(1);
    expect(f.promise("wr", after, 0.94, true)).toBe(FIELD.worth.late);
    expect(f.says("wr", after + FIELD.late)).toBeNull();
  });
  it("a covered man is open at no other time, and a man nobody has is left as he was", () => {
    const f = new DuelField();
    expect(f.ring("wr", 1, 2, true)).toBe(1);
    expect(f.promise("wr", 1, 0.94, true)).toBe(FIELD.worth.late);
    expect(f.ring("te", 1, 2, false)).toBe(2);
    expect(f.promise("te", 1, 0.94, false)).toBe(0.94);
    f.cut("wr", "cb", -1, 1.2, 0.5);
    expect(f.says("wr", 1.4)).toBe("lost");
    expect(f.ring("wr", 1.4, 2, true)).toBe(0);
    expect(f.promise("wr", 1.4, 0.94, true)).toBe(0);
  });
  it("the window closes once, and not while the ball is on its way to him", () => {
    const f = new DuelField();
    f.cut("wr", "cb", 2, 1, 0.9);
    const end = 1 + FIELD.open[1] + 0.01;
    expect(f.closed(1.2)).toEqual([]);
    expect(f.closed(end, "wr")).toEqual([]);
    expect(f.closed(end).map((c) => c.foe)).toEqual(["cb"]);
    expect(f.closed(end + 1)).toEqual([]);
  });
  it("staring a man down brings the free defender: the same window is then a ball to fight for", () => {
    const f = new DuelField();
    f.cut("wr", "cb", 1, 1, 0.9);
    f.see("wr", 0.5);
    expect(f.stared("wr", 1.2)).toBe(true);
    expect(f.promise("wr", 1.2, 0.2, true)).toBe(FIELD.worth.late);
    // Looked somewhere else, then back just before it leaves.
    f.see("te", 1.25);
    f.see("wr", 1.3);
    expect(f.promise("wr", 1.4, 0.2, true)).toBe(FIELD.worth.open);
  });
  it("corners have habits: a presser is hard early and gone late, one sits on the short cut, one baits", () => {
    const f = new DuelField({ base: 1, habits: { p: HABITS.press, s: HABITS.sits, b: HABITS.baits, n: HABITS.slow } });
    expect(f.lean("x", 5, 1)).toBe(1);
    expect(f.lean("p", 5, 1)).toBeLessThan(f.lean("p", 5, 2));
    expect(f.lean("s", 4, 1.5)).toBeLessThan(f.lean("s", 15, 1.5));
    expect(f.lean("n", 9, 1.5)).toBeLessThan(1);
    expect(f.lean("n", 15, 1.5)).toBeGreaterThan(1);
    // A bait: the window he shows is short, and the ball after it is his.
    expect(f.cut("wr", "b", 1, 1, 0.1)).toBeCloseTo(FIELD.bait);
    expect(f.promise("wr", 1 + FIELD.bait + 0.05, 0.9, true)).toBe(FIELD.worth.bait);
    expect(f.cut("wr", "b", 1, 2, 0.9)).toBeCloseTo(FIELD.open[0]);
  });
});
