import { describe, expect, it } from "vitest";
import { act, newCareer, simGame } from "../../core";
import { OFFERS_NEW } from "../../prospect";
import { forceArcade } from "@/lib/rebuild/arcade";
import { choose, run, testKit } from "./testkit";
import type { CareerSave } from "../../contract";
import { OFFERS_NBA, scoutLine } from "./hs";
import type { HoopsWorld } from "./state";

const k = testKit();
const hsOf = (s: CareerSave) => (s.world as HoopsWorld).hs!;
const one = (s: CareerSave) => {
  const t = k.world.now(s.world, s.player).todos[0]!;
  return t.kind === "game" ? simGame(k, s, t.id).save : act(k, s, t.id, { ...(choose(k, s, t) ? { option: choose(k, s, t)! } : {}), ...(t.kind === "drill" ? { score: 65 } : {}) }).save;
};
const openStart = (seed: number, pos: "PG" | "SG" | "SF" | "PF" | "C" = "SG"): CareerSave => ({ ...newCareer(k, "nba", 0, { first: "Test", last: "Player", num: "7", town: "Morristown, TN", origin: "smalltown", build: k.engine.tables[pos]!.starters[0]!.build, look: { skin: "#8d5524", head: "oval", face: {}, hair: { style: "short", color: "#111111" }, beard: { style: "none", color: "#111111" }, shape: {}, tattoos: {} }, gear: {} }, 2025, seed, 0, true), storyMode: "off" });
const to = (s: CareerSave, games: number) => run(k, s, (x) => hsOf(x).games.filter((g) => g.res).length >= Math.min(games, hsOf(x).games.length));

