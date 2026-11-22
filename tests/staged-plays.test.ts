import { describe, expect, it } from "vitest";
import {
  AWAY_GAP_MS, SETTLE_EXTEND_MS, SETTLE_MAX_MS, SETTLE_MS, STAGE_MAX, STAGE_TAIL, UNCONFIRMED_MAX_MS,
  catchingUp, confirmCatchUp, extendCatchUp, newestSequence, planReveal, startCatchUp, visiblePlays, wasAway,
} from "@/lib/staged-plays";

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

describe("catch-up after opening or coming back", () => {
  const t0 = 1_000_000;
  it("stays quiet until fresh data lands, then for the settle window", () => {
    const opened = startCatchUp(t0);
    expect(catchingUp(opened, t0 + 3_000)).toBe(true);
    const fresh = confirmCatchUp(opened, t0 + 3_000);
    expect(catchingUp(fresh, t0 + 3_000 + SETTLE_MS - 1)).toBe(true);
    expect(catchingUp(fresh, t0 + 3_000 + SETTLE_MS)).toBe(false);
  });
  it("gives up waiting for fresh data when none arrives", () => {
    expect(catchingUp(startCatchUp(t0), t0 + UNCONFIRMED_MAX_MS)).toBe(false);
  });
  it("is extended by missed plays trickling in, up to a cap", () => {
    let c = confirmCatchUp(startCatchUp(t0), t0);
    c = extendCatchUp(c, t0 + SETTLE_MS - 100);
    expect(c.until).toBe(t0 + SETTLE_MS - 100 + SETTLE_EXTEND_MS);
    for (let i = 0; i < 40; i += 1) c = extendCatchUp(c, c.until - 1);
    expect(c.until).toBe(t0 + SETTLE_MAX_MS);
    expect(catchingUp(c, t0 + SETTLE_MAX_MS)).toBe(false);
  });
  it("does not extend before fresh data, and confirming twice keeps the first clock", () => {
    const opened = startCatchUp(t0);
    expect(extendCatchUp(opened, t0 + 500)).toEqual(opened);
    const fresh = confirmCatchUp(opened, t0 + 1_000);
    expect(confirmCatchUp(fresh, t0 + 3_000)).toEqual(fresh);
  });
  it("no catch-up means the live pace applies", () => {
    expect(catchingUp(null, t0)).toBe(false);
  });
  it("reads a long gap between feed checks as having been away", () => {
    expect(wasAway(t0, t0 + 15_000)).toBe(false);
    expect(wasAway(t0, t0 + AWAY_GAP_MS + 1)).toBe(true);
    expect(wasAway(0, t0)).toBe(false);
  });
});
