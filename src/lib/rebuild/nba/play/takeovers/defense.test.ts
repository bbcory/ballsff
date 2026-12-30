import { afterEach, describe, expect, it } from "vitest";
import type { NAttrs } from "../../types";
import { fineOf } from "../career";
import { HoopSim, type Ent, type PPlayer } from "../sim";
import { taking } from "../takeover";
import { anew, LIVE, mem, type OwnId, OWN } from "./base";
import { cutOff, deadBall, DEF, DEFENSE, driveLeft, holdsPost, reachMore, shotOver } from "./defense";

const man = (tag: string, k: number): PPlayer => ({ id: `${tag}${k}`, n: `${tag} ${k}`, j: String(k), p: (["PG", "SG", "SF", "PF", "C"] as const)[k % 5]!, ht: 75 + (k % 5) * 2, wt: 205, a: Object.fromEntries("ins mid tp ft hnd pas orb drb pdf idf stl blk ath iq".split(" ").map((x) => [x, 76])) as unknown as NAttrs, td: { us: 60, t3: 50, rim: 50, fd: 50, to: 50, sh: 50 } as PPlayer["td"] });
const team = (tag: string) => Array.from({ length: 10 }, (_, k) => man(tag, k));
function game(id: OwnId, rarity = 3, p: PPlayer["p"] = "SG") {
  LIVE.add(OWN[id].kind);
  const us = team("h");
  us[1] = { ...us[1]!, p, id: "me", cx: { f: fineOf(us[1]!), feel: true, kind: OWN[id].kind, sig: id, rare: rarity } };
  const s = new HoopSim({ seed: 3, off: [], teams: [us, team("a")], mode: "game", quarter: 4, human: [true, false], arcade: { flow: true, plays: true, clock: 2 }, career: { team: 0, id: "me", chem: 60, trust: 60, tap: { heat: 100, left: 0 } } });
  s.takeOver();
  const me = s.me()!;
  const h = s.ents.find((e) => e.side !== me.side)!;
  s.phase = "live";
  s.ball.state = "held";
  s.ball.holder = h.i;
  return { s, me, h };
}
const step = (s: HoopSim, me: Ent) => DEFENSE.step!(s, me, "sig.lockin" as OwnId);
afterEach(() => LIVE.clear());

describe("Lockdown", () => {
  it("cut off, he can't move or make a move; a pass or the time frees him", () => {
    const { s, me, h } = game("sig.lockin");
    cutOff(s, h, me);
    expect(deadBall(s, h)).toBe(true);
    const was = h.mv;
    s.doMove(h, 1, 0);
    expect(h.mv).toBe(was);
    h.tx = h.x + 9;
    step(s, me);
    expect(h.tx).toBe(h.x);
    s.ball.state = "pass";
    expect(deadBall(s, h)).toBe(false);
  });
  it("lasts longer the rarer it is, and is nobody else's", () => {
    const short = game("sig.lockin", 1);
    cutOff(short.s, short.h, short.me);
    short.s.n += DEF.dead[0];
    expect(deadBall(short.s, short.h)).toBe(false);
    const long = game("sig.lockin", 5);
    cutOff(long.s, long.h, long.me);
    long.s.n += DEF.dead[1] - 1;
    expect(deadBall(long.s, long.h)).toBe(true);
    const other = game("sig.lockin");
    cutOff(other.s, other.h, other.s.ents.find((e) => e.side === other.me.side && e !== other.me)!);
    expect(deadBall(other.s, other.h)).toBe(false);
  });
});

describe("Lockdown, the man who only starts to go", () => {
  it("a big man holds his ground: no drive or post gets through, and a shot over him at the rim is harder", () => {
    const { s, me, h } = game("sig.lockin", 3, "C");
    [me.x, me.y, h.x, h.y, h.tx, h.ty] = [25, 8, 25, 10, 25, 5];
    expect(driveLeft(s, h)).toBe(DEF.stuck);
    expect(holdsPost(s, h, me)).toBe(true);
    expect(shotOver(s, h)).toBeGreaterThanOrEqual(DEF.over[0]);
    expect(mem(s).mom?.e).toBe(h.i);
    // (The live rule is still there underneath.)
    expect(taking(s, me)).toBe("def");
    expect(anew(s, "sig.lockin")).toBe(false);
    h.ty = 20;
    expect(driveLeft(s, h)).toBe(1);
    const guard = game("sig.lockin");
    [guard.me.x, guard.me.y, guard.h.x, guard.h.y] = [25, 8, 25, 10];
    expect(shotOver(guard.s, guard.h)).toBe(0);
  });
  it("stops him for a guard, not for a big man", () => {
    for (const [p, stops] of [["SG", true], ["C", false]] as const) {
      const { s, me, h } = game("sig.lockin", 3, p);
      h.man = me.i;
      [me.x, me.y, h.x, h.y] = [25, 12, 25, 15];
      h.mv = 5;
      step(s, me);
      expect(deadBall(s, h)).toBe(stops);
    }
  });
});

describe("Rim Protector", () => {
  it("reaches further at the rim, not from outside, and only his", () => {
    const { s, me, h } = game("hot.def");
    [h.x, h.y] = [25, 8];
    expect(reachMore(s, me, h)).toBeGreaterThanOrEqual(DEF.reach[0]);
    [h.x, h.y] = [25, 30];
    expect(reachMore(s, me, h)).toBe(0);
    [h.x, h.y] = [25, 8];
    expect(reachMore(s, s.ents.find((e) => e.side === me.side && e !== me)!, h)).toBe(0);
  });
});

describe("Nightmare", () => {
  it("a reach that got nothing leaves him ready again", () => {
    const { s, me, h } = game("pure.def");
    me.man = h.i;
    h.man = me.i;
    me.stun = 26;
    me.rcd = 46;
    h.burst = 45;
    s.events.push({ k: "reach", n: s.n, e: me.i, ok: false, timed: false });
    DEFENSE.step!(s, me, "pure.def");
    expect(me.stun).toBe(DEF.stun);
    expect(me.rcd).toBeLessThan(DEF.again[0]);
    expect(h.burst).toBe(0);
  });
  it("one that got the ball is left alone", () => {
    const { s, me } = game("pure.def");
    me.rcd = 46;
    s.events.push({ k: "reach", n: s.n, e: me.i, ok: true, timed: true });
    DEFENSE.step!(s, me, "pure.def");
    expect(me.rcd).toBe(46);
  });
});
