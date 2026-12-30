import { afterEach, beforeEach, describe, expect, it } from "vitest";
import type { NAttrs } from "../../types";
import { fineOf } from "../career";
import { HoopSim, type PPlayer } from "../sim";
import { sights } from ".";
import { LIVE, type OwnId } from "./base";
import { rockLine } from "./finishing";

const man = (tag: string, k: number): PPlayer => ({ id: `${tag}${k}`, n: `${tag} ${k}`, j: String(k), p: (["PG", "SG", "SF", "PF", "C"] as const)[k % 5]!, ht: 75 + (k % 5) * 2, wt: 205, a: Object.fromEntries("ins mid tp ft hnd pas orb drb pdf idf stl blk ath iq".split(" ").map((x) => [x, 76])) as unknown as NAttrs, td: { us: 60, t3: 50, rim: 50, fd: 50, to: 50, sh: 50 } as PPlayer["td"] });
/** He has it at (x, y), everybody else is far away; his takeover on or off. */
function at(id: OwnId, on: boolean, x: number, y: number, f: { dnk?: number; vrt?: number; str?: number } = {}, seed = 3) {
  const team = (tag: string) => Array.from({ length: 10 }, (_, q) => man(tag, q)), us = team("h");
  us[1] = { ...us[1]!, id: "me", cx: { f: { ...fineOf(us[1]!), ...f }, feel: true, kind: "fin", sig: id, rare: 5 } };
  const s = new HoopSim({ seed, off: [], teams: [us, team("a")], mode: "game", quarter: 12, human: [true, false], arcade: { flow: true, plays: true, guard: true, clock: 2 }, career: { team: 0, id: "me", chem: 60, trust: 60, tap: { heat: 100, left: 0 } } });
  const me = s.me()!, m = s.ents[me.man]!;
  for (const e of s.ents) [e.x, e.y, e.vx, e.vy] = [e.side ? 3 : 47, 44, 0, 0];
  [me.x, me.y] = [x, y];
  s.phase = "live";
  s.ball.state = "held";
  s.ball.holder = me.i;
  if (on) s.takeOver();
  return { s, me, m };
}
beforeEach(() => void LIVE.add("fin"));
afterEach(() => LIVE.clear());

describe("Downhill Attack", () => {
  /** On the run, a crossover, then straight at the rim: how fast he is a third of a second after the move is over. */
  const after = (on: boolean, pace: number) => {
    const { s, me } = at("sig.downhill", on, 25, 40);
    [me.vx, me.vy] = [0, -pace];
    s.doMove(me, 1, 0, "cross");
    for (let i = 0; i < 60 && me.mv > 0; i++) s.stick(0, 0, -1), s.step();
    let least = 99;
    for (let i = 0; i < 10; i++) s.stick(0, 0, -1), s.step(), (least = i > 4 ? Math.min(least, -me.vy) : least);
    return least;
  };
  it("he comes out of a move with the speed he had, and no faster than he runs", () => {
    const [off, on] = [after(false, 15), after(true, 15)];
    expect(on).toBeGreaterThan(off + 1);
    expect(on).toBeLessThan(24);
  });
  it("standing before it, he gets nothing", () => {
    expect(after(true, 0)).toBeCloseTo(after(false, 0), 5);
  });
});

describe("Rim Rocker", () => {
  const read = (on: boolean, r: number, f = { dnk: 90, vrt: 88 }, speed = 14) => { const t = at("hot.fin", on, 25, 5.25 + r, f); [t.me.vx, t.me.vy] = [0, -speed]; return { ...t, kind: t.s.peek(t.me).kind }; };
  it("on the run over his line he throws it down, from further out than he ever could", () => {
    const line = rockLine(read(true, 10).me);
    expect(line).toBeGreaterThan(13);
    expect([read(true, line - 0.3).kind, read(true, line + 0.6).kind]).not.toEqual(["dunk", "dunk"]);
    expect(read(true, line - 0.3).kind).toBe("dunk");
  });
  it("the better he dunks and jumps the further out it lies, and somebody who can't dunk has none", () => {
    const l = (dnk: number, vrt: number) => rockLine(at("hot.fin", true, 25, 20, { dnk, vrt }).me);
    expect(l(95, 92)).toBeGreaterThan(l(78, 80) + 2);
    expect(l(60, 90)).toBe(0);
    expect(sights(at("hot.fin", true, 25, 20, { dnk: 60 }).s)).toEqual([]);
  });
  it("walking up to it is no dunk", () => {
    expect(read(true, 12, { dnk: 90, vrt: 88 }, 4).kind).not.toBe("dunk");
  });
});

describe("Through Contact", () => {
  /** Out of `n`: how often his man is knocked off as he goes up with his thumb into him (or away from him). */
  const won = (on: boolean, o: { into?: boolean; planted?: boolean; str?: number } = {}, n = 120) => {
    let k = 0;
    for (let i = 0; i < n; i++) {
      const { s, me, m } = at("pure.fin", on, 25, 10, { str: o.str ?? 80 }, 40 + i);
      [m.x, m.y, m.still] = [25, 7.5, o.planted ? 60 : 0];
      [me.vx, me.vy] = [0, -5];
      s.stick(0, 0, o.into === false ? 1 : -1);
      s.gather(me, false);
      if (m.stun >= 20) k++;
    }
    return k / n;
  };
  it("thumb into him: he bounces off, often, not always, and the stronger the more often", () => {
    expect(won(false)).toBe(0);
    const [weak, strong] = [won(true, { str: 55 }), won(true, { str: 95 })];
    expect(strong).toBeGreaterThan(weak + 0.15);
    expect(strong).toBeLessThan(0.95);
  });
  it("no thumb into him, no help; and nobody moves a man who is planted", () => {
    expect([won(true, { into: false }), won(true, { planted: true })]).toEqual([0, 0]);
  });
});
