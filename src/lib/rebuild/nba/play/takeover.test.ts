import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { NAttrs } from "../types";
import { fineOf } from "./career";
import { HoopSim, type PPlayer } from "./sim";
import { LIVE } from "./takeovers/base";
import { feeds, FULL, smothers, type Take, taking } from "./takeover";

const man = (tag: string, k: number): PPlayer => ({ id: `${tag}${k}`, n: `${tag} ${k}`, j: String(k), p: (["PG", "SG", "SF", "PF", "C"] as const)[k % 5]!, ht: 75 + (k % 5) * 2, wt: 205, a: Object.fromEntries("ins mid tp ft hnd pas orb drb pdf idf stl blk ath iq".split(" ").map((x) => [x, 76])) as unknown as NAttrs, td: { us: 60, t3: 50, rim: 50, fd: 50, to: 50, sh: 50 } as PPlayer["td"] });
const team = (tag: string) => Array.from({ length: 10 }, (_, k) => man(tag, k));
const SIG: Record<Take, string> = { fin: "sig.downhill", sht: "sig.zone", ply: "sig.maestro", def: "sig.lockin", reb: "sig.glass" };
/** He is alone with his man, `d` feet off him, with the takeover on or off. */
function spot(kind: Take, on: boolean, x: number, y: number, vy = 0, d?: number, tap = true) {
  const us = team("h");
  us[1] = { ...us[1]!, id: "me", cx: { f: { ...fineOf(us[1]!), dnk: 74, vrt: 74 }, feel: true, kind, sig: SIG[kind], b: { [SIG[kind]]: 1 } } };
  const s = new HoopSim({ seed: 3, off: [], teams: [us, team("a")], mode: "game", quarter: 12, human: [true, false], arcade: { flow: true, plays: true, clock: 2 }, career: { team: 0, id: "me", chem: 60, trust: 60, ...(tap ? { tap: { heat: 0, left: 0 } } : {}) } });
  const me = s.me()!;
  for (const e of s.ents) [e.x, e.y] = e === me ? [x, y] : [e.side ? 3 : 47, 60 + e.i];
  [me.vx, me.vy] = [0, vy];
  const m = s.ents[me.man]!;
  if (d !== undefined) [m.x, m.y] = [x, y - d];
  s.ball.state = "held";
  s.ball.holder = me.i;
  if (on) s.sigUntil = Number.MAX_SAFE_INTEGER;
  return { s, me, m };
}

// (The old way: what holds where the switch in takeovers/base.ts is off.)
const live = [...LIVE];
beforeAll(() => LIVE.clear());
afterAll(() => live.forEach((k) => LIVE.add(k)));

describe("a takeover at full power", () => {
  it("a finisher throws it down over somebody he would have laid it up on", () => {
    const [no, yes] = [false, true].map((on) => { const { s, me } = spot("fin", on, 25, 13, -12, 3); return s.peek(me); });
    expect(no!.kind).toBe("layup");
    expect(yes!.kind).toBe("dunk");
    expect(yes!.base - no!.base).toBeGreaterThan(0.25);
  });
  it("a shooter doesn't notice the hand in his face", () => {
    const [no, yes] = [false, true].map((on) => { const { s, me } = spot("sht", on, 25, 30.5, 0, 2); return s.peek(me).base; });
    expect(yes! - no!).toBeGreaterThan(0.2);
  });
  it("nobody picks off a playmaker's pass", () => {
    const risk = (on: boolean) => {
      const { s, me } = spot("ply", on, 25, 30);
      const to = s.ents.find((e) => e.side === 0 && e !== me)!;
      const d = s.ents.find((e) => e.side === 1)!;
      [to.x, to.y, d.x, d.y] = [40, 30, 34, 30];
      return s.passRisk(me, to).p;
    };
    expect(risk(false)).toBeGreaterThan(0.1);
    expect(risk(true)).toBe(0);
  });
  it("a stopper takes it out of everybody near him", () => {
    const off = (on: boolean, far: number) => {
      const { s, me } = spot("def", on, 25, 30);
      const h = s.ents.find((e) => e.side === 1)!;
      [h.x, h.y] = [25 + far, 30];
      return smothers(s, h);
    };
    expect(off(false, 3)).toBe(0);
    expect(off(true, 3)).toBe(FULL.def.make);
    expect(off(true, 20)).toBe(FULL.def.others);
  });
  it("gets him the ball when it is about scoring, and only then", () => {
    for (const k of ["fin", "sht", "ply", "def", "reb"] as const) {
      const { s, me } = spot(k, true, 25, 30);
      expect(taking(s, me)).toBe(k);
      expect(feeds(s, me)).toBe(k === "fin" || k === "sht" || k === "ply");
      for (const e of s.ents) if (e !== me) expect(taking(s, e)).toBeNull();
    }
  });
  it("is nothing of the kind while it is off, or where he doesn't turn it on himself", () => {
    expect(taking(spot("fin", false, 25, 30).s, spot("fin", false, 25, 30).me)).toBeNull();
    const { s, me } = spot("fin", true, 25, 30, 0, undefined, false);
    expect(taking(s, me)).toBeNull();
  });
});
