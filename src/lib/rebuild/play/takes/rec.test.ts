import { catchLook } from "../catch-look";
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { makeRng } from "@/lib/games/rng";
import { CareerSession } from "@/lib/career/nfl/engine/session";
import { doubleStep, recAsk } from "../../../../../scripts/film/rec-ask";
import { RULES, TAKE_LINE, takeOf } from ".";
import type { Ctx } from "./rule";
import { CATCH_CAP, NEEDS_CAP, OLD_ONES, REC, REC_IDS, TE_IDS } from "./rec";

/* eslint-disable @typescript-eslint/no-explicit-any */
const pack = JSON.parse(readFileSync("public/rebuild-data/nfl.v7.json", "utf8"));
/** Downs of one receiver with his takeover lit (or never), and what became of his fakes. */
function downs(take: string, lit: boolean, games = 40) {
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
    for (const [pos, ids] of [["WR", REC_IDS], ["TE", TE_IDS]] as const) for (const [id, what] of Object.entries(ids)) expect(takeOf(pos, id)).toBe(NEEDS_CAP.has(what) && (!CATCH_CAP.on || pos === "TE") ? OLD_ONES[what] : what);
    expect([takeOf("WR", "hot.jump"), takeOf("TE", "hot.jump")]).toEqual(["sideline", "backline"]);
    for (const id of Object.keys(REC_IDS)) expect(takeOf("QB", id)).toBeUndefined();
    for (const what of Object.values(REC_IDS)) expect(TAKE_LINE[what].length).toBeLessThan(105);
    for (const what of Object.values(REC_IDS)) expect(!!RULES[what].instead, what).toBe(what !== "gap");
  });
  it("Double Move: he bites more often than without it, not always, and who bit is left behind; it is instead of badges counted twice", () => {
    // (One he never taps lights by itself in the last quarter: those downs are not "without it".)
    const now = downs("hot.route", true), was = downs("hot.route", false).filter((x) => x.take === undefined), of = (a: typeof now, f: (x: (typeof now)[number]) => boolean) => a.filter((x) => x.faked && f(x)).length / a.filter((x) => x.faked).length;
    expect(now.every((x) => x.take === "double") && was.length > 100).toBe(true);
    expect(of(now, (x) => x.bit)).toBeGreaterThan(of(was, (x) => x.bit) + 0.1);
    expect(of(now, (x) => x.bit)).toBeLessThan(0.97);
    const room = (a: typeof now, bit: boolean) => mid(a.filter((x) => x.faked && x.bit === bit && x.room >= 0).map((x) => x.room));
    expect(room(now, true)).toBeGreaterThan(room(was, true) + 1);
    expect(now[0]!.perks).toEqual(was[0]!.perks);
  }, 60000);
  it("Make Them Miss: a spin at somebody is fresh every time and beats him if it is in time; at nobody it is a stumble, and his other moves are worth less", () => {
    const rule = RULES.spin, me = { id: "me", x: 20, y: 10 }, said: string[] = [];
    const at = (yards: number) => ({ me, sim: { t: 3, spinT: 0.2, takeMemo: {}, takeSaid: (w: string) => void said.push(w), ents: [{ side: "d", x: 20, y: 10 + yards, stun: 0 }] } }) as unknown as Ctx;
    const near = at(2), far = at(9);
    expect(rule.move!({ kind: "spin", tired: 3, wait: 0.5, worth: 0.3 }, near).worth).toBe(1);
    expect(rule.move!({ kind: "juke", tired: 0, wait: 0.5, worth: 1 }, near).worth).toBe(REC.spin.others);
    expect(rule.run!({ sp: 8, accel: 20 }, near).sp).toBeCloseTo(8 * REC.spin.free);
    expect(rule.move!({ kind: "spin", tired: 3, wait: 0.5, worth: 0.3 }, far).worth).toBe(0.3);
    expect(rule.run!({ sp: 8, accel: 20 }, far).sp).toBeCloseTo(8 * REC.spin.slow);
    expect(said).toEqual(["take:spin", "take:spin:none"]);
    const fits = (move: "spin" | "juke", timed: boolean) => rule.fits!(1, { move, how: "side", timed }, near);
    expect([fits("spin", true), fits("spin", false), fits("juke", true)]).toEqual([2, 1, 1]);
  });
  const catching = (over: object) => ({ me: { id: "me", x: 20 }, sim: { grabKind: 0, t: 1, takeMemo: {}, ents: [], takeSaid: () => undefined, ball: { air: null }, ...over } }) as unknown as Ctx, ball = { reach: 1.9, help: 0, jump: 0, depth: 8, pressed: null as number | null };
  it("Catch and Go: only with RUN, then nothing is lost, and with a man there it gets loose more", () => {
    const go = RULES.go, run = catching({ grabKind: 2 }), other = catching({ grabKind: 1 });
    expect([go.kept!(0.4, run), go.kept!(0.4, other)]).toEqual([1, 0.4]);
    expect(go.down!(0.3, run)).toBeLessThan(go.down!(0.3, other));
    expect(go.catching!({ ...ball, pressed: 2 }, run).jump).toBeLessThan(0);
    expect(go.catching!({ ...ball, pressed: 1 }, other).jump).toBe(0);
  });
  it("Sideline King: surer by the line and nowhere else, and there he gets nothing after it", () => {
    const king = RULES.sideline, by = catching({ ball: { air: { to: "me", x1: -0.8 } } }), mid = catching({ ball: { air: { to: "me", x1: 22 } } });
    expect(king.catching!(ball, by).jump).toBeGreaterThan(0.1);
    expect(king.catching!(ball, mid).jump).toBe(0);
    expect(king.kept!(0.8, by)).toBeLessThan(0.2);
    expect(king.kept!(0.8, mid)).toBe(0.8);
  });
  it("the catching ones: never sure, one man there or two, and each only in its own case", () => {
    const thrown = catching({ ball: { air: { to: "me", x1: 20, y1: 12 } } }), most = (what: "magnet" | "jump" | "above" | "sideline", men: number, pressed: number | null) => RULES[what].most!(0.7, { men, pressed }, thrown);
    for (const [a, b] of Object.values(REC.most)) expect(Math.max(a!, b!)).toBeLessThanOrEqual(0.82);
    expect([most("jump", 1, 1), most("jump", 1, 2), most("jump", 2, 1)]).toEqual([REC.most.jump[0], 0.7, REC.most.jump[1]]);
    const two = catching({ ball: { air: { to: "me", x1: 20, y1: 12 } }, ents: [1, 3].map((y) => ({ side: "d", stun: 0, x: 20, y: 12 + y })) }), over = (ctx: Ctx, pressed: number | null) => RULES.above.most!(0.7, { men: 2, pressed }, ctx);
    expect([over(thrown, 1), over(two, 1), over(two, null)]).toEqual([0.7, REC.most.above[1], 0.7]);
    expect(REC.most.jump[1]).toBeLessThan(0.7);
    expect([RULES.magnet.miss!(3, thrown), RULES.magnet.miss!(4, thrown), RULES.magnet.miss!(0.5, thrown)]).toEqual([REC.magnet.as, 4, 0.5]);
  });
  it("without the harder covered catches the three that win them are what they were; the others stay", () => {
    const was = CATCH_CAP.on, ids = ["main.hands", "main.jump", "pure.jump", "hot.route"];
    try {
      CATCH_CAP.on = false;
      expect(ids.map((id) => takeOf("WR", id))).toEqual(["magnetOld", "jumpOld", "aboveOld", "double"]);
      // (Nothing in them that changes a number, and the badges they always doubled stay on.)
      for (const what of Object.values(OLD_ONES)) expect([RULES[what!].instead, Object.keys(RULES[what!]).filter((k) => k !== "kept" && k !== "miss" && k !== "moment")]).toEqual([undefined, []]);
      CATCH_CAP.on = true;
      expect(ids.map((id) => takeOf("WR", id))).toEqual(["magnet", "jump", "above", "double"]);
      expect(ids.map((id) => takeOf("TE", id))).toEqual(["magnetOld", "jumpOld", "aboveOld", "double"]);
    } finally {
      CATCH_CAP.on = was;
    }
  });
  it("Back Line: from the 20 in and nowhere else", () => {
    const at = (los: number) => catching({ o: { los }, ball: { air: { to: "me", x1: 20, y1: 12 } } }), rule = RULES.backline;
    expect([rule.most!(0.7, { men: 1, pressed: 1 }, at(70)), rule.most!(0.7, { men: 1, pressed: 1 }, at(60))]).toEqual([REC.most.backline[0], 0.7]);
    expect([rule.miss!(2, at(90)), rule.miss!(2, at(60))]).toEqual([2 * REC.backline.reach, 2]);
  });
  it("with his feet at the line it is a toe catch, unless he has to dive; nobody else's changes", () => {
    const c = { dR: 0.4, contested: true, kind: "touch" as const, x: 25, y: 10, hands: 80 };
    expect([catchLook({ ...c, toes: true }), catchLook({ ...c, toes: true, dR: 2 }), catchLook(c)]).toEqual(["toe", "dive", "jump"]);
  });
  it("Mismatch: a linebacker turns late, a corner doesn't", () => {
    const at = (role: string) => { const him = { id: "d", side: "d", man: "me", role, x: 20, y: 12, vx: 0, vy: 6, beat: 0, bdx: 0, bdy: 0 }; return { him, ctx: { me: { id: "me", x: 20, y: 10 }, sim: { t: 1, takeMemo: {}, takeSaid: () => undefined, ents: [him] } } as unknown as Ctx }; };
    const lb = at("LB1"), cb = at("CB1");
    expect([RULES.flat.cut!(0.2, lb.ctx), lb.him.beat, RULES.flat.cut!(0.2, cb.ctx), cb.him.beat]).toEqual([0.2 + REC.flat.pays, REC.flat.late, 0.2, 0]);
  });
  it("House Call: faster only with nobody ahead", () => {
    const at = (y: number) => ({ me: { id: "me", x: 20, y: 30 }, sim: { t: 5, o: { los: 20 }, takeMemo: { ran: 3 }, takeSaid: () => undefined, ents: [{ side: "d", stun: 0, x: 22, y }] } }) as unknown as Ctx;
    expect([RULES.house.run!({ sp: 8, accel: 20 }, at(26)).sp, RULES.house.run!({ sp: 8, accel: 20 }, at(38)).sp]).toEqual([8 * REC.house.fast, 8]);
  });
});
