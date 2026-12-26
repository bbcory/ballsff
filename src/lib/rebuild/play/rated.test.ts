import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { makeRng } from "@/lib/games/rng";
import { autoDepth, lineupFrom } from "../depth";
import type { RebuildPack } from "../pack";
import { newSave, rosterOf } from "../season";
import type { AttrKey, Player } from "../types";
import { ALL_PLAYS } from "./design";
import { BAT, CARRY, CHASE, HANDS, HOLD, KEYED, RESPECT, ROUTE, RUSH, STACKED, TACKLE } from "./rated";
import { laneAfter, laneHold } from "./sight";
import { botStep, PlaySim } from "./sim";

const save = newSave(JSON.parse(readFileSync("public/rebuild-data/nfl.v7.json", "utf8")) as RebuildPack, 6, 0, 3);
const L = [6, 20, 11].map((t) => lineupFrom(autoDepth(rosterOf(save, t)), rosterOf(save, t)));
const KEYS: AttrKey[] = ["spd", "acc", "agi", "str", "awr", "pur", "prp", "prf", "rsh", "tak", "zon", "bsk", "vis", "elu", "pow", "yac", "bsc", "cth", "cit", "rte", "pbk", "rbk"];
const at = (v: number): Player => ({ ...L[0]!.QB, ovr: v, a: Object.fromEntries(KEYS.map((k) => [k, v])) }) as Player;

describe("career ratings in the arcade game", () => {
  it("add nothing at 60 or under, and grow from there", () => {
    for (const f of [RUSH.drive, RUSH.bull, RUSH.past, RUSH.shed, RUSH.forgive, RUSH.again, RUSH.burst, RUSH.jump, RUSH.fix, CHASE, TACKLE.again, TACKLE.reach, TACKLE.stop, BAT.odds, RESPECT.pass, RESPECT.run, CARRY.first, CARRY.shake, CARRY.truck, CARRY.through, CARRY.fall, CARRY.arms, CARRY.burst, CARRY.next, CARRY.string, CARRY.sees, CARRY.fix, CARRY.loose, (p: Player) => HOLD.flat(p, true), (p: Player) => HOLD.flat(p, false), CARRY.turn, CARRY.keeps, HANDS.hard, HANDS.crowd, ROUTE, HOLD.pass, HOLD.run, KEYED, STACKED]) {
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
      for (const me of [L[(p + 1) % 3]!.EDGE[0]!.id, L[p % 3]!.RB[0]!.id]) expect(play(p, { rated: me })).toBe(play(p, {}));
      expect(play(p, { arcade: { o: 0, d: 0 }, rated: "nobody" })).toBe(play(p, { arcade: { o: 0, d: 0 } }));
    }
  });
  it("never leave him a defense that cannot get off its blocks, or legs nobody has", () => {
    expect(STACKED(at(99))).toBeLessThan(1);
    expect(CARRY.burst(at(99))).toBeLessThan(0.25);
    expect(CARRY.keeps(at(99))).toBeLessThan(1);
  });
});
