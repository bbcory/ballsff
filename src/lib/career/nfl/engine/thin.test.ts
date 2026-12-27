import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { makeRng } from "@/lib/games/rng";
import type { RebuildPack } from "@/lib/rebuild/pack";
import { newSave, rosterOf } from "@/lib/rebuild/season";
import type { Player, Pos } from "@/lib/rebuild/types";
import type { FootballPos, GameAsk } from "../../contract";
import { autoDown } from "./auto";
import { simCareerGame } from "../world/sim";
import { lineups } from "./me";
import { CareerSession } from "./session";
import { tables } from "./tables";

const save = newSave(JSON.parse(readFileSync("public/rebuild-data/nfl.v7.json", "utf8")) as RebuildPack, 6, 0, 3);
const T = tables();
const ON: Record<FootballPos, number> = { QB: 1, RB: 1, WR: 3, TE: 1, EDGE: 2, LB: 2, CB: 3, S: 2 };
/** The team with only so many healthy men at a position: the rest are hurt. */
const short = (t: number, pos: Pos, left: number): Player[] => {
  let n = 0;
  return rosterOf(save, t).map((p) => (p.p === pos && ++n > left ? { ...p, inj: { ...(p.inj ?? {}), w: 3 } as Player["inj"] } : p)) as Player[];
};
const best = (pos: string) => ({ ...rosterOf(save, 6).filter((p) => p.p === pos).sort((a, b) => b.ovr - a.ovr)[0]!, id: "me-1", ovr: 97 }) as Player;

describe("a team that is short of men somewhere", () => {
  it("never takes him away from his own spot to fill the hole", () => {
    for (const pos of Object.keys(ON) as FootballPos[])
      for (const hole of ["QB", "RB", "TE", "WR", "OT", "IOL", "EDGE", "IDL", "CB", "S", "LB"] as Pos[])
        for (const left of [0, 1, 2]) {
          if (hole === pos) continue;
          const { inn } = lineups({ name: "T", ab: "T", c: "#111", c2: "#eee", ovr: 80, roster: short(6, hole, left) } as never, best(pos));
          const at = (inn as unknown as Record<string, Player | Player[]>)[pos]!, mine = (Array.isArray(at) ? at : [at]).slice(0, ON[pos]);
          expect(mine.map((p) => p?.id), `${pos}, ${left} left at ${hole}`).toContain("me-1");
          // One man, one spot; and everybody has a number to play at.
          const all = Object.entries(inn).filter(([k]) => !["rating", "K", "P"].includes(k)).flatMap(([, v]) => (Array.isArray(v) ? v : [v])) as Player[];
          expect(all.filter((p) => p.id === "me-1")).toHaveLength(1);
          expect(inn.rating.get("me-1")).toBe(97);
        }
  });
  it("a full team lines up as it always has", () => {
    for (const pos of Object.keys(ON) as FootballPos[]) {
      const { inn } = lineups({ name: "T", ab: "T", c: "#111", c2: "#eee", ovr: 80, roster: rosterOf(save, 6) } as never, best(pos));
      expect(((inn as unknown as Record<string, Player | Player[]>)[pos] as Player[] | Player)).toBeTruthy();
    }
  });
  it.each([["WR", "RB", 1], ["TE", "RB", 0], ["CB", "WR", 2], ["S", "CB", 1], ["LB", "EDGE", 1]] as const)("a %s's game by hand starts and ends with a hole at %s", (pos, hole, left) => {
    // (The best man his team has: the one the hole is filled with.)
    const b = T[pos].starters[0]!.build, top = Object.fromEntries(Object.keys(b.ceil).map((k) => [k, 97]));
    const player = { id: "me-1", first: "T", last: "P", num: "7", town: "", origin: "", sport: "nfl", pos, age: 26, body: b.body, ceil: top, now: top, part: {}, points: 0, breaks: 0, look: { skin: "#8d5524", head: "a", face: {}, hair: { style: "", color: "" }, beard: { style: "", color: "" }, shape: {}, tattoos: {} }, gear: {}, badges: {}, loadouts: [[], []], loadout: 0, anims: {}, persona: { me: 0, loud: 0, brand: 0 }, wear: 0 };
    const side = (t: number, roster: Player[]) => ({ name: "T", ab: `T${t}`, c: "#111", c2: "#eee", ovr: 80, roster });
    // The holes the count found: a hurt back room, a hurt receiver room.
    const us = short(6, hole, left).filter((p) => !(pos === "TE" && p.p === "WR") && !(pos === "CB" && ["RB", "TE"].includes(p.p) && p.ovr < 70));
    for (const mode of ["full", "moments"] as const) {
      const g = new CareerSession({ sport: "nfl", mode, level: "pro", seed: 41, player, us: side(6, us), them: side(20, rosterOf(save, 20)), home: true, role: { starter: true, share: 1 }, trust: 60, chem: 60 } as unknown as GameAsk, { rotate: true });
      const rng = makeRng(3);
      let downs = 0;
      for (let d = g.next(); d && downs < 400; d = g.next(), downs++) g.done(autoDown(d.down, 0.7, rng));
      expect(g.over).toBe(true);
      expect(downs, "he played").toBeGreaterThan(3);
    }
  }, 60_000);
  it("a skipped game too: with one back left the receiver has a receiver's night", () => {
    const b = T.WR.starters[0]!.build, top = Object.fromEntries(Object.keys(b.ceil).map((k) => [k, 99]));
    const player = { id: "me-1", first: "T", last: "P", num: "7", town: "", origin: "", sport: "nfl", pos: "WR", age: 26, body: b.body, ceil: top, now: top, part: {}, points: 0, breaks: 0, look: {}, gear: {}, badges: {}, loadouts: [[], []], loadout: 0, anims: {}, persona: { me: 0, loud: 0, brand: 0 }, wear: 0 };
    const yards = (roster: Player[], role: { starter: boolean; share: number }) => {
      let [rec, car] = [0, 0];
      for (let seed = 1; seed <= 40; seed++) {
        const side = (t: number, r: Player[]) => ({ name: "T", ab: `T${t}`, c: "#111", c2: "#eee", ovr: 80, roster: r });
        const out = simCareerGame({ sport: "nfl", mode: "sim", level: "pro", seed, player, us: side(6, roster), them: side(20, rosterOf(save, 20)), home: true, role, trust: 60, chem: 60 } as unknown as GameAsk);
        rec += (out.stats["recyd"] ?? 0) / 40;
        car += (out.stats["car"] ?? 0) / 40;
        expect(out.box!.us.filter((l) => l.me)).toHaveLength(1);
      }
      return { rec, car };
    };
    const starts = { starter: true, share: 1 }, full = yards(rosterOf(save, 6), starts), thin = yards(short(6, "RB", 1), starts);
    expect(full.rec).toBeGreaterThan(45);
    expect(thin.rec / full.rec).toBeGreaterThan(0.75);
    expect(thin.car).toBeLessThan(2);
  });
});
