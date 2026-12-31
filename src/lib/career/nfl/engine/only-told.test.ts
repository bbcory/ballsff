import { describe, expect, it } from "vitest";
import { type Kick, kicksSaid, onlyTold } from "./kicks";

const xp = (o: Partial<Kick>): Kick => ({ kind: "xp", ours: false, good: true, togo: 0, yl: 85, far: 33, back: null, touchback: false, forWhat: null, q: 2, left: 500, text: "", ...o });

describe("the other team's extra point", () => {
  it("is a line when it goes in, and seen when it doesn't or when the game hangs on it", () => {
    expect(onlyTold(xp({}))).toBe(true);
    expect(kicksSaid([xp({})])).toBe("Their kick is good.");
    for (const o of [{ good: false }, { ours: true }, { blocked: { by: "DT", line: "Blocked" }, good: false }, { q: 4, left: 90 }, { kind: "fg" as const }]) expect(onlyTold(xp(o))).toBe(false);
  });
});
