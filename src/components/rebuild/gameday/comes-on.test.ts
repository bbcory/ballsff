import { describe, expect, it } from "vitest";
import { SKILL } from "@/lib/career/nfl/engine/slices";
import { PACKS } from "@/components/rebuild/athlete/packs/index";
import { COMES, comesOn } from "./comes-on";

describe("a takeover coming on", () => {
  it("has a move for every takeover there is, and all six are drawn", () => {
    const used = new Set<string>();
    for (const [pos, rows] of Object.entries(SKILL)) for (const s of rows) {
      const id = comesOn(pos, s.k);
      expect(id, `${pos} ${s.k}`).toBeDefined();
      used.add(id!);
    }
    expect([...used].sort()).toEqual([...COMES].sort());
    for (const id of COMES) expect(Object.keys(PACKS["nfl-stars"].like)).toContain(id);
  });
  it("only names slices that exist", () => {
    for (const [pos, k] of [["QB", "run"], ["RB", "catch"], ["RB", "block"], ["WR", "yac"], ["TE", "move"], ["TE", "block"], ["EDGE", "run"], ["EDGE", "drop"], ["LB", "cover"], ["LB", "blitz"], ["LB", "mind"], ["CB", "press"], ["S", "box"]] as const)
      expect(SKILL[pos].some((s) => s.k === k), `${pos} ${k}`).toBe(true);
  });
});
