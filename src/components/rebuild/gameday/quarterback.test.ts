import { describe, expect, it, vi } from "vitest";
vi.mock("../athlete/football-set", async (o) => ({ ...(await o<object>()), arcadeFootball: () => arcade.on }));
vi.mock("../athlete/packs", async (o) => ({ ...(await o<object>()), ready: (x: string) => x }));
const arcade = vi.hoisted(() => ({ on: true }));
import { ARCADE } from "../athlete/football-arcade-data";
import { RELEASE } from "../athlete/football-set";
import { PACKS } from "../athlete/packs/index";
import { CRADLE, dodgeOf, dodgeWay, dropOf, fakeOf, holdOf, lookOf, passOf, pastHim, pocketOf, pumpOf, slideOf, snapOf, stepOf, whiffOf, type Pass } from "./quarterback";

const pack = PACKS["nfl-quarterback"];
const known = (id: string) => id in ARCADE || id in pack.like;
const man = (i: number) => ({ seed: 1000 + i * 7919, wt: 220, agi: 60 + (i % 5) * 9, pow: 70 });
const easy: Pass = { kind: "bullet", far: 14, across: 0, back: 0, heat: 8, beside: false, way: 0.5 };
const some = (p: Partial<Pass>, n = 120) => new Set(Array.from({ length: n }, (_, i) => passOf(man(i % 9), i * 7, undefined, undefined, { ...easy, ...p })!));

describe("how he throws it", () => {
  it("fits the throw", () => {
    expect([...some({ across: 6 })].every((x) => /^thRun(R|Flick)$/.test(x))).toBe(true);
    expect([...some({ across: -6 })].every((x) => /^thRun(L|Whip)$/.test(x))).toBe(true);
    expect([...some({ kind: "lob", far: 34 })].sort()).toEqual(["thDeep", "thLob"]);
    expect([...some({ kind: "touch" })].every((x) => /Float|Touch|Lob/.test(x))).toBe(true);
    expect([...some({ heat: 1, far: 20 })]).toEqual(["thHit"]);
    expect([...some({ heat: 1, far: 20, beside: true })]).toEqual(["thHitSide"]);
    expect([...some({ kind: "away", across: 6 })].every((x) => /^thAway/.test(x))).toBe(true);
    expect(some({ way: -0.6 }).has("thNoLook")).toBe(false);
  });
  it("leaves a motion he owns alone", () => {
    expect(passOf(man(1), 3, undefined, "sidearm", easy)).toBeNull();
    expect(passOf(man(1), 3, undefined, "", easy)).toBeNull();
  });
  it("lets every throw go long after its first frames and before its end", () => {
    for (const [id, like] of Object.entries(pack.like)) if (id.startsWith("th")) expect(like.startsWith("th"), id).toBe(true);
    expect(RELEASE).toBe(8);
  });
});

describe("a rusher he has slipped", () => {
  it("is drawn going by, never through him, and ends where the game has him", () => {
    for (const [dx, dy] of [[0.1, 0.9], [-0.7, 0.6], [0.9, 0.2], [0, 0.95]] as const) {
      expect(pastHim(dx, dy, 0, true).map((v) => Math.abs(v))).toEqual([0, 0]);
      expect(Math.hypot(...pastHim(dx, dy, 1, true))).toBeLessThan(0.01);
      for (let u = 0; u <= 1; u += 0.02) {
        const [ox, oy] = pastHim(dx, dy, u, true);
        expect(Math.hypot(dx + ox, dy + oy)).toBeGreaterThan(Math.min(0.8, Math.hypot(dx, dy) - 0.01));
      }
      const [mx, my] = pastHim(dx, dy, 0.6, true);
      expect(Math.hypot(dx + mx, dy + my)).toBeGreaterThan(1.6);
    }
  });
  it("goes the way the game says, and by its rule where the game can't", () => {
    expect([dodgeWay(-1, 5, 0, 0), dodgeWay(null, 5, 1, 0), dodgeWay(null, 0, 1, 0), dodgeWay(null, 0, -1, 0), dodgeWay(null, 0, null, 3)]).toEqual([-1, 1, -1, 1, -1]);
  });
});

describe("before he throws it", () => {
  it("goes the way the game sent him", () => {
    for (let i = 0; i < 80; i++) {
      const [l, r] = [dodgeOf(man(i), i, undefined, true), dodgeOf(man(i), i, undefined, false)];
      const left = (d: typeof l) => (d.id === "qbDodgeL" || d.id === "qbDuck" ? !d.flip : d.flip);
      expect(left(l), l.id).toBe(true);
      expect(left(r), r.id).toBe(false);
    }
  });
  it("pumps only what he held long enough, and looks off only a real change", () => {
    expect([pumpOf(0.1), pumpOf(0.4), pumpOf(1)]).toEqual([null, "qbPumpShort", "qbPumpBig"]);
    expect([lookOf(0, 0.2), lookOf(-0.6, 0.6), lookOf(0.6, -0.6)]).toEqual([null, "qbLookL", "qbLookR"]);
  });
  it("does not change its mind about the pocket at every step", () => {
    expect([pocketOf(3.4), pocketOf(2.5), pocketOf(3.4, "hot"), pocketOf(4.2, "hot")]).toEqual(["easy", "hot", "hot", "easy"]);
  });
  it("uses everything there is, and nothing there isn't", () => {
    const seen = new Set<string>([stepOf("hot", 3)!]);
    for (let i = 0; i < 400; i++) {
      const m = man(i % 11);
      for (const p of [{}, { across: 6 }, { across: -6 }, { heat: 1 }, { heat: 1, beside: true, far: 20 }, { heat: 2 }, { kind: "lob", far: 30 }, { kind: "touch" }, { kind: "away" }, { far: 8, heat: 1 }]) seen.add(passOf(m, i, undefined, undefined, { ...easy, ...p })!);
      for (const l of [true, false]) seen.add(dodgeOf(m, i, undefined, l).id);
      for (const x of [whiffOf(m, i, true), pumpOf(0.4), pumpOf(1), lookOf(-1, 1), lookOf(1, -1), holdOf(m, i, "easy"), holdOf(m, i, "hot"), dropOf(m, i, "easy")["goBack"], snapOf(m, i), fakeOf(m, i), slideOf(m, i)]) seen.add(x!);
    }
    expect([...seen].filter((x) => !known(x))).toEqual([]);
    expect(Object.keys(pack.like).filter((x) => !seen.has(x))).toEqual([]);
    expect([...CRADLE].filter((x) => !known(x))).toEqual([]);
  });
  it("is as it was with the arcade look off", () => {
    arcade.on = false;
    expect([stepOf("hot", 3), passOf(man(1), 1, undefined, undefined, easy), pumpOf(1), lookOf(-1, 1), snapOf(man(1), 1), fakeOf(man(1), 1), slideOf(man(1), 1)]).toEqual([null, null, null, null, "qbSnap", "qbHand", "slide"]);
    arcade.on = true;
  });
});
