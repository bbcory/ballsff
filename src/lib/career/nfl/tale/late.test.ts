import { describe, expect, it } from "vitest";
import { checkPack, fakeCareer } from "../../tale/check";
import type { TalePack } from "../../tale/types";
import { AGAIN, AGAIN_LATER } from "./again";
import { LAST, LAST_LATER } from "./last";

type Fake = { stage: "pro" | "retired"; season: number; wk: number; hist: { stage: string }[]; cast: unknown[]; tale: { arcade: true }; pro: { league: { week: number; players: { id: string; st: string; t: number }[] } } };
/** What chapters 4 and 5 (and the rookie season's card) leave behind, a different mix in every career. */
const GIVEN = ["name.girl", "name.asked-back", "name.drafted-yes", "name.drafted-coach", "name.drafted-not", "turn.scared", "turn.stool-by", "turn.stool-there", "turn.stool-mine", "turn.lot-gone", "turn.sit-in", "again.stool-mine", "tape.card", "tape.copied"];
const make = (seed: number) => {
  const s = fakeCareer(seed, "nfl");
  const world: Fake = { stage: "pro", season: 2030, wk: 0, hist: [{ stage: "pro" }], cast: [], tale: { arcade: true }, pro: { league: { week: 1, players: [{ id: "me-t", st: "act", t: 4 }, { id: "guy-tull", st: "act", t: 9 }, { id: "g-story-vickery", st: "act", t: 4 }] } } };
  return { ...s, player: { ...s.player, age: 30, pos: ["QB", "RB", "WR", "CB", "EDGE"][seed % 5]! }, world } as never;
};
const person = (id: string) => ({ id, name: id, close: 3, respect: 3, where: "home" as const, memory: [] });
const pack: TalePack = {
  people: () => ["friend", "tull", "parent", "crandall", "sut", "mari", "harold", "lou", "barber", "chair", "mulgrew"].map(person),
  moments: [...AGAIN, ...LAST],
  quiet: [],
  later: { ...AGAIN_LATER, ...LAST_LATER },
};

describe("chapters six and seven", () => {
  it("are a sound pack", { timeout: 240_000 }, () => {
    const out = checkPack(pack, {
      careers: 1500,
      make,
      given: GIVEN,
      turn: (s, rng) => {
        const w = structuredClone(s.world) as unknown as Fake;
        let age = s.player.age, tale = s.tale!;
        const facts = [...s.facts], me = w.pro.league.players[0]!;
        // (The marks of the chapters before, set once.)
        if (!facts.length) {
          const marks = { ...tale.marks };
          GIVEN.forEach((m) => { if (rng.next() < (m.startsWith("turn.stool") ? 0.08 : 0.5)) marks[m] = { at: 0 }; });
          tale = { ...tale, marks };
          facts.push({ k: "starter", s: w.season, at: 0 } as never);
        }
        w.wk++;
        let game;
        if (w.stage === "pro" && w.wk > 1 && w.wk <= 10) game = { won: rng.next() < 0.5, margin: 3, started: rng.next() < 0.5, stats: { snaps: rng.int(60), att: 3, car: rng.int(3) } };
        if (w.wk > 11) {
          facts.push({ k: "season.over", s: w.season, at: s.story.step } as never);
          w.wk = 0;
          w.season++;
          age++;
          me.t = rng.next() < 0.1 ? -1 : 4;
          if (age > 46 && rng.next() < 0.6) w.stage = "retired";
        }
        return { save: { ...s, tale, facts, world: w as never, player: { ...s.player, age } }, ...(game ? { game, ahead: 2 } : {}) };
      },
    });
    expect(out).toEqual([]);
  });
});
