import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { makeRng } from "@/lib/games/rng";
import { CareerSession } from "@/lib/career/nfl/engine/session";
import { doubleStep, recAsk } from "../../../../../scripts/film/rec-ask";
import { RULES, takeOf } from ".";
import { REC_IDS } from "./rec";

/* eslint-disable @typescript-eslint/no-explicit-any */
const pack = JSON.parse(readFileSync("public/rebuild-data/nfl.v7.json", "utf8"));
/** Downs of one receiver with his takeover lit (or never), and what became of his fakes. */
function downs(take: string, lit: boolean, games = 6) {
  const all: { take: unknown; faked: boolean; bit: boolean; paid: boolean; room: number; perks: unknown }[] = [];
  for (let g = 1; g <= games; g++) {
    const s = new CareerSession(recAsk(pack, "WR", g, take), { rotate: true }) as any;
    s.arcade = [0, 0];
    for (let b = s.next(), k = 0; b && k < 40; b = s.next(), k++) {
      if (lit) ([s.heat, s.hotLeft] = [1, 0]), s.takeOver() && (b = s.beat);
      const d = b.down, sim = d.sim, w = { faked: -9, bit: false, paid: false }, rng = makeRng(g * 100 + k), say = sim.say.bind(sim), man = sim.ents.find((e: any) => e.man === "me-1");
      let cut = -9, room = -1;
      sim.say = (...e: string[]) => {
        for (const x of e) {
          if (x.startsWith("lean:me-1")) w.bit = true;
          if (x.startsWith("take:double")) w.paid = true;
          if (/^cut:(perfect|good|none)/.test(x) && w.faked > 0 && sim.t - w.faked > 0.3 && cut < 0) cut = sim.t;
        }
        say(...e);
      };
      for (let i = 0; i < 2400 && !sim.result; i++) {
        if (sim.phase === "pre" && i > 5) sim.snap();
        doubleStep(d, rng, w);
        d.step();
        if (cut > 0 && room < 0 && sim.t - cut > 0.8) room = Math.hypot(man.x - d.me.x, man.y - d.me.y);
      }
      all.push({ take: sim.o.take?.what, faked: w.faked > 0, bit: w.bit, paid: w.paid, room, perks: sim.o.perks?.["me-1"] });
      s.done(d.report());
    }
  }
  return all;
}
const mid = (a: number[]) => a.sort((x, y) => x - y)[a.length >> 1]!;

describe("a receiver's takeovers", () => {
  it("are the receiver's and the tight end's, by the ids old careers have", () => {
    for (const [id, what] of Object.entries(REC_IDS)) for (const pos of ["WR", "TE"]) expect(takeOf(pos, id)).toBe(what);
    for (const id of Object.keys(REC_IDS)) expect(takeOf("QB", id)).toBeUndefined();
    for (const what of Object.values(REC_IDS)) expect(RULES[what].instead).toBe(true);
  });
  it("Double Move: he bites more often than without it, not always, and who bit is left behind; it is instead of badges counted twice", () => {
    const now = downs("hot.route", true), was = downs("hot.route", false), of = (a: typeof now, f: (x: (typeof now)[number]) => boolean) => a.filter((x) => x.faked && f(x)).length / a.filter((x) => x.faked).length;
    expect(now.every((x) => x.take === "double") && was.every((x) => x.take === undefined)).toBe(true);
    expect(of(now, (x) => x.bit)).toBeGreaterThan(of(was, (x) => x.bit) + 0.1);
    expect(of(now, (x) => x.bit)).toBeLessThan(0.97);
    const room = (a: typeof now, bit: boolean) => mid(a.filter((x) => x.faked && x.bit === bit && x.room >= 0).map((x) => x.room));
    expect(room(now, true)).toBeGreaterThan(room(was, true) + 1);
    expect(now[0]!.perks).toEqual(was[0]!.perks);
  }, 60000);
});
