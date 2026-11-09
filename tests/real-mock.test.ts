import { describe, expect, it } from "vitest";
import { advance, draftOrder, draftYear, gradePicks, parseBoard, rng, type Prospect } from "../src/lib/real-mock";

const teams = [
  { code: "A", name: "A", logo: "", winPct: 0.8, diff: 50 },
  { code: "B", name: "B", logo: "", winPct: 0.2, diff: -40 },
  { code: "C", name: "C", logo: "", winPct: 0.2, diff: -60 },
];
const board: Prospect[] = Array.from({ length: 12 }, (_, i) => ({ id: `p${i + 1}`, rank: i + 1, name: `P${i + 1}`, position: i % 3 === 0 ? "QB" : "WR", school: "" }));

describe("real mock", () => {
  it("worst record first, ties by point differential, same order each round", () => {
    const o = draftOrder(teams, 2);
    expect(o.map((s) => s.team.code)).toEqual(["C", "B", "A", "C", "B", "A"]);
    expect(o[3]).toMatchObject({ overall: 4, round: 2, pick: 1 });
  });
  it("CPU runs until your pick", () => {
    const slots = draftOrder(teams, 2);
    const picks = advance("nfl", slots, board, [], new Set(["A"]), rng(7));
    expect(picks.length).toBe(2);
    expect(new Set(picks.map((p) => p.prospect.id)).size).toBe(2);
    expect(picks.every((p) => p.prospect.rank <= 6)).toBe(true);
  });
  it("draft year rolls after the draft month", () => {
    expect(draftYear("nfl", new Date("2026-11-09"))).toBe(2027);
    expect(draftYear("nba", new Date("2027-03-01"))).toBe(2027);
    expect(draftYear("mlb", new Date("2027-08-01"))).toBe(2028);
  });
  it("grades value and parses a pasted board", () => {
    const steal = gradePicks([{ overall: 20, round: 1, pick: 20, team: teams[0]!, prospect: { ...board[0]!, rank: 3 }, byUser: true }]);
    const reach = gradePicks([{ overall: 2, round: 1, pick: 2, team: teams[0]!, prospect: { ...board[0]!, rank: 40 }, byUser: true }]);
    expect(steal.value).toBeGreaterThan(reach.value);
    expect(parseBoard("1. Jane Doe, QB, State\nJohn Roe | WR | Tech")).toEqual([
      { rank: 1, name: "Jane Doe", position: "QB", school: "State" },
      { rank: 2, name: "John Roe", position: "WR", school: "Tech" },
    ]);
  });
});
