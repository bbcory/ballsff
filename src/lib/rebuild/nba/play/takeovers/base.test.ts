import { afterEach, describe, expect, it } from "vitest";
import { SKILL } from "@/lib/career/nba/engine/slices";
import type { NAttrs } from "../../types";
import { fineOf } from "../career";
import { HoopSim, type PPlayer } from "../sim";
import { feeds, type Take, taking } from "../takeover";
import { sights } from ".";
import { LIVE, mem, own, OWN, type OwnId, rare } from "./base";

const man = (tag: string, k: number): PPlayer => ({ id: `${tag}${k}`, n: `${tag} ${k}`, j: String(k), p: (["PG", "SG", "SF", "PF", "C"] as const)[k % 5]!, ht: 75 + (k % 5) * 2, wt: 205, a: Object.fromEntries("ins mid tp ft hnd pas orb drb pdf idf stl blk ath iq".split(" ").map((x) => [x, 76])) as unknown as NAttrs, td: { us: 60, t3: 50, rim: 50, fd: 50, to: 50, sh: 50 } as PPlayer["td"] });
const team = (tag: string) => Array.from({ length: 10 }, (_, k) => man(tag, k));
function game(id: OwnId, o: { tap?: boolean; on?: boolean; also?: OwnId } = {}) {
  const us = team("h"), kind = OWN[id].kind, main = id.startsWith("sig.");
  us[1] = { ...us[1]!, id: "me", cx: { f: fineOf(us[1]!), feel: true, kind, sig: id, rare: 3, ...(main ? { b: { [id]: 3 } } : { hot: { ankle: 9, deadeye: 0.2, putback: 0.2 } }), ...(o.also ? { also: { sig: o.also, kind: OWN[o.also].kind, rare: 5 } } : {}) } };
  const s = new HoopSim({ seed: 3, off: [], teams: [us, team("a")], mode: "game", quarter: 4, human: [true, false], arcade: { flow: true, plays: true, clock: 2 }, career: { team: 0, id: "me", chem: 60, trust: 60, ...(o.tap === false ? {} : { tap: { heat: 100, left: 0 } }) } });
  if (o.on !== false && o.tap !== false) s.takeOver();
  return { s, me: s.me()! };
}
/** The game played by itself for a while: everything that came out of it. */
const played = (s: HoopSim) => {
  for (let i = 0; i < 60 * 90; i++) s.step();
  return JSON.stringify([s.score, s.n, s.ents.map((e) => [e.x, e.y]), s.ball.x, s.ball.y]);
};
afterEach(() => LIVE.clear());

describe("fifteen takeovers, each its own", () => {
  it("knows all fifteen by the ids and the names the builder has", () => {
    const names = SKILL.flatMap((q) => [q.main, q.alt!.main, q.alt!.pure].map((a) => [a.id, { name: a.name, kind: q.k }]));
    expect(OWN).toEqual(Object.fromEntries(names));
  });
  it("a kind that isn't ready works as it always did", () => {
    for (const id of Object.keys(OWN) as OwnId[]) {
      const { s, me } = game(id);
      expect(taking(s, me)).toBe(OWN[id].kind);
      expect(own(s, me)).toBeNull();
      if (id.startsWith("sig.")) expect(s.sig(me.pl, id as "sig.zone")).toBeGreaterThan(0);
      else expect(s.bx(me.pl, "ankle")).toBe(9);
    }
  });
  it("in a kind that is ready each is itself: nothing is left of what they shared, and teammates still look for a scorer", () => {
    for (const id of Object.keys(OWN) as OwnId[]) {
      const kind = OWN[id].kind;
      LIVE.add(kind);
      const { s, me } = game(id);
      expect(own(s, me)).toBe(id);
      expect(taking(s, me)).toBeNull();
      expect(s.sig(me.pl, id as "sig.zone")).toBe(0);
      expect(s.bx(me.pl, "ankle")).toBe(0);
      expect(feeds(s, me)).toBe((["fin", "sht", "ply"] as Take[]).includes(kind));
      expect(rare(me)).toBe(0.5);
      expect(Array.isArray(sights(s))).toBe(true);
      for (const e of s.ents) if (e !== me) expect(own(s, e)).toBeNull();
      expect(own(game(id, { on: false }).s, game(id, { on: false }).me)).toBeNull();
      LIVE.clear();
    }
  });
  it("where he doesn't turn it on himself, not one thing in a game is different", () => {
    const old = played(game("hot.ply", { tap: false }).s);
    for (const q of SKILL) LIVE.add(q.k as Take);
    expect(played(game("hot.ply", { tap: false }).s)).toBe(old);
  });
  it("somebody from an old career has his rarity where it always was", () => {
    LIVE.add("sht");
    const { s, me } = game("sig.zone");
    delete me.pl.cx!.rare;
    expect(own(s, me)).toBe("sig.zone");
    expect(rare(me)).toBe(0.5);
  });
  it("begins with nothing remembered, and the second one brings its own rarity", () => {
    LIVE.add("sht");
    const { s, me } = game("sig.zone", { also: "pure.sht" });
    mem(s).sht = [1];
    s.sigLeft = 1;
    (s as unknown as { sigBall: number }).sigBall = -5;
    s.step();
    expect(me.pl.cx!.sig).toBe("pure.sht");
    expect(rare(me)).toBe(1);
    s.sigHeat = 100;
    s.takeOver();
    expect(own(s, s.me())).toBe("pure.sht");
    expect(mem(s).sht).toBeUndefined();
  });
});
