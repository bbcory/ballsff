import { describe, expect, it } from "vitest";
import pack from "@/components/rebuild/athlete/packs/nba-again";
import jumpers from "@/components/rebuild/athlete/packs/nba-jumpers";
import { Finishes, pairOf, pickFinish } from "./finishes";
import { contestBy, DOWNS, feelOf, KIN, POOLS, type Pool } from "./acts2";

const ents = [0, 1].map((i) => ({ i, team: i, side: i, pl: { id: `p${i}`, ht: 78, a: {} } })) as never;
describe("what is seen most", () => {
  it("has the new ones in the lists, once each, and in the pack", () => {
    const all = (Object.keys(POOLS) as Pool[]).filter((p) => ["contest", "beaten"].includes(KIN(p)));
    for (const p of all) expect(new Set(POOLS[p]).size).toBe(POOLS[p].length);
    const seen = [...all.flatMap((p) => [...POOLS[p]] as string[]), ...DOWNS];
    for (const id of Object.keys(pack.like)) expect(seen).toContain(id);
  });
  it("goes by how tall he is", () => {
    expect([74, 78, 83].map((ht) => contestBy({ ht } as never))).toEqual(["contestSmall", "contest", "contestBig"]);
  });
  it("has a man on the move do nothing that takes standing still", () => {
    const runs = [{ i: 0, team: 0, side: 0, vx: 9, vy: 0, pl: { id: "p0", ht: 78, a: {} } }] as never;
    for (let n = 0; n < 3000; n += 7) for (const f of feelOf({ k: "miss", kind: "jumper", n, e: 0 } as never, runs, new Map())) expect(["e_argh", "e_sad", "e_next", "e_clap"]).toContain(f.id);
  });
  it("counts the ways he is beaten as one kind", () => expect(["beaten", "nearly", "lunge", "shook"].map((p) => KIN(p as Pool))).toEqual(Array(4).fill("beaten")));
  it("never lets a man take two misses running the same way", () => {
    const last = new Map<string, string>(), did: string[] = [];
    for (let n = 0; n < 4000; n += 7) for (const f of feelOf({ k: "miss", kind: "jumper", n, e: 0 } as never, ents, last)) did.push(last.get("p0")!), expect(f.i).toBe(0);
    expect(did.length).toBeGreaterThan(100);
    did.slice(1).forEach((m, i) => expect(m).not.toBe(did[i]));
    expect(did.filter((m) => m === "e_sad").length / did.length).toBeLessThan(0.25);
  });
});

