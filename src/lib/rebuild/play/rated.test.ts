import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { makeRng } from "@/lib/games/rng";
import { autoDepth, lineupFrom } from "../depth";
import type { RebuildPack } from "../pack";
import { newSave, rosterOf } from "../season";
import type { AttrKey, Player } from "../types";
import { ALL_PLAYS } from "./design";
import { blankBuild } from "@/lib/career/math";
import type { CareerPlayer } from "@/lib/career/contract";
import { keenOf } from "@/lib/career/nfl/engine/keen";
import { CareerSession } from "@/lib/career/nfl/engine/session";
import { tables } from "@/lib/career/nfl/engine/tables";
import { BAT, CARRY, CHASE, COVER, FEET, HANDS, HOLD, KEYED, PASS, RATED, RESPECT, ROUTE, RUSH, SHADOWED, STACKED, TACKLE } from "./rated";
import { laneAfter, laneHold } from "./sight";
import { botStep, PlaySim, type PlayResult } from "./sim";

const save = newSave(JSON.parse(readFileSync("public/rebuild-data/nfl.v7.json", "utf8")) as RebuildPack, 6, 0, 3);
const L = [6, 20, 11].map((t) => lineupFrom(autoDepth(rosterOf(save, t)), rosterOf(save, t)));
const KEYS: AttrKey[] = ["spd", "acc", "agi", "str", "awr", "pur", "prp", "prf", "rsh", "tak", "zon", "bsk", "vis", "elu", "pow", "yac", "bsc", "cth", "cit", "rte", "pbk", "rbk", "rel", "tup", "tor", "ths", "thm", "thd", "prs", "man", "bli"];
const at = (v: number): Player => ({ ...L[0]!.QB, ovr: v, a: Object.fromEntries(KEYS.map((k) => [k, v])) }) as Player;

