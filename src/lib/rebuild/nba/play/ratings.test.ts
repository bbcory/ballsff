import { describe, expect, it } from "vitest";
import type { NAttrs } from "../types";
import { fineOf } from "./career";
import { boards, FEEL, leaves, nose, onTheMoney, tired } from "./ratings";
import { HoopSim, type PPlayer, type SimOptions } from "./sim";

const man = (tag: string, k: number, v: number): PPlayer => ({ id: `${tag}${k}`, n: `${tag} ${k}`, j: String(k), p: (["PG", "SG", "SF", "PF", "C"] as const)[k % 5]!, ht: 75 + (k % 5) * 2, wt: 205, a: { ins: v, mid: v, tp: v, ft: v, hnd: v, pas: v, orb: v, drb: v, idf: v, pdf: v, stl: v, blk: v, ath: v, iq: v } as NAttrs, td: { us: 50, t3: 50, rim: 50, fd: 45 } });
const team = (tag: string) => Array.from({ length: 10 }, (_, k) => man(tag, k, 78));
/** A long shift with his stamina at `sta`. */
function shift(sta: number, more: Partial<SimOptions> = {}, feel = true) {
  const us = team("h");
  us[1] = { ...us[1]!, id: "me", cx: { f: { ...fineOf(us[1]!), sta }, ...(feel ? { feel: true as const } : {}) } };
  return new HoopSim({ seed: 3, off: [], teams: [us, team("a")], mode: "game", quarter: 12, human: [true, false], arcade: { flow: true, clock: 2 }, career: { team: 0, id: "me", chem: 60, trust: 60 }, start: { q: 2, left: 12 * 60, score: [20, 20], fouls: [0, 0], off: 0, pf: [[], []], energy: [[], []] }, ...more });
}
const play = (s: HoopSim, left: number) => {
  while (s.phase !== "final" && s.gclock > left * 60 && s.me()) s.step();
  return s;
};

describe("stamina, in an arcade career", () => {
  it("late in a long shift a man who skipped it is spent and one who bought it is not", () => {
    const [poor, good] = [play(shift(68), 4 * 60), play(shift(88), 4 * 60)];
    expect(tired(poor, poor.me()!)).toBeGreaterThan(0.8);
    expect(tired(good, good.me()!)).toBeLessThan(0.35);
    // He is told, once.
    expect(poor.events.filter((e) => e.k === "tired").length).toBe(1);
    expect(good.events.some((e) => e.k === "tired")).toBe(false);
  });
  it("early on nobody notices anything", () => {
    const s = play(shift(68), 9 * 60);
    expect(tired(s, s.me()!)).toBeLessThan(0.35);
  });
  it("somebody made before it did anything never gets slower than an 80 would", () => {
    const [old, eighty] = [play(shift(40, {}, false), 4 * 60), play(shift(80), 4 * 60)];
    expect(old.energy[0][1]).toBeCloseTo(eighty.energy[0][1]!, 1);
    // And his good stamina, if he has it, is still his.
    expect(play(shift(95, {}, false), 6 * 60).energy[0][1]).toBeGreaterThan(play(shift(80), 6 * 60).energy[0][1]!);
  });
  it("is his alone, and the arcade career's alone", () => {
    const s = play(shift(40), 4 * 60);
    for (const e of s.ents) if (e !== s.me()) expect(tired(s, e)).toBe(0);
    const old = play(shift(40, { arcade: undefined as never }), 6 * 60);
    expect(tired(old, old.me()!)).toBe(0);
    expect(FEEL.tired.speed).toBeLessThan(0.15);
  });
});

/** One rating at 68 and at 88, everything else the same: what it is for, in a set-up anybody could stand in. */
const JOBS: { k: string; what: string; least: number; up: (v: number) => number }[] = [];
/** He is at (x, y) moving at (vx, vy); `d` = a man this far in front of him toward the basket (none when left out). */
function spot(k: string, v: number, x: number, y: number, vy: number, d?: number, ht = 79) {
  const us = team("h");
  const f = { ...fineOf(us[1]!) } as Record<string, number>;
  if (k in f) f[k] = v;
  // (Whether he goes up or lays it in is a question of its own: rim.test.ts.)
  if (k === "lay") f["dnk"] = 40;
  us[1] = { ...us[1]!, id: "me", ht, a: k in us[1]!.a ? { ...us[1]!.a, [k]: v } : us[1]!.a, cx: { f: f as never, feel: true } };
  const s = new HoopSim({ seed: 3, off: [], teams: [us, team("a")], mode: "game", quarter: 12, human: [true, false], arcade: { flow: true, plays: true, stunts: true, clock: 2 }, career: { team: 0, id: "me", chem: 60, trust: 60 } });
  const me = s.me()!;
  for (const e of s.ents) [e.x, e.y] = e === me ? [x, y] : [e.side ? 3 : 47, 60 + e.i];
  [me.vx, me.vy] = [0, vy];
  const m = s.ents[me.man]!;
  if (d !== undefined) [m.x, m.y] = [x, y - d];
  s.ball.state = "held";
  s.ball.holder = me.i;
  return { s, me, m };
}
const look = (k: string, x: number, y: number, vy: number, d?: number, ht?: number) => (v: number) => {
  const { s, me } = spot(k, v, x, y, vy, d, ht);
  return s.peek(me).base;
};
JOBS.push(
  { k: "lay", what: "a lay-up with a man home", least: 0.08, up: look("lay", 25, 12, -12, 3, 74) },
  { k: "cls", what: "standing close in", least: 0.08, up: look("cls", 25, 9.5, 0, 6, 74) },
  { k: "pst", what: "a man on his back at ten feet", least: 0.07, up: look("pst", 29, 14, 0, 2.6) },
  { k: "str", what: "going up through a body", least: 0.03, up: look("str", 25, 10, -8, 1.8, 74) },
  { k: "mid", what: "open at fifteen feet", least: 0.08, up: look("mid", 25, 20, 0) },
  { k: "tp", what: "an open three", least: 0.08, up: look("tp", 25, 30, 0) },
);
/** He guards the shooter: what the other man's look is worth, turned round so that more is better. */
const guards = (k: string, y: number, vy: number) => (v: number) => {
  const { s, me } = spot(k, v, 25, 60, 0);
  const o = s.ents[me.man]!;
  [me.side, o.side] = [1, 0];
  [o.x, o.y, o.vx, o.vy] = [25, y, 0, vy];
  [me.x, me.y] = [25, y - 3.4];
  s.ball.holder = o.i;
  return 1 - s.peek(o).base;
};
JOBS.push({ k: "idf", what: "his man at the rim", least: 0.08, up: guards("idf", 11, -8) }, { k: "pdf", what: "his man's three", least: 0.08, up: guards("pdf", 30, 0) });

