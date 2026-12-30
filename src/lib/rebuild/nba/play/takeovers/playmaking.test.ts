import { afterEach, beforeEach, describe, expect, it } from "vitest";
import type { NAttrs } from "../../types";
import { fineOf } from "../career";
import { HoopSim, type PPlayer } from "../sim";
import { sights } from ".";
import { LIVE } from "./base";
import { DIME } from "./playmaking";

const man = (tag: string, k: number): PPlayer => ({ id: `${tag}${k}`, n: `${tag} ${k}`, j: String(k), p: (["PG", "SG", "SF", "PF", "C"] as const)[k % 5]!, ht: 75 + (k % 5) * 2, wt: 205, a: Object.fromEntries("ins mid tp ft hnd pas orb drb pdf idf stl blk ath iq".split(" ").map((x) => [x, 76])) as unknown as NAttrs, td: { us: 60, t3: 50, rim: 50, fd: 50, to: 50, sh: 50 } as PPlayer["td"] });
type Move = Parameters<HoopSim["doMove"]>[3];
/** Out of `n` tries: how often his man is on the floor after these moves, one after the other. */
function floored(on: boolean, moves: readonly NonNullable<Move>[], n = 160, rareness = 5, again = false, gap = 3.6) {
  let k = 0;
  for (let t = 0; t < n; t++) {
    const team = (tag: string) => Array.from({ length: 10 }, (_, q) => man(tag, q)), us = team("h");
    us[1] = { ...us[1]!, id: "me", cx: { f: { ...fineOf(us[1]!), hnd: 88 }, feel: true, kind: "ply", sig: "hot.ply", rare: rareness } };
    const s = new HoopSim({ seed: 100 + t, off: [], teams: [us, team("a")], mode: "game", quarter: 12, human: [true, false], arcade: { flow: true, plays: true, clock: 2 }, career: { team: 0, id: "me", chem: 60, trust: 60, tap: { heat: 100, left: 0 } } });
    const me = s.me()!, m = s.ents[me.man]!;
    for (let i = 0; i < 40; i++) s.step();
    s.ball.state = "held";
    s.ball.holder = me.i;
    s.phase = "live";
    if (on) s.takeOver();
    if (again) s.arc!.lately.fell.set(m.pl.id, s.n);
    [me.x, me.y, me.vx, me.vy, me.cd, me.mv, me.act] = [25, 32, 0, 0, 0, 0, "idle"];
    let down = false;
    moves.forEach((mv, q) => {
      [m.x, m.y] = [me.x, me.y - gap];
      m.stun = 0;
      me.cd = me.mv = 0;
      me.since2 = q ? 40 : 200;
      s.doMove(me, q % 2 ? -1 : 1, -0.3, mv);
      down ||= !!m.down && s.events.some((e) => e.k === "down" && e.e === m.i && e.how === "ankles");
    });
    if (down) k++;
  }
  return k / n;
}
beforeEach(() => void LIVE.add("ply"));
afterEach(() => LIVE.clear());

describe("Ankle Breaker", () => {
  it.runIf(!!process.env["OUT"])("numbers", async () => {
    const m = ["cross", "between"] as const;
    (await import("node:fs")).writeFileSync(process.env["OUT"]!, JSON.stringify({ off: floored(false, m, 400), bronze: floored(true, m, 400, 1), legend: floored(true, m, 400, 5), step: floored(true, m, 400, 5, false, 5) }));
  });
  it("two different moves in a row put him down far more often than usual, and never for sure", () => {
    const [off, on] = [floored(false, ["cross", "between"]), floored(true, ["cross", "between"])];
    expect(off).toBeLessThan(0.3);
    expect(on).toBeGreaterThan(off + 0.12);
    expect(on).toBeLessThan(0.5);
  });
  it("one move, or the same one twice, gets no help", () => {
    expect(floored(true, ["cross"])).toBe(floored(false, ["cross"]));
    expect(floored(true, ["cross", "cross"])).toBe(floored(false, ["cross", "cross"]));
  });
  it("a man who gives him a step keeps his feet as he always did", () => {
    const m = ["cross", "between"] as const;
    expect(floored(true, m, 160, 5, false, 5)).toBe(floored(false, m, 160, 5, false, 5));
  });
  it("somebody who has just been down is careful", () => {
    expect(floored(true, ["cross", "between"], 160, 5, true)).toBe(0);
  });
  it("a rarer one does it more often", () => {
    expect(floored(true, ["cross", "between"], 300, 5)).toBeGreaterThan(floored(true, ["cross", "between"], 300, 1));
  });
});

