import { describe, expect, it } from "vitest";
import { autopickChoice, starterNeeds } from "../src/lib/draft-rules";

const P = (id: string, position: string) => ({ id, position });
const base = { soft: { QB: 4, RB: 6, WR: 6, TE: 3, K: 1, DEF: 1 }, legal: () => true, picksLeft: 15 };

describe("autopick", () => {
  it("takes the best player when needs are even", () => {
    const board = [P("rb1", "RB"), P("wr1", "WR"), P("qb1", "QB")];
    expect(autopickChoice(board, { ...base, counts: {}, starters: { QB: 1, RB: 2, WR: 2 } })?.id).toBe("rb1");
  });
  it("leans toward an open starting spot when the gap is small", () => {
    const board = [P("rb3", "RB"), P("wr1", "WR")];
    expect(autopickChoice(board, { ...base, counts: { RB: 3 }, starters: { RB: 2, WR: 2 } })?.id).toBe("wr1");
  });
  it("never reaches far down the board for need", () => {
    const board = [P("rb3", "RB"), P("rb4", "RB"), P("rb5", "RB"), P("rb6", "RB"), P("rb7", "RB"), P("wr9", "WR")];
    expect(autopickChoice(board, { ...base, counts: { RB: 2 }, starters: { RB: 2, WR: 2 } })?.id).toBe("rb3");
  });
  it("holds kickers and defenses until the end", () => {
    const board = [P("k1", "K"), P("wr1", "WR")];
    expect(autopickChoice(board, { ...base, counts: {}, starters: { K: 1, WR: 2 } })?.id).toBe("wr1");
    expect(autopickChoice(board, { ...base, picksLeft: 2, counts: { WR: 2 }, starters: { K: 1, WR: 2 } })?.id).toBe("k1");
  });
  it("respects what's legal and counts superflex as a QB spot", () => {
    expect(autopickChoice([P("te1", "TE"), P("wr1", "WR")], { ...base, legal: (p) => p !== "TE", counts: {}, starters: {} })?.id).toBe("wr1");
    expect(starterNeeds([{ slot: "QB", count: 1 }, { slot: "SUPERFLEX", count: 1 }, { slot: "FLEX", count: 2 }, { slot: "WR", count: 3 }] as never)).toEqual({ QB: 2, WR: 3 });
  });
});
