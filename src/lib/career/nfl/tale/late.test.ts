import { describe, expect, it } from "vitest";
import { checkPack, fakeCareer } from "../../tale/check";
import type { TalePack } from "../../tale/types";
import { AGAIN, AGAIN_LATER } from "./again";
import { LAST, LAST_LATER } from "./last";
import { YEARS } from "./years";

type Fake = { stage: "pro" | "retired"; season: number; wk: number; hist: { stage: string }[]; cast: unknown[]; tale: { arcade: true }; pro: { phase: string; role: { now: string }; league: { season: number; week: number; teams: { ab: string }[]; depth: Record<string, string[]>[]; schedule: { week: number; h: number; a: number }[]; players: { id: string; st: string; t: number; p: string; ovr: number }[] } } };
/** What chapters 4 and 5 (and the rookie season's card) leave behind, a different mix in every career. */
const GIVEN = ["name.girl", "name.asked-back", "name.drafted-yes", "name.drafted-coach", "name.drafted-not", "turn.scared", "turn.stool-by", "turn.stool-there", "turn.stool-mine", "turn.lot-gone", "turn.sit-in", "again.stool-mine", "tape.card", "tape.copied"];
/** He starts, or he sits behind Vickery. */
const chart = (w: Fake, sits: boolean, pos: string) => {
  w.pro.role = { now: sits ? "backup" : "starter" };
  const others = ["x1", "x2", "x3"].slice(0, (({ WR: 3, CB: 2, EDGE: 2 }) as Record<string, number>)[pos] ? (({ WR: 3, CB: 2, EDGE: 2 }) as Record<string, number>)[pos]! - 1 : 0);
  w.pro.league.depth = Array.from({ length: 10 }, (_, t) => ({ [pos]: t !== 4 ? [] : sits ? [...others, "g-story-vickery", "me-t"] : [...others, "me-t", "g-story-vickery"] }));
};
const make = (seed: number) => {
  const s = fakeCareer(seed, "nfl"), pos = ["QB", "RB", "WR", "CB", "EDGE"][seed % 5]!;
  const world: Fake = { stage: "pro", season: 2030, wk: 0, hist: [{ stage: "pro" }], cast: [], tale: { arcade: true }, pro: { phase: "season", role: { now: "starter" }, league: { season: 2030, week: 1, teams: Array.from({ length: 10 }, (_, i) => ({ ab: `T${i}` })), depth: [], schedule: Array.from({ length: 18 }, (_, i) => ({ week: i + 1, h: i % 2 ? 4 : 2, a: i % 2 ? 2 : 4 })), players: [{ id: "me-t", st: "act", t: 4, p: pos, ovr: 80 }, { id: "x0", st: "act", t: 4, p: pos, ovr: 82 }, { id: "guy-tull", st: "act", t: 9, p: pos, ovr: 80 }, { id: "g-story-vickery", st: "act", t: 4, p: pos, ovr: 80 }] } } };
  chart(world, seed % 3 === 0, pos);
  return { ...s, player: { ...s.player, id: "me-t", age: 30, pos }, world } as never;
};
const person = (id: string) => ({ id, name: id, close: 3, respect: 3, where: "home" as const, memory: [] });
const pack: TalePack = {
  people: () => ["friend", "tull", "parent", "crandall", "sut", "mari", "harold", "lou", "barber", "chair", "mulgrew"].map(person),
  moments: [...AGAIN, ...LAST],
  quiet: [],
  world: YEARS.world!,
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
        w.pro.league.week = Math.min(23, w.wk * 2 - 1 + rng.int(2));
        let game;
        if (w.stage === "pro" && w.wk > 1 && w.wk <= 10) game = { won: rng.next() < 0.5, margin: 3, started: rng.next() < 0.5, stats: { snaps: rng.int(60), att: 3, car: rng.int(3) } };
        w.pro.phase = "season";
        // (The season is over: a step or two in which it is.)
        if (w.stage === "pro" && w.wk === 11) w.pro.phase = "decide";
        if (w.wk > 11) {
          w.pro.league.week = 1;
          w.pro.league.season++;
          w.hist.push({ stage: "pro", ab: "T4" } as never);
          chart(w, rng.next() < 0.4, s.player.pos);
          // (Now and then somebody else has the job, and Vickery is third.)
          if (rng.next() < 0.3) { const d = w.pro.league.depth[4]!, l = d[s.player.pos]!; d[s.player.pos] = [...l.filter((x) => x.startsWith("x")), "x0", "me-t", "g-story-vickery"]; }
          // (What the world does with a last season: over, or one year more.)
          const bye = (w.tale as { bye?: { y: number; more?: true } }).bye;
          if (bye && (bye.more || rng.next() < 0.5)) w.stage = "retired";
          else if (bye) (w.tale as { bye?: object }).bye = { y: w.season, more: true };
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