describe("no rating does nothing (arcade career, 68 and 88)", () => {
  for (const j of JOBS)
    it(`${j.k}: ${j.what}`, () => {
      const [a, b] = [j.up(68), j.up(88)];
      expect(b - a, `${a.toFixed(3)} → ${b.toFixed(3)}`).toBeGreaterThanOrEqual(j.least);
    });
  it("his first step out of a move, his speed with the ball, his jump, his pass", () => {
    const go = (k: string, v: number) => {
      const { s, me } = spot(k, v, 25, 60, 0);
      s.stick(0, 0, -1);
      s.dribble(0, "burst", 1);
      for (let n = 0; n < 45; n++) s.step();
      return 60 - me.y;
    };
    for (const k of ["acc", "swb", "spd"]) expect(go(k, 88) - go(k, 68), k).toBeGreaterThan(0.8);
    const jump = (v: number) => {
      const { s, me } = spot("vrt", v, 25, 20, 0);
      let top = 0;
      me.jump = 28;
      s.ball.holder = s.side(0).find((e) => e !== me)!.i;
      for (let n = 0; n < 27; n++) s.step(), (top = Math.max(top, me.z));
      return top;
    };
    expect(jump(88) - jump(68)).toBeGreaterThan(0.6);
    const pass = (v: number) => {
      const { s, me } = spot("pac", v, 25, 40, 0);
      s.throwBall(me, s.side(0).find((e) => e !== me)!.i);
      return s.ball.pT;
    };
    expect(pass(68) - pass(88)).toBeGreaterThan(3);
    const late = (v: number) => {
      const { s, me } = spot("vsn", v, 25, 40, 0);
      const t = s.side(0).find((e) => e !== me)!;
      s.throwBall(me, t.i);
      return s.ents[t.man]!.late;
    };
    expect(late(88) - late(68)).toBeGreaterThan(8);
  });
  it("somebody made in the old builder shoots exactly as he did", () => {
    const old = (k: string, v: number, ht: number, d: number, y: number) => {
      const { s, me } = spot(k, v, 25, y, -12, d, ht);
      me.pl = { ...me.pl, cx: { f: me.pl.cx!.f } };
      return s.peek(me);
    };
    // He goes on dunking where he dunked.
    expect(old("dnk", 68, 81, 4, 11).kind).toBe("dunk");
    expect(spot("dnk", 60, 25, 11, -12, 4, 81).s.peek(spot("dnk", 60, 25, 11, -12, 4, 81).me).kind).toBe("layup");
  });
  it("a quick first step leaves his man further behind, and a man who sees the floor gets his teammates better shots", () => {
    const at = (k: string, v: number) => {
      const { s, me } = spot(k, v, 25, 30, 0, 3);
      return [leaves(s, me), onTheMoney(s, me)] as const;
    };
    expect(at("acc", 88)[0] - at("acc", 68)[0]).toBeGreaterThan(6);
    expect(at("vsn", 88)[1] - at("vsn", 68)[1]).toBeGreaterThan(0.1);
  });
  it("a better rebounder never gets worse at it, from 40 to 99, at either end", () => {
    for (const k of ["orb", "drb"] as const) {
      let last = -Infinity;
      for (let v = 40; v <= 99; v++) {
        const { s, me } = spot(k, v, 25, 12, 0);
        me.side = k === "orb" ? 0 : 1;
        // (What the fight for the ball gives him: sim.ts rebound.)
        const pull = me.pl.a[k] * 0.45 + boards(s, me);
        expect(pull, `${k} ${v}`).toBeGreaterThan(last);
        last = pull;
        expect(nose(s, me, v)).toBeGreaterThan(nose(s, me, v - 1));
      }
    }
  });
  it("and all of it is his alone: with no career, or without the arcade rules, a look is what it was", () => {
    const { s, me } = spot("lay", 88, 25, 12, -12, 3, 74);
    const mate = s.side(0).find((e) => e !== me)!;
    [mate.x, mate.y, mate.vx, mate.vy] = [me.x, me.y, me.vx, me.vy];
    const a = s.peek(mate).base;
    mate.pl = { ...mate.pl, cx: { f: { ...fineOf(mate.pl), lay: 40 } } };
    mate.pl = { ...mate.pl, cx: undefined as never };
    expect(s.peek(mate).base).toBeCloseTo(a);
  });
});
