import { describe, expect, it } from "vitest";
import type { NAttrs } from "../types";
import { fineOf } from "./career";
import { bothWays, holdsOn, jams, stopped, thumbSays, yields } from "./rim";
import { HoopSim, type PPlayer } from "./sim";

const man = (tag: string, k: number): PPlayer => ({ id: `${tag}${k}`, n: `${tag} ${k}`, j: String(k), p: (["PG", "SG", "SF", "PF", "C"] as const)[k % 5]!, ht: 75 + (k % 5) * 2, wt: 205, a: Object.fromEntries("ins mid tp ft hnd pas orb drb pdf idf stl blk ath iq".split(" ").map((x) => [x, 76])) as unknown as NAttrs, td: { us: 60, t3: 50, rim: 50, fd: 50, to: 50, sh: 50 } as PPlayer["td"] });
const team = (tag: string) => Array.from({ length: 10 }, (_, k) => man(tag, k));
/** Somebody with these ratings, `y` from the baseline with a man `gap` in front of him: his own man, or (side 1) one of the league's. */
function spot(set: Record<string, number>, o: { ht?: number; y?: number; vy?: number; gap?: number; side?: 0 | 1; feel?: boolean } = {}) {
  const { ht = 79, y = 9.8, vy = 0, gap = 2, side = 0, feel = true } = o;
  const us = team("h");
  us[1] = { ...us[1]!, id: "me", cx: { f: { ...fineOf(us[1]!) }, ...(feel ? { feel: true as const } : {}) } };
  const s = new HoopSim({ seed: 3, off: [], teams: [us, team("a")], mode: "game", quarter: 12, human: [true, false], arcade: { flow: true, plays: true, stunts: true, clock: 2 }, career: { team: 0, id: "me", chem: 60, trust: 60 }, start: { q: 2, left: 600, score: [20, 20], fouls: [0, 0], off: side, pf: [[], []], energy: [[], []] } });
  const me = side ? s.ents.find((e) => e.team === 1)! : s.me()!;
  me.pl = { ...me.pl, ht, cx: { ...(me.pl.cx ?? {}), f: { ...fineOf(me.pl), ...set } } };
  for (const e of s.ents) [e.x, e.y] = e === me ? [25, y] : [e.side ? 3 : 47, 60 + e.i];
  [me.vx, me.vy] = [0, vy];
  const d = s.ents[me.man]!;
  [d.x, d.y] = [25, y - gap];
  s.ball.state = "held";
  s.ball.holder = me.i;
  return { s, me, d };
}
const dunks = (dnk: number, ht: number, gap: number) => {
  let n = 0;
  for (let k = 0; k < 200; k++) {
    const { s, me } = spot({ dnk }, { ht, y: 11.5, vy: -13, gap });
    s.trips = k;
    if (s.peek(me).kind === "dunk") n++;
  }
  return n / 200;
};

describe("close to the basket, both ways", () => {
  it("a covered close shot goes by the rating, and by the thumb still more", () => {
    const base = (cls: number, gap = 2) => { const { s, me } = spot({ cls }, { gap }); return s.peek(me).base; };
    const rating = base(90) - base(60);
    expect(rating).toBeGreaterThan(0.15);
    expect(rating).toBeLessThan(0.25);
    const { s, me } = spot({ cls: 75 });
    const r = s.peek(me);
    const says = (g: "perfect" | "early", err: number) => thumbSays(s, r, g, err, false, -0.6, 0)!;
    expect(says("perfect", 0) - says("early", -14)).toBeGreaterThan(rating);
    // And open ones are clearly better.
    expect(base(60, 9) - base(60)).toBeGreaterThan(0.2);
  });
  it("dunks grow with the rating: a small man now and then at 75, often at 85, and through somebody at 90", () => {
    const [a, b, c] = [dunks(75, 74, 14), dunks(85, 74, 14), dunks(90, 74, 4)];
    expect(a).toBeGreaterThan(0.15);
    expect(a).toBeLessThan(0.5);
    expect(b).toBeGreaterThan(0.65);
    expect(c).toBeGreaterThan(0.45);
    expect(dunks(75, 74, 4)).toBe(0);
    // Height counts, and asking twice gives the same.
    expect(dunks(75, 83, 4)).toBeGreaterThan(0.4);
    const { s, me } = spot({ dnk: 80 }, { y: 11.5, vy: -13, gap: 4 });
    expect(s.peek(me).kind).toBe(s.peek(me).kind);
    expect(jams(me, 0)).toBeGreaterThan(jams(me, 1));
  });
  it("strength: the stronger man isn't stopped, isn't moved, and keeps the ball", () => {
    const at = (str: number) => { const { s, me, d } = spot({ str }); return [stopped(s, me, d), yields(s, me, d), holdsOn(s, me, d)] as const; };
    const [weak, strong] = [at(60), at(90)];
    expect(weak[0] - strong[0]).toBeGreaterThan(0.25);
    expect(weak[1]).toBeGreaterThan(strong[1]);
    expect(weak[2] - strong[2]).toBeGreaterThan(0.3);
  });
  it("the league's men get the same, and a player made before all this plays in the game he knew", () => {
    // (The defense keys on him, so his shot is a little harder; what the rating is worth is the same.)
    const step = (side: 0 | 1) => { const at = (cls: number) => { const { s, me } = spot({ cls, pst: cls, dnk: 40 }, { side }); return s.peek(me).base; }; return at(90) - at(60); };
    expect(step(1)).toBeGreaterThan(0.1);
    expect(Math.abs(step(0) - step(1))).toBeLessThan(0.08);
    for (const str of [60, 90]) {
      const [mine, theirs] = [spot({ str }), spot({ str }, { side: 1 })];
      expect(stopped(theirs.s, theirs.me, theirs.d)).toBeCloseTo(stopped(mine.s, mine.me, mine.d), 1);
    }
    const old = spot({ str: 95 }, { feel: false });
    expect(bothWays(old.s)).toBe(false);
    expect([stopped(old.s, old.me, old.d), yields(old.s, old.me, old.d), holdsOn(old.s, old.me, old.d)]).toEqual([1, 0, 1]);
  });
});
