import { describe, expect, it } from "vitest";
import type { CareerPlayer, Ratings } from "../../contract";
import { fineOf } from "@/lib/rebuild/nba/play/career";
import { dunkReach, readShot } from "@/lib/rebuild/nba/play/shot";
import { HoopSim, topOf, topSpeed, type PPlayer } from "@/lib/rebuild/nba/play/sim";
import { poolOf, spent } from "../../math";
import { FEEL, overall22 } from "./attrs";
import { toGame } from "./player";
import { TABLES } from "./tables";

const LOOK = { skin: "#8a5a3c", head: "a", face: {}, hair: { style: "twists", color: "#15110f" }, beard: { style: "goatee", color: "#15110f" }, shape: { arms: 1.1, waist: 9 }, tattoos: { armL: "x" } };
export function mePlayer(posIdx = 0, starter = 0, age = 24, patch: Ratings = {}): CareerPlayer {
  const pos = (["PG", "SG", "SF", "PF", "C"] as const)[posIdx]!;
  const t = TABLES[pos];
  const b = t.starters[starter]!.build;
  return {
    id: "me-test", first: "Test", last: "Player", num: "7", town: "Here", origin: "smalltown", sport: "nba", pos, age, body: b.body, ceil: { ...b.ceil, [FEEL]: 99 }, now: { ...t.start(b, age), ...patch }, part: {}, points: 0, breaks: 0,
    look: LOOK, gear: { home: { band: "wide", armL: "sleeve", shoeC: "#35d0c0", made: "up" } }, badges: {}, loadouts: [[], []], loadout: 0, anims: {}, persona: { me: 0, loud: 0, brand: 0 }, wear: 0,
  };
}

describe("career basketball player in the game engine", () => {
  it("becomes a game player on the league's scale, with the finer ratings beside it", () => {
    const p = mePlayer(0, 0, 26);
    const g = toGame(p);
    expect(g.id).toBe("me-test");
    expect(g.cx?.f.swb).toBe(p.now["swb"]);
    expect(g.a.hnd).toBe(Math.round(p.now["hnd"]! * 0.7 + p.now["swb"]! * 0.3));
    expect(overall22({ ...p.now }, "PG")).toBeGreaterThan(85);
    expect(g.look?.hair?.style).toBe("twists");
    expect(g.look?.face?.style).toBe("goatee");
    expect(g.look?.build?.arms).toBe(1.1);
    expect(g.look?.build?.waist).toBeLessThan(1.4);
    expect(g.look?.tattoos).toBe("left");
    expect(g.look?.band?.kind).toBe("wide");
    expect(g.look?.sleeve).toBe("none");
    expect(g.cx?.gear?.["armL"]).toBe("sleeve");
    expect(g.look?.shoe).toBe("#35d0c0");
    expect(g.td.us).toBeGreaterThan(20);
  });

  it("leaves everyone else exactly as they were", () => {
    const pl: PPlayer = { id: "x", n: "A B", j: "1", p: "SF", ht: 79, a: { ins: 81, mid: 74, tp: 77, ft: 80, hnd: 72, pas: 66, orb: 50, drb: 60, idf: 62, pdf: 75, stl: 64, blk: 48, ath: 83, iq: 70 }, td: { us: 50, t3: 40, rim: 50, fd: 40 } };
    const f = fineOf(pl);
    expect([f.cls, f.lay, f.dnk, f.pst]).toEqual([81, 81, 81, 81]);
    expect([f.spd, f.acc, f.vrt]).toEqual([83, 83, 83]);
    expect(topOf(pl, true)).toBe(topSpeed(pl.a, true));
    expect(topOf(pl, false)).toBe(topSpeed(pl.a, false));
  });

  it("reads the 22 where they say more than the 14", () => {
    const base = toGame(mePlayer(1, 1, 26));
    const with22 = (patch: Ratings) => toGame(mePlayer(1, 1, 26, patch));
    // Speed with ball is his speed dribbling; speed is his speed without it.
    expect(topOf(with22({ swb: 60 }), true)).toBeLessThan(topOf(with22({ swb: 95 }), true));
    expect(topOf(with22({ swb: 60 }), false)).toBe(topOf(with22({ swb: 95 }), false));
    expect(topOf(with22({ spd: 60 }), false)).toBeLessThan(topOf(with22({ spd: 95 }), false));
    // Dunking takes the dunk rating and the legs.
    const lo = with22({ dnk: 45, vrt: 55 });
    const hi = with22({ dnk: 92, vrt: 92 });
    expect(dunkReach(lo.a, lo.ht, lo.cx!.f)).toBe(0);
    expect(dunkReach(hi.a, hi.ht, hi.cx!.f)).toBeGreaterThan(6);
    // A lay-up on the move is his lay-up; standing under the rim it is his close shot.
    const lay = with22({ lay: 95, cls: 50, dnk: 40, vrt: 50 });
    const cls = with22({ lay: 50, cls: 95, dnk: 40, vrt: 50 });
    const moving = (g: PPlayer) => readShot(g.a, g.ht, 25, 9, 0, 12, 1, false, g.cx!.f);
    const still = (g: PPlayer) => readShot(g.a, g.ht, 25, 9, 0, 0, 0, false, g.cx!.f);
    expect(moving(lay).base).toBeGreaterThan(moving(cls).base + 0.05);
    expect(still(cls).base).toBeGreaterThan(still(lay).base + 0.05);
    // With a man on his back it is post control.
    const post = with22({ pst: 95, cls: 50, lay: 50, dnk: 40, vrt: 50 });
    const noPost = with22({ pst: 40, cls: 50, lay: 50, dnk: 40, vrt: 50 });
    const backed = (g: PPlayer) => readShot(g.a, g.ht, 25, 13, -0.8, 0, 0, false, g.cx!.f);
    expect(backed(post).base).toBeGreaterThan(backed(noPost).base + 0.05);
    expect(base.cx!.f.sta).toBeGreaterThan(40);
  });

  it("tires a low-stamina player faster", () => {
    const run = (sta: number) => {
      const me = toGame(mePlayer(1, 0, 26, { sta }));
      const mk = (k: number, t: string): PPlayer => ({ ...me, id: `${t}${k}`, n: `P ${t}${k}`, cx: undefined as never });
      const mates = [1, 2, 3, 4, 5, 6, 7].map((k) => mk(k, "a"));
      const them = [0, 1, 2, 3, 4, 5, 6, 7].map((k) => mk(k, "b"));
      for (const x of [...mates, ...them]) delete (x as Partial<PPlayer>).cx;
      const sim = new HoopSim({ seed: 5, off: [], teams: [[me, ...mates], them], mode: "game", quarter: 4, human: [false, false] });
      for (let n = 0; n < 60 * 60 * 2; n++) sim.step();
      return sim.energy[0][0]!;
    };
    expect(run(50)).toBeLessThan(run(95) - 0.03);
  });

  it("agrees with the shared builder math about what a starter build costs", () => {
    for (const pos of ["PG", "SG", "SF", "PF", "C"] as const) {
      for (const s of TABLES[pos].starters) expect(spent(TABLES[pos], s.build)).toBeLessThanOrEqual(poolOf(TABLES[pos], s.build));
    }
  });
});