describe("Dime Time", () => {
  /** He has it out top; a teammate stands `r` feet off the rim with a man on him; somebody `tall` waits at the rim. */
  function top(on: boolean, o: { r?: number; ht?: number; ath?: number; tall?: number; y?: number; seed?: number } = {}) {
    const team = (tag: string) => Array.from({ length: 10 }, (_, q) => man(tag, q)), [us, them] = [team("h"), team("a")];
    us[1] = { ...us[1]!, id: "me", cx: { f: fineOf(us[1]!), feel: true, kind: "ply", sig: "sig.maestro", rare: 5 } };
    us[4] = { ...us[4]!, ht: o.ht ?? 82, a: { ...us[4]!.a, ath: o.ath ?? 86 } };
    if (o.tall) them[3] = { ...them[3]!, ht: o.tall };
    const s = new HoopSim({ seed: o.seed ?? 5, off: [], teams: [us, them], mode: "game", quarter: 12, human: [true, false], arcade: { flow: true, plays: true, guard: true, clock: 2 }, career: { team: 0, id: "me", chem: 60, trust: 60, tap: { heat: 100, left: 0 } } });
    const me = s.me()!, big = s.ents.find((e) => e.side === 0 && e.pl.id === "h4")!;
    s.ents.forEach((e) => ([e.x, e.y, e.vx, e.vy] = [e.side ? 3 : 47, 40, 0, 0]));
    [me.x, me.y, big.x, big.y] = [25, o.y ?? 30, 25, 5.25 + (o.r ?? 7)];
    const m = s.ents[big.man]!;
    [m.x, m.y] = [25, big.y - 1.5];
    const w = s.ents.find((e) => e.pl.id === "a3")!;
    if (o.tall) [w.x, w.y] = [26, 7];
    s.phase = "live";
    s.ball.state = "held";
    s.ball.holder = me.i;
    if (on) s.takeOver();
    return { s, me, big };
  }
  const lobbed = (on: boolean, o: Parameters<typeof top>[1] = {}) => { const { s, me, big } = top(on, o); s.throwBall(me, big.i); return s.ball.state === "pass" && s.ball.lob; };
  it("up to a man with somebody on him, who isn't cutting: only with it on", () => {
    expect([lobbed(false), lobbed(true)]).toEqual([false, true]);
  });
  it("not to somebody far out, not to a small man, not from right under the rim", () => {
    expect([lobbed(true, { r: 16 }), lobbed(true, { ht: 72, ath: 55 }), lobbed(true, { y: 11 })]).toEqual([false, false, false]);
  });
  it("the taller the man at the rim, the more often he gets a hand on it", () => {
    const taken = (tall: number) => { let k = 0; for (let i = 0; i < 200; i++) { const { s, me, big } = top(true, { tall, seed: 50 + i, ht: 80 }); s.throwBall(me, big.i); if (s.ball.pick >= 0) k++; } return k / 200; };
    const [small, seven] = [taken(76), taken(88)];
    expect(seven).toBeGreaterThan(small + 0.1);
    expect(seven).toBeLessThan(DIME.most + 0.08);
  });
  it("whoever he can throw it up to lifts his hand", () => {
    const { s, big } = top(true);
    expect(sights(s)).toEqual([{ k: "man", e: big.i, how: "hand" }]);
    expect(sights(top(false).s)).toEqual([]);
  });
});

describe("Everybody Eats", () => {
  /** He has it out top, a shooter stands in the corner with his man `gap` feet off him. */
  function corner(on: boolean, gap: number, tp = 86, back = false) {
    const team = (tag: string) => Array.from({ length: 10 }, (_, q) => man(tag, q)), us = team("h");
    us[1] = { ...us[1]!, id: "me", cx: { f: fineOf(us[1]!), feel: true, kind: "ply", sig: "pure.ply", rare: 5 } };
    us[2] = { ...us[2]!, a: { ...us[2]!.a, tp } };
    const s = new HoopSim({ seed: 5, off: [], teams: [us, team("a")], mode: "game", quarter: 12, human: [true, false], arcade: { flow: true, plays: true, guard: true, clock: 2 }, career: { team: 0, id: "me", chem: 60, trust: 60, tap: { heat: 100, left: 0 } } });
    const me = s.me()!, t = s.ents.find((e) => e.side === 0 && e.pl.id === "h2")!, m = s.ents[t.man]!;
    s.ents.forEach((e) => ([e.x, e.y, e.vx, e.vy] = [e.side ? 48 : 40, 44, 0, 0]));
    [me.x, me.y, t.x, t.y, m.x, m.y] = [25, 32, 3, 8, 3 + gap, 8];
    s.phase = "live";
    s.ball.state = "held";
    s.ball.holder = me.i;
    if (on) s.takeOver();
    const lit = sights(s).some((q) => q.k === "man" && q.e === t.i && q.how === "glow");
    s.throwBall(me, t.i);
    let up = -1;
    for (let i = 0; i < 80 && up < 0; i++) {
      [t.x, t.y, t.vx, t.vy] = [3, 8, 0, 0];
      [m.x, m.y] = [back && i > 5 ? 4.5 : 3 + gap, 8];
      s.step();
      const got = s.events.find((e) => e.k === "catch" && e.e === t.i);
      if (got && s.n - got.n <= 1) up = t.act === "shoot" ? 1 : 0;
    }
    return { lit, up };
  }
  it("the free man glows and shoots as he catches it, only with it on", () => {
    expect(corner(true, 16)).toEqual({ lit: true, up: 1 });
    expect(corner(false, 16)).toEqual({ lit: false, up: 0 });
  });
  it("a man who is covered doesn't, nor somebody who can't shoot from there, nor when his man gets back in time", () => {
    expect(corner(true, 3)).toEqual({ lit: false, up: 0 });
    expect(corner(true, 16, 35).lit).toBe(false);
    expect(corner(true, 16, 86, true)).toEqual({ lit: true, up: 0 });
  });
});
