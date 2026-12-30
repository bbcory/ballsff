import { afterEach, beforeEach, describe, expect, it } from "vitest";
import type { NAttrs } from "../../types";
import { fineOf } from "../career";
import { HoopSim, type PPlayer } from "../sim";
import { sights } from ".";
import { LIVE, OWN, type OwnId } from "./base";
import { comesOut, crowds, HANG, inSpot, letsGo, SPOTS, wentIn } from "./shooting";

const man = (tag: string, k: number): PPlayer => ({ id: `${tag}${k}`, n: `${tag} ${k}`, j: String(k), p: (["PG", "SG", "SF", "PF", "C"] as const)[k % 5]!, ht: 75 + (k % 5) * 2, wt: 205, a: Object.fromEntries("ins mid tp ft hnd pas orb drb pdf idf stl blk ath iq".split(" ").map((x) => [x, 76])) as unknown as NAttrs, td: { us: 60, t3: 50, rim: 50, fd: 50, to: 50, sh: 50 } as PPlayer["td"] });
/** He has the ball at (x, y), his man `d` feet in front of him; his takeover on or off. */
function spot(id: OwnId, on: boolean, x: number, y: number, d: number, tp = 88) {
  const team = (tag: string) => Array.from({ length: 10 }, (_, k) => man(tag, k)), us = team("h");
  us[1] = { ...us[1]!, a: { ...us[1]!.a, tp }, id: "me", cx: { f: fineOf(us[1]!), feel: true, kind: OWN[id].kind, sig: id, rare: 5 } };
  const s = new HoopSim({ seed: 3, off: [], teams: [us, team("a")], mode: "game", quarter: 12, human: [true, false], arcade: { flow: true, plays: true, guard: true, clock: 2 }, career: { team: 0, id: "me", chem: 60, trust: 60, tap: { heat: 100, left: 0 } } });
  const me = s.me()!, m = s.ents[me.man]!;
  for (const e of s.ents) [e.x, e.y] = e === me ? [x, y] : [e.side ? 3 : 47, 60 + e.i];
  [m.x, m.y] = [x, y - d];
  me.vx = me.vy = 0;
  s.ball.state = "held";
  s.ball.holder = me.i;
  if (on) s.takeOver();
  return { s, me, m };
}
beforeEach(() => void LIVE.add("sht"));
afterEach(() => LIVE.clear());

describe("From Anywhere", () => {
  const at = (on: boolean, y: number, d = 14, tp = 88) => { const { s, me } = spot("pure.sht", on, 25, y, d, tp); return s.peek(me); };
  it("from the logo he shoots as well as from a step behind the line, no better", () => {
    const line = at(false, 30.7), logo = at(true, 45);
    expect(at(false, 45).base).toBeLessThan(line.base - 0.2);
    expect(logo.base).toBeCloseTo(line.base, 5);
    expect(logo.three).toBe(true);
    // (The ball still flies the whole way.)
    expect(logo.dist).toBeCloseTo(39.75, 1);
  });
  it("changes nothing where a three is no harder, and nothing from behind half court", () => {
    expect(at(true, 29.5).base).toBe(at(false, 29.5).base);
    expect(at(true, 50).base).toBe(at(false, 50).base);
  });
  it("a hand in his face costs what it costs at the line, and somebody who can't shoot still can't", () => {
    const cost = (on: boolean, y: number) => at(on, y, 14).base - at(on, y, 2.5).base;
    expect(cost(true, 44)).toBeCloseTo(cost(false, 30.7), 5);
    expect(at(true, 44, 14, 55).base).toBeLessThan(at(true, 44, 14, 88).base - 0.08);
  });
  it("the floor out there is lit while his team has the ball, brighter once he stands in it with it", () => {
    const [near, out] = [spot("pure.sht", true, 25, 25, 6).s, spot("pure.sht", true, 25, 43, 6).s];
    expect(sights(near)).toEqual([{ k: "zone", r: 25.5, at: 0 }]);
    expect(sights(out)[0]).toMatchObject({ k: "zone", at: 37.75 });
    expect(sights(spot("pure.sht", false, 25, 43, 6).s)).toEqual([]);
    expect(sights(spot("sig.zone", true, 25, 43, 6).s)).toEqual([]);
  });
  it("the gold out there is as wide as a step behind the line, and a hand still makes it smaller", () => {
    const gold = (on: boolean, y: number, d = 14) => {
      const { s, me } = spot("pure.sht", on, 25, y, d);
      s.phase = "live";
      s.shootDown(0);
      for (let i = 0; i < 4 && !me.shot; i++) s.step();
      return me.shot!.gold!.n;
    };
    expect(gold(false, 45)).toBeLessThan(gold(false, 30.7));
    expect(gold(true, 45)).toBe(gold(false, 30.7));
    expect(gold(true, 45, 2)).toBeLessThan(gold(true, 45));
  });
  it("his man comes out to him, and only to him", () => {
    const gap = (on: boolean) => {
      const { s, me, m } = spot("pure.sht", on, 25, 43, 12);
      for (let i = 0; i < 90; i++) {
        [me.x, me.y, me.vx, me.vy] = [25, 43, 0, 0];
        s.step();
      }
      return Math.hypot(m.x - me.x, m.y - me.y);
    };
    expect(gap(false)).toBeGreaterThan(8);
    expect(gap(true)).toBeLessThan(6.6);
    const { s, m } = spot("pure.sht", true, 25, 43, 12);
    expect(comesOut(s, m)).toBe(false);
  });
});

