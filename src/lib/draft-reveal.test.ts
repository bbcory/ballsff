import { describe, expect, it } from "vitest";
import { drawOrder, revealSequence, slotMove, topOdds } from "./draft-reveal";

describe("draft reveal", () => {
  it("equal weights give equal #1 odds", () => {
    expect(topOdds([1, 1, 1, 1])).toEqual([25, 25, 25, 25]);
  });
  it("worst team weight 3 vs 1 gets 75% in a two-team draw", () => {
    expect(topOdds([3, 1])).toEqual([75, 25]);
  });
  it("draw returns every team exactly once", () => {
    const out = drawOrder([{ id: "a", weight: 1 }, { id: "b", weight: 2 }, { id: "c", weight: 3 }]);
    expect(out.map((o) => o.id).sort()).toEqual(["a", "b", "c"]);
  });
  it("reveal plays from the last pick down to #1", () => {
    const e = (pick: number) => ({ pick, teamId: String(pick), teamName: "", logoUrl: null, oddsTop: 0, projected: null });
    expect(revealSequence([e(1), e(3), e(2)]).map((x) => x.pick)).toEqual([3, 2, 1]);
  });
  it("jumping from projected 4 to pick 1 is +3", () => {
    expect(slotMove({ pick: 1, teamId: "a", teamName: "", logoUrl: null, oddsTop: 0, projected: 4 })).toBe(3);
  });
});
