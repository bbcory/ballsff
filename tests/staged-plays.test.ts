import { describe, expect, it } from "vitest";
import { STAGE_MAX, STAGE_TAIL, newestSequence, planReveal, visiblePlays } from "@/lib/staged-plays";

const liveVisible = { live: true, visible: true, primed: true };

describe("staged play reveal", () => {
  it("shows one new play immediately", () => {
    expect(planReveal([10, 9, 8], 9, liveVisible)).toEqual({ immediate: [10], staged: [] });
  });
  it("stages a small bunch one at a time, oldest first", () => {
    expect(planReveal([13, 12, 11, 10, 9], 9, liveVisible)).toEqual({ immediate: [], staged: [10, 11, 12, 13] });
  });
  it("skips ahead on a big batch and stages only the newest few", () => {
    const incoming = Array.from({ length: STAGE_MAX + 4 }, (_, i) => 100 + i); // 10 new plays
    const plan = planReveal(incoming, 99, liveVisible);
    expect(plan.staged).toHaveLength(STAGE_TAIL);
    expect(plan.immediate).toHaveLength(incoming.length - STAGE_TAIL);
    expect(plan.staged[STAGE_TAIL - 1]).toBe(109);
  });
  it("never merges: every new sequence appears in exactly one list", () => {
    const incoming = [20, 19, 18, 17, 16, 15, 14, 13, 12];
    const plan = planReveal(incoming, 11, liveVisible);
    expect([...plan.immediate, ...plan.staged].sort((a, b) => a - b)).toEqual([12, 13, 14, 15, 16, 17, 18, 19, 20]);
  });
  it("shows everything at once when the game is not live, the tab is hidden, or nothing was primed", () => {
    expect(planReveal([5, 4, 3], 2, { ...liveVisible, live: false })).toEqual({ immediate: [3, 4, 5], staged: [] });
    expect(planReveal([5, 4, 3], 2, { ...liveVisible, visible: false })).toEqual({ immediate: [3, 4, 5], staged: [] });
    expect(planReveal([5, 4, 3], 2, { ...liveVisible, primed: false })).toEqual({ immediate: [3, 4, 5], staged: [] });
  });
  it("ignores plays already revealed and duplicate sequences", () => {
    expect(planReveal([7, 7, 6, 5], 7, liveVisible)).toEqual({ immediate: [], staged: [] });
    expect(planReveal([8, 8, 7], 6, liveVisible)).toEqual({ immediate: [], staged: [7, 8] });
  });
  it("filters the list to the revealed mark and keeps order", () => {
    const plays = [{ sequence: 12 }, { sequence: 11 }, { sequence: 10 }];
    expect(visiblePlays(plays, 11).map((p) => p.sequence)).toEqual([11, 10]);
    expect(visiblePlays(plays, Infinity)).toHaveLength(3);
    expect(newestSequence(plays)).toBe(12);
    expect(newestSequence([])).toBe(-Infinity);
  });
});
