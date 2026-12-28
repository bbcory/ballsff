import { describe, expect, it } from "vitest";
import { checkPack, fakeCareer } from "../../tale/check";
import type { TalePack } from "../../tale/types";
import { PACK } from "./index";
import { ROOKIE, ROOKIE_LATER } from "./rookie";

type Fake = { stage: "pro"; wk: number; hist: { stage: string }[]; cast: unknown[]; night: { me: true; pick: number }[]; guys: unknown[]; tale: { arcade: true }; pro: { league: { week: number; schedule: { week: number; h: number; a: number }[]; players: { id: string; st: string; t: number; inj?: { w: number } }[] } } };
/** A rookie of each height, on the roster, the squad or let go, with a season of games. */
const make = (seed: number) => {
  const s = fakeCareer(seed, "nfl");
  const st = seed % 3 === 1 ? "ps" : "act", t = seed % 7 === 2 ? -1 : 4;
  const world: Fake = { stage: "pro", wk: 0, hist: [], cast: [], night: [{ me: true, pick: [3, 90, 220][seed % 3]! }], guys: [{ id: "guy-tull", at: { stage: "pro" } }], tale: { arcade: true }, pro: { league: { week: 1, schedule: Array.from({ length: 23 }, (_, i) => ({ week: i + 1, h: 4, a: i % 3 === 0 ? 9 : 2 })), players: [{ id: "me-t", st, t }, { id: "guy-tull", st: "act", t: 9 }] } } };
  return { ...s, player: { ...s.player, id: "me-t", pos: ["QB", "RB", "WR", "CB", "EDGE"][seed % 5]! }, world } as never;
};
const pack: TalePack = {
  people: () => PACK.people(make(1)).concat({ id: "parent", name: "Mom", close: 5, respect: 5, where: "home", memory: [] }),
  moments: ROOKIE,
  quiet: [],
  later: ROOKIE_LATER,
};

describe("the rookie season", () => {
  it("is a sound pack", { timeout: 120_000 }, () => {
    const out = checkPack(pack, {
      careers: 600,
      make,
      turn: (s, rng) => {
        const w = structuredClone(s.world) as unknown as Fake;
        w.wk++;
      w.pro.league.week = Math.min(23, Math.ceil(w.wk / 2));
        const me = w.pro.league.players[0]!;
        if (rng.next() < 0.1) me.inj = { w: 2 };
        const game = { won: rng.next() < 0.5, margin: 3, started: rng.next() < 0.5, stats: { snaps: rng.int(60), cmp: rng.int(3), att: 3, car: rng.int(3), rec: rng.int(2), pd: rng.int(2), sack: rng.int(2), tkl: rng.int(5) } };
        // (A week is a game and the off-field things around it.)
        return rng.next() < 0.5 ? { save: { ...s, world: w as never } } : { save: { ...s, world: w as never }, game };
      },
    });
    expect(out).toEqual([]);
  });
  it("is in no career without the arcade look", () => {
    const s = make(1) as unknown as { world: { tale: Record<string, unknown> }; tale: { notes: object; marks: object; seen: object; people: object }; story: { step: number } };
    const n = { save: { ...s, world: { ...s.world, tale: {} } }, tale: { v: 1, people: {}, marks: {}, seen: {}, open: [], threads: {}, notes: {} }, stage: "pro", step: 1, games: 20 };
    expect(ROOKIE.filter((m) => m.if(n as never))).toEqual([]);
  });
});
