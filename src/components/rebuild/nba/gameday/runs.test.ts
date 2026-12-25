import { describe, expect, it } from "vitest";
import runs from "@/components/rebuild/athlete/packs/nba-runs";
import { GAITS } from "@/components/rebuild/athlete/arcade-walk";
import { type Run, RUN_CHEERS, runCheerOf, whyOf } from "./runs";

const run = (o: Partial<Run>): Run => ({ id: "p1", turn: 0, speed: 18, home: true, guard: true, has: false, ball: 2.2, wide: 20, held: true, ...o });
const fresh = { why: "" as const, t: 0 };

describe("what he runs for", () => {
  it("gets back with his eye on the ball, over the shoulder it is on", () => {
    expect(whyOf(run({ ball: 2.2 }), fresh)).toBe("back");
    expect(whyOf(run({ ball: -2.2 }), fresh)).toBe("back-");
    // The team that scored, before the floor has turned round.
    expect(whyOf(run({ guard: false, home: false }), fresh)).toBe("back");
  });
  it("only at a run, and never with the ball or facing it", () => {
    for (const o of [{ speed: 9 }, { has: true }, { ball: 0.3 }]) expect(whyOf(run(o), fresh)).toBe("");
  });
  it("goes on with it down to a slower speed, and doesn't flick from shoulder to shoulder", () => {
    const was = { why: "back" as const, t: 2 };
    expect(whyOf(run({ speed: 12 }), was)).toBe("back");
    expect(whyOf(run({ speed: 9 }), was)).toBe("");
    expect(whyOf(run({ ball: -3.0 }), was)).toBe("back");
    expect(whyOf(run({ ball: -1.8 }), was)).toBe("back-");
    expect(whyOf(run({ ball: -1.8 }), { ...was, t: 0.2 })).toBe("back");
  });
  it("asks for it up the sideline more often than not, and not from the middle", () => {
    const wide = Array.from({ length: 200 }, (_, turn) => whyOf(run({ guard: false, wide: 5, turn }), fresh));
    const asks = wide.filter((x) => x === "lane").length;
    expect(asks).toBeGreaterThan(110);
    expect(asks).toBeLessThan(170);
    expect(new Set(wide)).toEqual(new Set(["lane", "back"]));
    expect(whyOf(run({ guard: false, wide: 20 }), fresh)).toBe("");
    expect(whyOf(run({ guard: false, wide: 5, held: false }), fresh)).toBe("");
  });
  it("has every one of them in the pack, as long as the core's", () => {
    const has = Object.keys(runs.like);
    for (const g of ["back", "lane"]) for (const k of GAITS[g]!) expect(has).toContain(`r_${g}_${k}`);
    for (const c of RUN_CHEERS) expect(has).toContain(c);
    expect(new Set(Array.from({ length: 80 }, (_, n) => runCheerOf("p1", n))).size).toBe(RUN_CHEERS.length);
  });
});