describe("Automatic", () => {
  /** He makes one from each of these places before it comes on. */
  const after = (places: readonly [number, number][], x: number, y: number, on = true) => {
    const t = spot("sig.zone", false, x, y, 12);
    for (const [px, py] of places) ([t.me.x, t.me.y] = [px, py]), letsGo(t.s, t.me, "jumper"), wentIn(t.s, t.me, "jumper");
    [t.me.x, t.me.y] = [x, y];
    if (on) t.s.takeOver();
    return t;
  };
  it("every place he made one from lights up, the last three, and near an old one it is the same one", () => {
    const { s } = after([[5, 10], [25, 30], [26, 31], [44, 10], [10, 25]], 25, 20);
    expect(sights(s).map((q) => (q.k === "spot" ? [q.x, q.y, q.r] : q))).toEqual([[26, 31, SPOTS.r[1]], [44, 10, SPOTS.r[1]], [10, 25, SPOTS.r[1]]]);
    expect(sights(after([[5, 10]], 25, 20, false).s)).toEqual([]);
  });
  it("lay-ups light nothing, and a miss lights nothing", () => {
    const { s, me } = spot("sig.zone", true, 25, 12, 8);
    letsGo(s, me, "layup"), wentIn(s, me, "layup");
    letsGo(s, me, "jumper"), letsGo(s, me, "layup"), wentIn(s, me, "layup");
    expect(sights(s)).toEqual([]);
  });
  it("it is only there, only while it is on, and they stand closer to him there", () => {
    const [here, away, off] = [after([[25, 30]], 26, 31), after([[25, 30]], 25, 20), after([[25, 30]], 26, 31, false)];
    expect([here, away, off].map((t) => inSpot(t.s, t.me))).toEqual([true, false, false]);
    expect([here, away, off].map((t) => crowds(t.s, t.me))).toEqual([SPOTS.crowd, 1, 1]);
  });
  it("from there the edge goes in like the gold, and outside both he misses as anybody does", () => {
    const shoot = (lit: boolean, off: number) => {
      const t = after(lit ? [[25, 30]] : [[5, 8]], 25, 30);
      const m = t.s.ents[t.me.man]!;
      t.s.phase = "live";
      t.s.shootDown(0);
      for (let i = 0; i < 4 && !t.me.shot; i++) t.s.step();
      const h = t.me.shot, g = h?.gold;
      if (!h || !g) return null;
      const at = h.ideal + g.mid + g.n / 2 + off;
      for (let i = 0; i < 90 && t.me.shot && h.t < at; i++) ([m.x, m.y] = [3, 60]), t.s.step();
      t.s.shootUp(0);
      for (let i = 0; i < 6; i++) t.s.step();
      const r = [...t.s.events].reverse().find((e) => e.k === "release");
      return r?.k === "release" ? [r.gold ?? null, r.grade] : null;
    };
    for (const off of [0, 1, 2]) expect([shoot(false, off), shoot(true, off)]).toEqual([[false, "good"], [true, "perfect"]]);
    for (const off of [3, 6, 12]) expect([shoot(false, off), shoot(true, off)]).toEqual([[false, "late"], [false, "late"]]);
  });
});