describe("career: the one he picked is his signature", () => {
  const a = { ins: 90, mid: 80, tp: 75, ft: 75, hnd: 75, pas: 70, orb: 60, drb: 60, idf: 60, pdf: 60, stl: 60, blk: 60, ath: 90, iq: 75 };
  const me = (jumper = "lightning") => ({ id: "me", ht: 78, wt: 210, a, cx: { f: { cls: 85, lay: 85, dnk: 92, pst: 60, hnd: 75, swb: 75, pac: 70, vsn: 70, spd: 85, acc: 85, vrt: 90, str: 70, sta: 80 }, an: { dunk: "windmill", jumper } } }) as never;
  const scene = (kind: string, n: number, over = {}) => ({ kind, n, wide: 0, right: true, oop: false, put: false, quick: false, fast: true, move: null, ...over }) as never;
  const go = (kind: string, st: string, over = {}) => {
    const did: string[] = [];
    for (let n = 0; n < 6000; n += 13) did.unshift(pickFinish(me(), scene(kind, n, over), true, st, did.slice(0, 3), true).id);
    return did;
  };
  for (const [kind, st, his] of [["dunk", "windmill", "d_wind"], ["layup", "euro", "l_euro2"], ["layup", "fingerroll", "l_roll"]] as const)
    it(`${kind} ${st}: about every second time, never twice running, always when it matters most`, () => {
      const did = go(kind, st);
      const share = did.filter((m) => m === his).length / did.length;
      expect(share).toBeGreaterThan(0.38);
      expect(share).toBeLessThan(0.55);
      did.slice(1).forEach((m, i) => expect(m === his && did[i] === his).toBe(false));
      expect(new Set(did).size).toBeGreaterThan(5);
      expect(did).not.toContain("d_toma");
      expect(new Set(go(kind, st, { peak: true }))).toEqual(new Set([his]));
    });
  it("jumper: always the one he picked, 100 of 100, off the catch too; and his own one form if he picked none", () => {
    for (const quick of [false, true]) {
      for (const [pick, is] of [["lightning", "j_high"], ["quick", "j_catch"], ["set", "j_push"]]) {
        const did = Array.from({ length: 100 }, (_, n) => pickFinish(me(pick), scene("jumper", n * 13, { quick }), true, "", [is!], true).id);
        expect(new Set(did)).toEqual(new Set([is]));
      }
      // (The kick too, twice running and all.)
      const forms = new Set<string>();
      for (let k = 0; k < 60; k++) {
        const p = { ...(me("standard") as object), id: `c${k}` } as never, his = pickFinish(p, scene("jumper", 13, { quick }), true, "", [], true).id as string;
        for (let n = 0; n < 1300; n += 13) expect(pickFinish(p, scene("jumper", n, { quick }), true, "", [his], true).id).toBe(his);
        forms.add(his);
      }
      expect(forms).toContain("j_kick");
    }
  });
  it("knows when he is all alone on the break", () => {
    const at = (x: number) => [{ i: 0, side: 0, x: 25, y: 12, pl: me(), shot: { st: "windmill", read: { dist: 4 } } }, { i: 1, side: 1, x, y: 12, pl: { id: "d" } }] as never;
    const n = (x: number) => { let hit = 0; const f = new Finishes(); for (let i = 1; i <= 40; i++) { f.see({ k: "flip", live: true, n: i * 500 } as never, at(x), () => true, true); if (f.see({ k: "gather", e: 0, kind: "dunk", n: i * 500 + 100 } as never, at(x), () => true, true)!.id === "d_wind") hit++; } return hit; };
    expect(n(45)).toBe(40);
    expect(n(28)).toBeLessThan(25);
  });
  it("shows nobody the kick twice running, career or not, off the catch or not", () => {
    for (let k = 0; k < 40; k++) for (const quick of [false, true]) {
      const p = { id: `k${k}`, ht: 77, wt: 200, a } as never;
      let last = "";
      for (let n = 0; n < 600; n += 13) {
        const id = pickFinish(p, scene("jumper", n, { quick }), true, "", [last], true).id as string;
        expect(id === "j_kick" && last === "j_kick").toBe(false);
        last = id;
      }
    }
  });
});

describe("a man's own shot, outside career", () => {
  const like = jumpers.like as Readonly<Record<string, string>>;
  const base = (m: string) => like[m] ?? m;
  const men = Array.from({ length: 300 }, (_, k) => ({ id: `p${k}`, ht: 72 + (k % 14), wt: 210, a: { ins: 70, mid: 75, tp: 75, ft: 75, hnd: 70, pas: 70, orb: 60, drb: 60, idf: 60, pdf: 60, stl: 60, blk: 60, ath: 75, iq: 75 } }) as never);
  const shot = (n: number, quick: boolean) => ({ kind: "jumper", n, wide: 0, right: true, oop: false, put: false, quick, fast: false, move: null }) as never;
  it("comes in two forms of one shape", () => {
    for (const p of men) {
      const [a, b] = pairOf(p);
      expect(a).not.toBe(b);
      expect(base(a)).toBe(base(b));
      expect(pairOf(p)).toEqual([a, b]);
    }
  });
  it("never looks stamped: no form of his own twice running, however many he takes", () => {
    for (const p of men) {
      const two: string[] = [...pairOf(p)];
      let last = "";
      for (let n = 0; n < 400; n += 13) {
        const id = pickFinish(p, shot(n, n % 3 === 0), true, "", [last], true).id as string;
        if (two.includes(id)) expect(id).not.toBe(last);
        last = id;
      }
    }
  });
});
