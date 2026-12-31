import { describe, expect, it } from "vitest";
import { playoffRun } from "./run";
import type { Playoffs } from "./save";

const s = (rd: number, hi: number, lo: number, w: [number, number]) => ({ rd, conf: 0, sr: 0, hi, lo, sh: 1, sl: 2, w, d0: 0 });

describe("the playoff run", () => {
  it("round by round, from your side of each series", () => {
    const po: Playoffs = { pi: [], seeds: [], series: [s(2, 9, 3, [4, 1]), s(1, 3, 5, [4, 2]), s(1, 1, 2, [4, 0])] };
    expect(playoffRun(po, 3)).toEqual([
      { round: "First round", foe: 5, mine: 4, theirs: 2, won: true },
      { round: "Second round", foe: 9, mine: 1, theirs: 4, won: false },
    ]);
    expect(playoffRun(undefined, 3)).toEqual([]);
  });
});
