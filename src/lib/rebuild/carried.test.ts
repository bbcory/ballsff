import { describe, expect, it } from "vitest";
import { carried } from "./carried";
import type { RebuildSave } from "./season";

const man = (id: string, p: string, t: number) => ({ id, p, t, n: id });
const save = {
  team: 0,
  history: [{ s: 2026 }],
  players: [man("qb", "QB", 0), man("rush", "EDGE", 0), man("left", "WR", 1), man("foe", "QB", 1), man("bench", "K", 0)],
  stats: { qb: { py: 4000, ptd: 30 }, rush: { sks: 14, tk: 50 }, left: { rc: 90, wy: 1300 }, foe: { py: 5000 }, bench: { fgm: 3 } },
  career: { left: [{ s: 2026, t: 0 }] },
} as unknown as RebuildSave;

describe("who carried you", () => {
  it("takes three of your own, the man who has since left too, and never a kicker's nothing", () => {
    const got = carried(save);
    expect(got.map((x) => x.p.id).sort()).toEqual(["left", "qb", "rush"]);
  });
  it("says one plain line, with the league place", () => {
    const got = carried(save);
    expect(got.find((x) => x.p.id === "qb")!.line).toBe("4,000 pass yds, 30 TD, 0 INT. 2nd in the league in passing yards.");
    expect(got.find((x) => x.p.id === "rush")!.line).toContain("Led the league in sacks.");
  });
  it("says nothing before a season has been played", () => {
    expect(carried({ ...save, history: [] })).toEqual([]);
  });
});