describe("high school offers, basketball", () => {
  const open = (seed = 5) => openStart(seed);
  it("with the switch off nothing is new", () => {
    OFFERS_NBA.on = false; forceArcade(false);
    const s = to(open(), 5);
    expect(hsOf(s).offers.length).toBeLessThanOrEqual(14);
    expect(hsOf(s).pulled).toBeUndefined();
  });
  it("the board grows week by week, and every school's news has its reason", () => {
    OFFERS_NEW.on = OFFERS_NBA.on = true; forceArcade(true);
    let s = open();
    expect((s.world as HoopsWorld).origin).toBe("open");
    const counts: number[] = [];
    expect(hsOf(s).games.length).toBe(5);
    for (let i = 1; i <= 5; i++) (s = to(s, i)), counts.push(hsOf(s).offers.length);
    expect(counts.at(-1)!).toBeGreaterThanOrEqual(counts[0]!);
    expect(counts.at(-1)!).toBeLessThanOrEqual(28);
    expect((s.world as HoopsWorld).prospect?.nights.every((n) => n.did !== undefined)).toBe(true);
    OFFERS_NBA.on = false; forceArcade(false);
  });
  it("is played through to signing day", () => {
    OFFERS_NEW.on = OFFERS_NBA.on = true; forceArcade(true);
    let s = open(9);
    for (let i = 0; i < 80 && k.world.now(s.world, s.player).stage === "hs"; i++) s = one(s);
    expect(k.world.now(s.world, s.player).stage).toBe("college");
    OFFERS_NBA.on = false; forceArcade(false);
  });
  it("skip ahead sims every game left in one tap", () => {
    OFFERS_NEW.on = OFFERS_NBA.on = true; forceArcade(true);
    const s = open(11);
    expect(k.world.now(s.world, s.player).todos.map((t) => t.id)).toContain("skip");
    const out = act(k, s, "skip", { option: "season" }).save;
    expect(hsOf(out).games.every((g) => g.res)).toBe(true);
    expect((out.world as HoopsWorld).prospect?.nights.map((n) => n.sim)).toEqual([true, true, true, true, true]);
    expect((out.world as HoopsWorld).prospect?.id).toBeTruthy();
    OFFERS_NBA.on = false; forceArcade(false);
  });

  /** A career under way on the old rule, then opened with the new one. */
  const under = (seed: number, games: number) => {
    OFFERS_NBA.on = false; forceArcade(true);
    const s = to(open(seed), games);
    OFFERS_NEW.on = OFFERS_NBA.on = true;
    return s;
  };
  const opened = (s: CareerSave) => {
    const out: CareerSave = structuredClone(s);
    k.world.mend!(out.world, out.player);
    return out;
  };
  it("old saves in high school, unsigned: only ever up, and never judged twice", () => {
    for (const [seed, games] of [[3, 1], [4, 3], [5, 5], [8, 2]] as const) {
      const was = under(seed, games), a = opened(was), b = opened(a);
      expect(hsOf(a).rs).toBeGreaterThanOrEqual(hsOf(was).rs);
      for (const o of hsOf(was).offers) expect(hsOf(a).offers.map((x) => x.s)).toContain(o.s);
      expect(b.world).toEqual(a.world);
      expect((a.world as HoopsWorld).prospect?.nights.length ?? 0).toBe((was.world as HoopsWorld).prospect?.nights.length ?? 0);
      let s = a;
      for (let i = 0; i < 80 && k.world.now(s.world, s.player).stage === "hs"; i++) s = one(s);
      expect(k.world.now(s.world, s.player).stage).toBe("college");
      for (const o of hsOf(was).offers) expect(hsOf(s).offers.map((x) => x.s)).toContain(o.s);
    }
    OFFERS_NBA.on = false; forceArcade(false);
  });
  it("a full season under way on the old rule never comes down", () => {
    for (const seed of [3, 4, 5, 8]) {
      const full = (games: number) => {
        OFFERS_NBA.on = false; forceArcade(true);
        let s = open(seed);
        const hs = hsOf(s), w = s.world as HoopsWorld;
        hs.games = [0, 1, 2, 3, 4].map((i) => ({ ...hs.games[Math.min(i, hs.games.length - 1)]!, opp: `Town ${i}` }));
        delete w.short;
        s = to(s, games);
        OFFERS_NEW.on = OFFERS_NBA.on = true;
        return s;
      };
      for (const games of [2, 5]) {
        const was = full(games), a = opened(was);
        expect(hsOf(a).games.length).toBe(5);
        expect(hsOf(a).rs).toBeGreaterThanOrEqual(hsOf(was).rs);
        expect(opened(a).world).toEqual(a.world);
        let s = a;
        for (let i = 0; i < 80 && k.world.now(s.world, s.player).stage === "hs" && hsOf(s).games.some((g) => !g.res); i++) s = one(s);
        expect(hsOf(s).rs).toBeGreaterThanOrEqual(hsOf(was).rs);
        for (const o of hsOf(was).offers) expect(hsOf(s).offers.map((x) => x.s)).toContain(o.s);
      }
    }
    OFFERS_NBA.on = false; forceArcade(false);
  });
  it("old saves signed, in college and in the pros are left as they are", () => {
    OFFERS_NBA.on = false; forceArcade(true);
    const signed = run(k, open(6), (x) => hsOf(x)?.step === "signed");
    const college = run(k, signed, (x) => k.world.now(x.world, x.player).stage === "college");
    const pro = run(k, college, (x) => k.world.now(x.world, x.player).stage === "pro");
    OFFERS_NEW.on = OFFERS_NBA.on = true;
    for (const s of [signed, college, pro]) expect(opened(s).world).toEqual(s.world);
    OFFERS_NBA.on = false; forceArcade(false);
  });
});

it("the scouts name what counted", () => {
  expect(scoutLine("PF", { pts: 24, fgm: 9, fga: 16, reb: 22, ast: 1, stl: 1, blk: 2 }, true, false)).toBe("Scouts liked your 22 rebounds.");
  expect(scoutLine("PG", { pts: 6, fgm: 3, fga: 14, reb: 2, ast: 0 }, false, false)).toMatch(/^Scouts wanted more /);
});
