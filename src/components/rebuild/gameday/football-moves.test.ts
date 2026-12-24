import { describe, expect, it } from "vitest";
import { ANIMS } from "@/lib/career/nfl/engine/anims";
import { FOOTBALL } from "../athlete/football-data";
import { ballMove, missMove, staggerMove, tackleMove, type Man } from "./football-moves";

const back: Man = { seed: 4711, wt: 208, agi: 88, pow: 74 };
const made = (id: string) => id in FOOTBALL || (`${id}L` in FOOTBALL && `${id}R` in FOOTBALL);
const near = { side: false, goal: false };

describe("which version of a move he shows", () => {
  it("never the same one twice running, and plenty of them", () => {
    for (const kind of ["juke", "spin", "truck", "dive"] as const) {
      let last: string | undefined;
      const seen = new Set<string>();
      for (let i = 0; i < 200; i++) {
        const id = ballMove(kind, back, i * 977, last, undefined, { side: i % 3 === 0, goal: i % 5 === 0 });
        expect(id).not.toBe(last);
        expect(made(id)).toBe(true);
        seen.add((last = id));
      }
      expect(seen.size).toBeGreaterThanOrEqual(kind === "juke" ? 6 : 3);
    }
  });
  it("comes out the same on both phones", () => {
    expect(ballMove("juke", back, 1234, "juke1", undefined, near)).toBe(ballMove("juke", { ...back }, 1234, "juke1", undefined, near));
  });
  it("a Career player always shows the set he picked", () => {
    for (const a of ANIMS.filter((x) => ["juke", "spin", "power", "dive"].includes(x.slot))) {
      const ids = new Set(Array.from({ length: 40 }, (_, i) => ballMove(a.slot === "power" ? "truck" : (a.slot as "juke"), back, i, undefined, a.v, near)));
      expect(ids.size, a.id).toBe(1);
      expect(made([...ids][0]!)).toBe(true);
    }
  });
  it("tackles fit where he comes from, and both men are there", () => {
    const seen = new Set<string>();
    for (let i = 0; i < 300; i++) {
      const from = (i / 300) * Math.PI * 2 - Math.PI;
      const id = tackleMove({ from, runner: i % 9, tackler: (i * 5) % 8, sack: i % 11 === 0, help: i % 4 === 0, heavier: (i % 7) * 15 - 30 }, back, i, undefined, undefined);
      expect(id in FOOTBALL && `${id}b` in FOOTBALL).toBe(true);
      if (Math.abs(from) > 2.3) expect(id).toMatch(/Back|sack/);
      seen.add(id);
    }
    expect(seen.size).toBeGreaterThanOrEqual(12);
  });
  it("hits and misses are all made", () => {
    for (let i = 0; i < 60; i++) {
      expect(made(staggerMove(back, i, undefined, { low: i % 5 === 0, side: i % 2 === 0 }))).toBe(true);
      for (const by of ["juke1L", "truck2", "stiff1", "spin3R", "stagger1"]) expect(made(missMove(by, back, i, undefined))).toBe(true);
    }
  });
});
