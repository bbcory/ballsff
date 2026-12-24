import { describe, expect, it } from "vitest";
import { ANIMS } from "@/lib/career/nfl/engine/anims";
import { FOOTBALL } from "../athlete/football-data";
import { ballMove, breakMove, catchMove, dropMove, missMove, releaseMove, staggerMove, tackleMove, TUCK, type Man } from "./football-moves";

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
  it("catches fit the ball, vary, and turn to the side it comes from", () => {
    const seen = new Set<string>();
    let last: string | undefined;
    for (let i = 0; i < 400; i++) {
      const look = ["dive", "jump", "onehand", "toe", "traffic", "stride", "hands"][i % 7]!;
      const from = ((i * 37) % 63) / 10 - 3.14;
      const c = catchMove(look, back, i, last, undefined, { from, line: i % 2 ? 1 : -1, hands: 88 });
      expect(made(c.id) && c.id in TUCK).toBe(true);
      if (c.id === "ctAcross" || c.id === "ctShoulder") expect(c.flip).toBe(from > 0);
      if (c.id === "ctToe") expect(c.flip).toBe(i % 2 === 1);
      seen.add((last = c.id));
    }
    expect(seen.size).toBe(16);
  });
  it("a Career receiver catches it his own way every time", () => {
    for (const [v, look, id] of [["show", "hands", "ctOneRun"], ["high", "jump", "ctJump"], ["toe", "toe", "ctToe"], ["", "hands", "ctChest"]] as const) for (let i = 0; i < 20; i++) expect(catchMove(look, back, i, id, v, { from: 0, line: 1, hands: 88 }).id).toBe(id);
  });
  it("releases, breaks and drops are all made", () => {
    for (let i = 0; i < 60; i++) for (const id of [releaseMove(back, i, undefined, "won"), releaseMove(back, i, undefined, "held"), releaseMove(back, i, undefined, "free"), breakMove(back, i, undefined, (i / 60) * 6 - 3), dropMove(back, i, undefined)]) expect(made(id)).toBe(true);
  });
});