describe("career ratings in the arcade game", () => {
  it("add nothing at 60 or under, and grow from there", () => {
    for (const f of [RUSH.drive, RUSH.bull, RUSH.past, RUSH.shed, RUSH.forgive, RUSH.again, RUSH.burst, RUSH.jump, RUSH.fix, CHASE, TACKLE.again, TACKLE.reach, TACKLE.stop, BAT.odds, RESPECT.pass, RESPECT.run, CARRY.first, CARRY.shake, CARRY.truck, CARRY.through, CARRY.fall, CARRY.arms, CARRY.burst, CARRY.next, CARRY.string, CARRY.sees, CARRY.fix, COVER.jam, COVER.stays, COVER.back, COVER.sooner, COVER.close, COVER.sees, COVER.match, COVER.range, COVER.arms, COVER.swat, COVER.pick, COVER.sheds, COVER.jars, (p: Player) => COVER.chases(p, true), (p: Player) => COVER.chases(p, false), COVER.blitz, COVER.past, PASS.calm, PASS.steady, PASS.move, PASS.moveSoft, PASS.shrug, PASS.slip, PASS.feet, PASS.saved, PASS.known, PASS.rushed, ...[5, 15, 25].flatMap((y) => [(p: Player) => PASS.true(p, y), (p: Player) => PASS.soft(p, y)]), CARRY.turns, FEET.release, FEET.off, FEET.out, FEET.keep, SHADOWED.cut, SHADOWED.ball, SHADOWED.after, CARRY.loose, (p: Player) => HOLD.flat(p, true), (p: Player) => HOLD.flat(p, false), CARRY.turn, CARRY.keeps, HANDS.hard, HANDS.crowd, ROUTE, HOLD.pass, HOLD.run, KEYED, STACKED]) {
      expect([f(at(45)), f(at(60))]).toEqual([0, 0]);
      expect(f(at(88))).toBeGreaterThan(f(at(68)));
      expect(f(at(68))).toBeGreaterThan(0);
    }
    expect(laneHold(60)).toBe(0);
    expect(laneAfter(60)).toBe(Infinity);
    expect(laneAfter(88)).toBeLessThan(laneAfter(68));
  });
  it("count only for the man named, and only in the arcade game: every other down is exactly the one it was", () => {
    const play = (p: number, more: object) => {
      const sim = new PlaySim({ off: L[p % 3]!, def: L[(p + 1) % 3]!, play: ALL_PLAYS[(p * 7) % ALL_PLAYS.length]!, look: p % 2 ? "zone" : "man", los: 30, rng: makeRng(p), ...more });
      sim.snap();
      for (let i = 0; i < 1500 && !sim.result; i++) (botStep(sim), sim.step());
      return JSON.stringify([sim.result, sim.ents.map((e) => [e.x, e.y])]);
    };
    for (let p = 0; p < 24; p++) {
      for (const me of [L[(p + 1) % 3]!.EDGE[0]!.id, L[p % 3]!.RB[0]!.id, L[p % 3]!.QB.id, L[(p + 1) % 3]!.LB[0]!.id, L[(p + 1) % 3]!.CB[0]!.id]) expect(play(p, { rated: me })).toBe(play(p, {}));
      expect(play(p, { arcade: { o: 0, d: 0 }, rated: "nobody" })).toBe(play(p, { arcade: { o: 0, d: 0 } }));
    }
  });
  it("count for the positions that are finished, in the arcade game only", () => {
    const team = (x: number) => ({ name: "", ab: save.teams[x]!.ab, c: "", c2: "", ovr: 80, roster: rosterOf(save, x) });
    for (const pos of ["QB", "RB", "WR", "TE", "EDGE", "LB", "CB", "S"] as const) for (const arcade of [true, false]) {
      const t = tables()[pos]!, now = t.start(t.starters[0]!.build, 26);
      const player = { id: "me-1", first: "A", last: "B", num: "1", town: "", origin: "", sport: "nfl", pos, age: 26, body: blankBuild(t).body, ceil: now, now, part: {}, points: 0, breaks: 0, look: {}, gear: {}, badges: {}, loadouts: [[], []], loadout: 0, anims: {}, persona: { me: 0, loud: 0, brand: 0 }, wear: 0 } as unknown as CareerPlayer;
      const g = new CareerSession({ sport: "nfl", mode: "full", level: "pro", seed: 7, player, us: team(3), them: team(9), home: true, role: { starter: true, share: 1 }, trust: 60, chem: 60 } as unknown as ConstructorParameters<typeof CareerSession>[0]);
      if (arcade) g.arcade = [0, 0];
      expect([pos, arcade, !!g.next()!.down.sim.o.rated]).toEqual([pos, arcade, arcade && RATED.has(pos)]);
    }
  });
  it("tell 68 from 88, and past 88 a point adds a quarter", () => {
    const f = CARRY.first;
    expect(f(at(99)) - f(at(88))).toBeLessThan((f(at(88)) - f(at(68))) * 0.2);
  });
  it("the defense minds a man for what he has done to it lately, never for a point he spent, and forgets", () => {
    const run = (yards: number) => ({ result: { kind: "run", yards, air: 0, target: "me", td: false, note: "" } as PlayResult });
    const quiet = Array.from({ length: 24 }, () => run(1)), big = [run(30), run(25), run(18)];
    expect(keenOf("RB", "me", [])).toBe(0);
    expect(keenOf("RB", "me", quiet)).toBe(0);
    expect(keenOf("RB", "me", big)).toBeGreaterThan(1);
    expect(keenOf("RB", "me", [...big, run(40)])).toBeGreaterThan(keenOf("RB", "me", big));
    expect(keenOf("RB", "me", [...big, ...quiet])).toBe(0);
    expect(keenOf("RB", "other", big)).toBe(0);
    const p = at(88);
    expect(STACKED({ ...p, keen: 2 } as Player)).toBeGreaterThan(STACKED(p));
    expect(KEYED({ ...p, keen: 9 } as Player) - KEYED(p)).toBeLessThan(0.6);
  });
  it("never leave him a defense that cannot get off its blocks, or legs nobody has", () => {
    expect(STACKED(at(99))).toBeLessThan(1);
    expect(CARRY.burst(at(99))).toBeLessThan(0.25);
    expect(CARRY.keeps(at(99))).toBeLessThan(1);
  });
});
