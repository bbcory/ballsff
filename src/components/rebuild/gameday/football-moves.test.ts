import { describe, expect, it } from "vitest";
import { ANIMS } from "@/lib/career/nfl/engine/anims";
import { FOOTBALL } from "../athlete/football-data";
import * as M from "./football-moves";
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
  it("every stance, throw, rush, swat and celebration is made", () => {
    const seen = new Set<string>();
    const ok = (id: string | null) => id && (expect(id in FOOTBALL, id).toBe(true), seen.add(id));
    for (let i = 0; i < 300; i++) {
      const m = { ...back, seed: i * 97, wt: 180 + (i % 15) * 10, agi: 55 + (i % 40), pow: 55 + ((i * 7) % 40) };
      for (const [role, side] of [["QB", "o"], ["RB", "o"], ["WR1", "o"], ["TE", "o"], ["OL2", "o"], ["OL4", "o"], ["DL0", "d"], ["LB1", "d"], ["CB1", "d"], ["S1", "d"]] as const) {
        ok(M.stance(role, side, m, i, { wide: i % 20, deep: i % 13, under: i % 2 === 0, left: i % 3 === 0 }).id);
        ok(M.gesture(role, side, m, i));
      }
      ok(M.lockMove(i % 2 === 0, i % 3 === 0, m, i));
      const r = M.rushMove(m, i, undefined, undefined);
      ok(r);
      ok(M.beatenMove(m, i, r));
      ok(M.throwMove(m, i, undefined, undefined, { kind: ["bullet", "touch", "lob"][i % 3]!, far: i % 50, across: (i % 11) - 5, back: i % 2, heat: (i % 9) / 1.5 }));
      ok(M.swatMove(m, i, undefined, undefined, { behind: i % 2 === 0, far: (i % 30) / 10 }));
      ok(M.scoreMove(m, i, undefined, undefined));
      for (const w of ["score", "stop", "first", "miss"] as const) ok(M.cheer(m, i, undefined, w));
      ok(M.idle(m, i, i % 2 === 0));
    }
    expect(seen.size).toBeGreaterThan(60);
  });
  it("Career's throw, rush, coverage and touchdown picks are kept", () => {
    const one = (f: (i: number) => string) => new Set(Array.from({ length: 30 }, (_, i) => f(i))).size;
    for (const a of ANIMS) {
      if (a.slot === "throw") expect(one((i) => M.throwMove(back, i, undefined, a.v, { kind: "touch", far: i, across: 0, back: 0, heat: 6 })), a.id).toBe(1);
      if (a.slot === "rush") expect(one((i) => M.rushMove(back, i, undefined, a.v)), a.id).toBe(1);
      if (a.slot === "cover") expect(one((i) => M.swatMove(back, i, undefined, a.v, { behind: i % 2 === 0, far: 1 })), a.id).toBe(1);
      if (a.slot === "td") expect(one((i) => M.scoreMove(back, i, undefined, a.v)), a.id).toBe(1);
    }
  });
  it("the line never gives away a run or a pass", () => {
    for (let i = 0; i < 50; i++) expect(new Set([0, 1, 3, 4].map((k) => M.stance(`OL${k}`, "o", { ...back, seed: k * 31 }, i, { wide: 2, deep: 1, under: false, left: false }).id)).size).toBe(1);
  });
});
