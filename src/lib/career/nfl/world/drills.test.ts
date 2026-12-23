import { describe, expect, it } from "vitest";
import { COMBINE_EVENTS, DRILLS, combineReps, combineShift, drillReward, drillScore, drillsFor, repsFor, scoreRep } from "./drills";
import { testPlayer } from "./testkit";

describe("football drills", () => {
  it("ten drills, two or more for every position", () => {
    expect(DRILLS).toHaveLength(10);
    for (const pos of ["QB", "RB", "WR", "TE", "EDGE", "LB", "CB", "S"]) expect(drillsFor(pos).length, pos).toBeGreaterThanOrEqual(2);
  });

  it("better ratings make a rep easier: a wider window, more time, fewer taps", () => {
    const raw = testPlayer("WR", 50);
    const good = testPlayer("WR", 85);
    const hands = DRILLS.find((d) => d.id === "hands")!;
    const a = repsFor(hands, raw, 1, "x")[0];
    const b = repsFor(hands, good, 1, "x")[0];
    expect(a?.kind === "timing" && b?.kind === "timing" && b.half > a.half).toBe(true);
  });

  it("scores reps fairly", () => {
    expect(scoreRep({ kind: "timing", at: 0.5, half: 0.08, sweep: 1200 }, { at: 0.5 })).toBe(1);
    expect(scoreRep({ kind: "timing", at: 0.5, half: 0.08, sweep: 1200 }, { at: 0.95 })).toBe(0);
    expect(scoreRep({ kind: "react", cue: "Left", choices: ["Left", "Right"], limit: 1000 }, { pick: "Right", ms: 200 })).toBe(0);
    expect(scoreRep({ kind: "react", cue: "Go", choices: ["Go"], limit: 1000, hold: 900 }, { early: true })).toBe(0);
    expect(scoreRep({ kind: "react", cue: "Left", choices: ["Left", "Right"], limit: 1000 }, { pick: "Left", ms: 200 })).toBeGreaterThan(0.8);
    expect(scoreRep({ kind: "read", shows: "", choices: ["Run", "Pass"], right: "Run" }, { pick: "Run" })).toBe(1);
    expect(scoreRep({ kind: "rhythm", par: 30, ms: 5000 }, { taps: 45 })).toBe(1);
    expect(drillScore([1, 0.5, 0])).toBe(50);
  });

  it("is seeded and pays out by score", () => {
    const p = testPlayer("CB", 70);
    const d = DRILLS.find((x) => x.id === "mirror")!;
    expect(repsFor(d, p, 3, "c:drill:1:mirror")).toEqual(repsFor(d, p, 3, "c:drill:1:mirror"));
    expect(drillReward(95).points).toBeGreaterThan(drillReward(40).points);
    expect(drillReward(95).trust).toBeGreaterThan(0);
    expect(drillReward(10).trust).toBeLessThan(0);
  });

  it("the combine: every event has reps and a played event moves the number at most about half a deviation", () => {
    const p = testPlayer("S", 70);
    for (const e of COMBINE_EVENTS) expect(combineReps(e, p, 2).length).toBeGreaterThan(0);
    expect(combineShift(100)).toBeLessThanOrEqual(0.5);
    expect(combineShift(0)).toBeGreaterThanOrEqual(-0.6);
    expect(combineShift(60)).toBe(0);
  });
});
