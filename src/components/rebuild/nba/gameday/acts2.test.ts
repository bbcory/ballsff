import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { ARCADE } from "@/components/rebuild/athlete/arcade-moves-data";
import { likeOf } from "@/components/rebuild/athlete/packs";
import { PACKS } from "@/components/rebuild/athlete/packs/index";
import * as A from "./acts2";
import { beatenMan, DOWN, fallAt, lostTo, RISE, type Rise, riseAt, riseTo, laneOf, moveTell, netAt, passPool, passTell, TELL, tellAt, throwIn, floorFree, overHim, parkPass, parkTake, showPass } from "./acts2";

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
      // (A list of one is always that one.)
      if (A.POOLS[p].length < 2) continue;
      for (let n = 0; n < 400; n++) {
        const m = A.oneOf(p, "him", n * 37, last);
        expect(m).not.toBe(last);
        expect(A.oneOf(p, "him", n * 37, last)).toBe(m);
        last = m;
      }
    }
  });
});

describe("up at a shot", () => {
  const up = (res: string | null, chase = true): Rise => ({ chase, hit: 16, t: 0, res, shown: false });
  it("has his hand on the ball when the game says, whenever that is, and never goes back", () => {
    for (const hit of [6, 12, 17, 24])
      for (const pin of [false, true]) {
        let was = 0;
        for (let t = 0; t <= 40; t++) {
          const f = riseAt(t, hit, 2, 17, pin);
          expect(f).toBeGreaterThanOrEqual(was);
          expect(f).toBeLessThan(24);
          was = f;
        }
        expect(riseAt(hit, hit, 2, 17, pin)).toBe(RISE.hand);
        if (!pin) expect(riseAt(RISE.steps, hit, 2, 17)).toBe(17);
      }
    // Held on the glass: his arm is still up there ten steps later.
    expect(riseAt(26, 16, 2, 17, true)).toBe(14);
  });
  it("is the same picture until then, and its own after", () => {
    expect([up(null), up("swat"), up("reject"), up("pin"), up("by"), up("foul")].map(riseTo)).toEqual([null, "chase", "k_reject", "chasePin", "k_by", "k_foul"]);
    expect([up("swat", false), up("reject", false), up("by", false)].map(riseTo)).toEqual(["swatBig", "k_reject", null]);
    expect(["swat", "reject", "pin"].map(lostTo)).toEqual(["v_strip", "v_back", "v_pinned"]);
  });
});

