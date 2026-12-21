import { describe, expect, it } from "vitest";
import { lockStartedRound, type BracketPair } from "@/lib/playoff-mode";

const p = (home: string, away: string, homeSeed = 0, awaySeed = 0): BracketPair => ({ home, away, homeSeed, awaySeed });

describe("lockStartedRound", () => {
  it("keeps the saved pairing when a correction flips last week's result", () => {
    // Saved: 1 beat 8 and 2 beat 7, so the semifinal is 1 v 2... a correction now says 7 won.
    const saved = [p("t1", "t2", 1, 2), p("t3", "t4", 3, 4)];
    const computed = [p("t1", "t7", 1, 7), p("t3", "t4", 3, 4)];
    expect(lockStartedRound(computed, saved)).toEqual(saved);
  });

  it("keeps bracket order when pairs match exactly", () => {
    const saved = [p("t3", "t4"), p("t1", "t2")];
    const computed = [p("t1", "t2"), p("t3", "t4")];
    expect(lockStartedRound(computed, saved)).toEqual(computed);
  });

  it("uses the computed pair when nothing saved shares a team", () => {
    const computed = [p("t1", "t2"), p("t5", "t6")];
    const saved = [p("t1", "t2")];
    expect(lockStartedRound(computed, saved)).toEqual(computed);
  });

  it("never hands one saved game to two pairs", () => {
    const saved = [p("t1", "t2")];
    const computed = [p("t1", "t9"), p("t2", "t8")];
    expect(lockStartedRound(computed, saved)).toEqual([p("t1", "t2"), p("t2", "t8")]);
  });
});
