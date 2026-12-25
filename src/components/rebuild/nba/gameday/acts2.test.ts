import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { ARCADE } from "@/components/rebuild/athlete/arcade-moves-data";
import { likeOf } from "@/components/rebuild/athlete/packs";
import { PACKS } from "@/components/rebuild/athlete/packs/index";
import * as A from "./acts2";
import { laneOf, moveTell, passTell, TELL, tellAt } from "./acts2";

const known = new Set([...Object.keys(ARCADE), ...Object.entries(PACKS).flatMap(([p, x]) => (p.startsWith("nba-") ? Object.keys(x.like) : []))]);
const lists = { WAITS: A.WAITS, OFF_GUARD: A.OFF_GUARD, DEAD: A.DEAD, GUARDS: A.GUARDS } as const;

describe("the catalogue's other moves", () => {
  it("are all there, each with a core move to stand in for it", () => {
    for (const l of [...Object.values(lists), A.SLIDES, ...Object.values(A.POOLS)]) for (const id of l) expect(known.has(id) && !!ARCADE[likeOf(id, "nba")], id).toBe(true);
  });
  it("never have two of the five standing alike, nor one man the same way twice running", () => {
    for (const [name, l] of Object.entries(lists)) {
      expect(new Set(l).size, name).toBe(l.length);
      const was = ["", "", "", "", ""];
      for (let n = 0; n < 12000; n += 7) {
        const now = [0, 1, 2, 3, 4].map((p) => A.turn(l, p, n, 230));
        expect(new Set(now).size, `${name} ${n}`).toBe(5);
        // One at a time.
        expect(now.filter((x, i) => n && x !== was[i]).length, `${name} ${n}`).toBeLessThan(2);
        now.forEach((x, i) => (was[i] = x));
      }
      const seen: string[] = [];
      for (let n = 0; n < 12000; n++) { const x = A.turn(l, 3, n, 230); if (x !== seen.at(-1)) seen.push(x); }
      expect(new Set(seen).size, name).toBe(l.length);
    }
  });
  it("aren't done twice running, and are the same on both phones", () => {
    for (const p of Object.keys(A.POOLS) as A.Pool[]) {
      let last = "";
      for (let n = 0; n < 400; n++) {
        const m = A.oneOf(p, "him", n * 37, last);
        expect(m).not.toBe(last);
        expect(A.oneOf(p, "him", n * 37, last)).toBe(m);
        last = m;
      }
    }
  });
});

describe("winding up", () => {
  const at = (deg: number) => (deg * Math.PI) / 180;
  it("points where he is going, whichever hand the ball is in", () => {
    // (t_left goes to his left as drawn, t_right to his right; mirrored, the other way.)
    const way = (m: { id: string; mirror: boolean }) => (m.id === "t_ahead" ? 0 : (m.id === "t_left" ? 1 : -1) * (m.mirror ? -1 : 1));
    for (const right of [true, false]) {
      expect([way(moveTell(at(60), right)), way(moveTell(at(-60), right)), way(moveTell(at(5), right))]).toEqual([1, -1, 0]);
      expect(moveTell(at(60), right).mirror).toBe(!right);
    }
    expect([passTell(at(10)), passTell(at(70)), passTell(at(-70)), passTell(at(170))]).toEqual([{ id: "t_pass", mirror: false }, { id: "t_passside", mirror: false }, { id: "t_passside", mirror: true }, { id: "t_passback", mirror: false }]);
    expect([laneOf(at(80)), laneOf(at(-80)), laneOf(at(10)).id]).toEqual([{ id: "x_lane", mirror: false }, { id: "x_lane", mirror: true }, "x_laneup"]);
  });
  it("is on him long before gold, and never goes back", () => {
    const there = TELL.there / (TELL.frames - 1);
    for (const T of [8, 14, 22, 33, 37]) {
      let was = 0;
      for (let t = 0; t <= T; t++) {
        const u = tellAt(t, T);
        expect(u).toBeGreaterThanOrEqual(was);
        expect(u).toBeLessThan(1);
        was = u;
      }
      expect(tellAt(Math.min(TELL.steps, T * 0.7), T)).toBeCloseTo(there);
    }
    // Gold is the last 23 steps of a move's 37 and 21 of a pass's 33.
    expect(tellAt(37 - 23, 37)).toBeGreaterThan(there);
    expect(tellAt(33 - 21, 33)).toBeGreaterThan(there);
  });
  it("is never told whether he means it", () => {
    const src = readFileSync(new URL("./court3d.ts", import.meta.url), "utf8") + readFileSync(new URL("./player3d.ts", import.meta.url), "utf8");
    expect(src).not.toMatch(/tell[^\n]{0,40}\.fake|\bfake:/);
  });
});

describe("picking one of a list", () => {
  it("always finds something, whatever he did last", () => {
    for (const pool of Object.keys(A.POOLS) as A.Pool[]) for (const last of A.POOLS[pool]) for (let n = 0; n < 6; n++) expect(A.POOLS[pool]).toContain(A.oneOf(pool, "him", n, last));
  });
});
