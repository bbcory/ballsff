import { afterEach, beforeEach, describe, expect, it } from "vitest";
import type { NAttrs } from "../../types";
import { fineOf } from "../career";
import { HoopSim, type PPlayer } from "../sim";
import { sights } from ".";
import { LIVE, OWN, type OwnId } from "./base";
import { comesOut } from "./shooting";

const man = (tag: string, k: number): PPlayer => ({ id: `${tag}${k}`, n: `${tag} ${k}`, j: String(k), p: (["PG", "SG", "SF", "PF", "C"] as const)[k % 5]!, ht: 75 + (k % 5) * 2, wt: 205, a: Object.fromEntries("ins mid tp ft hnd pas orb drb pdf idf stl blk ath iq".split(" ").map((x) => [x, 76])) as unknown as NAttrs, td: { us: 60, t3: 50, rim: 50, fd: 50, to: 50, sh: 50 } as PPlayer["td"] });
/** He has the ball at (x, y), his man `d` feet in front of him; his takeover on or off. */
function spot(id: OwnId, on: boolean, x: number, y: number, d: number, tp = 88) {
  const team = (tag: string) => Array.from({ length: 10 }, (_, k) => man(tag, k)), us = team("h");
  us[1] = { ...us[1]!, a: { ...us[1]!.a, tp }, id: "me", cx: { f: fineOf(us[1]!), feel: true, kind: OWN[id].kind, sig: id, rare: 5 } };
  const s = new HoopSim({ seed: 3, off: [], teams: [us, team("a")], mode: "game", quarter: 12, human: [true, false], arcade: { flow: true, plays: true, clock: 2 }, career: { team: 0, id: "me", chem: 60, trust: 60, tap: { heat: 100, left: 0 } } });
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