describe("Tough Shot Maker", () => {
  /** His thumb goes down and stays there: how high he is, the gold and how much he is bothered, step by step; his man jumps with him, or stands far off. */
  function held(on: boolean, o: { jumps?: boolean; let?: (t: number, s: HoopSim) => boolean } = {}) {
    const { s, me, m } = spot("hot.sht", on, 25, 24, 14);
    s.phase = "live";
    s.shootDown(0);
    const all: { t: number; z: number; n: number; con: number; ideal: number }[] = [], legs = s.energy[0][me.ri]!;
    for (let i = 0; i < 120 && (me.shot?.rel ?? -1) < 0 && (me.shot || i < 4); i++) {
      if (o.jumps && me.shot) {
        [m.x, m.y] = [me.x, me.y - 3];
        if (me.shot.t === me.shot.lift) m.jump = 28;
      } else [m.x, m.y] = [3, 60];
      if (me.shot && o.let?.(me.shot.t - me.shot.ideal, s)) s.shootUp(0);
      s.step();
      if (me.shot && me.shot.rel < 0) all.push({ t: me.shot.t, z: me.z, n: me.shot.gold!.n, con: me.shot.gold!.con, ideal: me.shot.ideal });
    }
    const r = [...s.events].reverse().find((e) => e.k === "release");
    return { all, legs: legs - s.energy[0][me.ri]!, gold: r?.k === "release" ? r.gold : undefined };
  }
  it("held past the gold he stays up there and a second, smaller gold comes; without it he comes down", () => {
    const [off, on] = [held(false), held(true)];
    expect(on.all.at(-1)!.ideal - off.all.at(-1)!.ideal).toBe(HANG.steps);
    expect(on.all.length - off.all.length).toBe(HANG.steps);
    const [first, last] = [on.all[0]!, on.all.at(-1)!], top = Math.max(...on.all.map((q) => q.z));
    expect(last.n).toBeLessThan(first.n);
    // (As high as ever, no higher, and never a jerk.)
    expect(top).toBeCloseTo(Math.max(...off.all.map((q) => q.z)), 5);
    for (let i = 1; i < on.all.length; i++) expect(Math.abs(on.all[i]!.z - on.all[i - 1]!.z)).toBeLessThan(0.45);
    expect(on.legs).toBeGreaterThan(off.legs + HANG.legs * 0.9);
  });
  it("the man who jumped with him is on his way down by the second one", () => {
    const { all } = held(true, { jumps: true }), last = all.at(-1)!.ideal, at = (t: number) => all.find((q) => q.t === t)!.con;
    expect(at(last)).toBeLessThan(at(last - HANG.steps) - 0.1);
  });
  it("let go in the first gold nothing is different; in the second it goes in too; and held too long it doesn't", () => {
    const at = (on: boolean, q: number) => held(on, { let: (t, s) => (q < 10 ? t === q : (s.me()!.shot!.hung ?? 0) > 0 && t === q - 10) }).gold;
    expect([at(false, 0), at(true, 0)]).toEqual([true, true]);
    expect(at(true, 10)).toBe(true);
    expect(held(true).gold).toBe(false);
  });
});