describe("on the floor", () => {
  it("is down early, up in the last of it, and never goes back", () => {
    for (const T of [DOWN, 62, 84, 106]) {
      let was = 0;
      for (let t = 0; t <= T; t++) {
        const f = fallAt(t, T, 34, 13);
        expect(f).toBeGreaterThanOrEqual(was);
        was = f;
      }
      expect(fallAt(16, T, 34, 13)).toBeGreaterThanOrEqual(13);
      // Still down there with 24 steps to go (or half of a short one), and on his feet at the end.
      expect(fallAt(Math.min(T - 24, T * 0.55), T, 34, 13)).toBeLessThan(22);
      expect(fallAt(T, T, 34, 13)).toBe(33);
    }
  });
  it("throws behind him what he couldn't throw across himself", () => {
    expect([passPool(1.7, 15, 50), passPool(2, 15, 50), passPool(-2, 15, 80)]).toEqual(["passSide", "passBack", "passBack"]);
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
  it("says what is coming: a drive, a crossover, or staying where he is", () => {
    const id = (deg: number, move: string, right = true) => moveTell(at(deg), right, move).id;
    for (const m of ["burst", "inout", "spin"]) expect([id(60, m), id(-60, m), id(0, m), id(60, m, false)]).toEqual(["t_dleft", "t_dright", "t_ahead", "t_dright"]);
    for (const m of ["cross", "between", "behind"]) expect([id(60, m), id(-60, m), id(0, m), id(60, m, false)]).toEqual(["t_cleft", "t_cright", "t_cahead", "t_cright"]);
    for (const m of ["hesi", "back"]) expect([id(60, m), id(-120, m), id(0, m)]).toEqual(["t_stay", "t_stay", "t_stay"]);
    expect(moveTell(at(60), false, "cross").mirror).toBe(true);
  });
  it("throws it in from behind the line, and a long one ahead on the run one-handed", () => {
    expect([throwIn(at(10), false).id, throwIn(at(-20), true), throwIn(at(80), true).id]).toEqual(["t_in", { id: "t_inover", mirror: true }, "t_passside"]);
    expect([netAt(0), netAt(24), netAt(60)]).toEqual([0, 1, 1]);
    expect([passPool(0.1, 40, 80, undefined, 9), passPool(0.1, 40, 80, undefined, 0), passPool(0.1, 28, 80, undefined, 9), passPool(0.1, 40, 80, "lob", 9)]).toEqual(["passRun", "passFar", "passFar", "passLob"]);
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

describe("who a move has beaten", () => {
  const man = (i: number, side: number, stun: number, x: number) => ({ i, side, stun, x, y: 0, man: 1 });
  it("is the man guarding him", () => expect(beatenMan(man(0, 0, 0, 0), 26, [man(0, 0, 0, 0), man(1, 1, 25, 3), man(2, 1, 25, 4)])).toBe(1));
  it("is the one who lost his feet, if they switched in the same step", () => expect(beatenMan(man(0, 0, 0, 0), 26, [man(0, 0, 0, 0), man(1, 1, 0, 6), man(2, 1, 25, 3)])).toBe(2));
  it("is nobody else for a move that did nothing, or somebody far away", () => {
    expect(beatenMan(man(0, 0, 0, 0), 0, [man(0, 0, 0, 0), man(1, 1, 0, 6), man(2, 1, 0, 3)])).toBe(1);
    expect(beatenMan(man(0, 0, 0, 0), 26, [man(0, 0, 0, 0), man(1, 1, 0, 6), man(2, 1, 40, 30)])).toBe(1);
  });
});

describe("passes in the park", () => {
  const quiet = { fast: false, high: 0, press: 8, lane: 0 };
  const many = (m: typeof quiet, hands = 80) => Array.from({ length: 1000 }, (_, i) => showPass(1.2, 15, hands, m, i / 1000)).filter(Boolean).length;
  it("are plain in a plain moment, and nobody without the hands tries one for show", () => {
    expect(many(quiet)).toBeLessThan(200);
    expect(many({ ...quiet, fast: true, high: 1 }, 50)).toBe(0);
    expect(parkPass(1.2, 15, 50, 0, quiet, "a", 1)).toBe("passPlain");
  });
  it("come for show on the run, and more when the side is on fire", () => {
    expect(many({ ...quiet, fast: true })).toBeGreaterThan(many(quiet) * 2);
    expect(many({ ...quiet, fast: true, high: 1 })).toBeGreaterThan(many({ ...quiet, fast: true }));
  });
  it("go off the floor between two men, and round the one who is up on him", () => {
    expect(showPass(0.2, 14, 50, { ...quiet, lane: 2 }, 0.9)).toBe("passThread");
    expect(showPass(1.2, 14, 80, { ...quiet, press: 3 }, 0.9)).toBe("passRound");
  });
  it("are never two for show running by one man", () => {
    const m = { ...quiet, fast: true, high: 1 };
    const after = (last: string) => Array.from({ length: 400 }, (_, n) => parkPass(1.2, 15, 85, 8, m, "a", n, last)).filter((p) => p.startsWith("passShow")).length;
    expect(after("p_over")).toBeGreaterThan(200);
    expect(after("p_behind")).toBe(0);
  });
  it("go off the floor only with nobody standing there, and over him if there is", () => {
    const at = (x: number, y: number) => ({ x, y }) as never as Parameters<typeof floorFree>[1];
    const [me, him] = [at(10, 10), at(10, 30)];
    expect(floorFree([me, him, at(16, 20), at(10, 5)], me, him)).toBe(true);
    expect(floorFree([me, him, at(11, 20)], me, him)).toBe(false);
    expect([overHim("p_bounce"), overHim("p_bounce1"), overHim("p_wrap")]).toEqual(["p_over", "p_hook", "p_wrap"]);
  });
  it("are caught as the moment asks: off the floor, with a man on him, or wide open", () => {
    const e = { pl: { p: "PG", ht: 74, wt: 190, a: {} } } as never;
    const at = (press: number, floor = false, plain: Parameters<typeof parkTake>[0] = "take") => parkTake(plain, e, { ...quiet, press }, floor);
    expect([at(3), at(12), at(7), at(12, true)]).toEqual(["takeTight", "takeOpen", "take", "takeFloor"]);
    expect([at(3, true, "takeSide"), at(3, false, "takeUp")]).toEqual(["takeSide", "takeUp"]);
  });
  it("leave a man right beside him, behind him or a long way off to the passes made for that", () => {
    const m = { fast: true, high: 1, press: 3, lane: 2 };
    expect([showPass(1.2, 5, 90, m, 0), showPass(2, 14, 90, m, 0), showPass(0.1, 40, 90, m, 0)]).toEqual([null, null, null]);
  });
});
