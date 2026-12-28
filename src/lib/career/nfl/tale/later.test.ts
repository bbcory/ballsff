import { describe, expect, it } from "vitest";
import { checkPack, fakeCareer } from "../../tale/check";
import type { TalePack } from "../../tale/types";
import { PACK } from "./index";
import { YEARS } from "./years";

type Man = { id: string; st: string; t: number; p: string; ovr: number; j: string; ht: number; wt: number; inj?: { w: number } };
type Fake = { stage: "pro"; season: number; year: number; wk: number; start: boolean; yrs: number; star: boolean; hist: { stage: string; gp: number }[]; cast: unknown[]; guys: unknown[]; tale: { arcade: true }; pro: { league: { week: number; schedule: { week: number; h: number; a: number }[]; players: Man[] } } };
const POS = ["QB", "RB", "WR", "CB", "EDGE"];
const make = (seed: number) => {
  const s = fakeCareer(seed, "nfl"), p = POS[seed % 5]!;
  const man = (id: string, t: number, ovr: number, st = "act"): Man => ({ id, st, t, p, ovr, j: "9", ht: 74, wt: 220 });
  const world: Fake = { stage: "pro", season: 2027, year: 2027, wk: 0, start: true, yrs: 0, star: seed % 2 === 0, hist: [{ stage: "pro", gp: 17 }], cast: [], guys: [], tale: { arcade: true }, pro: { league: { week: 1, schedule: Array.from({ length: 22 }, (_, i) => ({ week: i + 1, h: 4, a: i % 3 === 0 || i >= 18 ? 9 : 2 })), players: [man("me-t", 4, 84), man("guy-tull", 9, 82), man("g-tape-crandall", 4, 60), man("g-tape-sut", 4, 55, "ps")] } } };
  return { ...s, player: { ...s.player, id: "me-t", pos: p, age: 23 }, world } as never;
};
const chapters = YEARS.moments;
const pack: TalePack = { people: () => PACK.people(make(1)).concat({ id: "parent", name: "Mom", close: 5, respect: 5, where: "home", memory: [] }), moments: chapters, quiet: [], world: YEARS.world!, later: YEARS.later! };

describe("football, chapters 3 to 5", () => {
  it("is a sound pack", { timeout: 600_000 }, () => {
    const out = checkPack(pack, {
      careers: 1500,
      make,
      given: ["tape.shop-sheet", "tape.shop-three", "tape.card", "tape.copied"],
      turn: (s, rng) => {
        const w = structuredClone(s.world) as unknown as Fake, facts = [...s.facts];
        const file = (k: string, v?: string) => void facts.push({ k, ...(v ? { v } : {}), s: w.year, at: s.story.step + 1 });
        const me = w.pro.league.players[0]!;
        const man = (id: string) => w.pro.league.players.find((x) => x.id === id);
        let age = s.player.age, game;
        if (w.wk < 24) {
          w.wk++;
          const playing = w.wk <= 23 && (w.wk <= 18 || w.star);
          w.pro.league.week = Math.min(23, w.wk);
          if (me.inj) me.inj = me.inj.w > 1 ? { w: me.inj.w - 1 } : (undefined as never);
          if (rng.next() < 0.07) { me.inj = { w: 6 + rng.int(9) }; file("injury", "Knee"); }
          if (rng.next() < 0.03) { me.t = -1; file("cut"); } else if (me.t < 0 && rng.next() < 0.3) { me.t = 4; file("trade"); }
          if (rng.next() < 0.05) { w.start = !w.start; file(w.start ? "starter" : "benched"); me.ovr = w.start ? 90 : 50; }
          if (rng.next() < 0.05) { const su = man("g-tape-sut")!; su.t = su.t < 0 ? 4 : -1; }
          if (rng.next() < 0.03) { const tu = man("guy-tull")!; tu.ovr = tu.ovr > 70 ? 60 : 99; }
          if (playing && me.t >= 0 && !me.inj) {
            const won = rng.next() < (w.star ? 0.65 : 0.4);
            game = { won, margin: won ? 3 : -3, started: w.start, stats: { snaps: 30, att: rng.int(30), cmp: rng.int(20), int: rng.int(2), car: rng.int(9), rec: rng.int(5), pd: rng.int(2), sack: rng.int(2), tkl: rng.int(8), ptd: rng.int(2), rtd: rng.int(2) } };
            file(won ? "game.win" : "game.loss");
          }
          if (w.wk === 23) { file("season.over"); if (w.star && rng.next() < 0.4) file("title", "pro"); if (w.star) file("allstar"); }
        } else {
          w.wk = 0; w.season++; w.year++; age++; w.pro.league.week = 1; me.inj = undefined as never;
          if (rng.next() < 0.3) { const cr = man("g-tape-crandall")!; cr.t = -1; }
        }
        return { save: { ...s, world: w as never, facts, player: { ...s.player, age } }, ...(game ? { game } : {}) };
      },
    });
    // (A scene a career rarely reaches is answered once or twice in all of these: which of its buttons got picked is chance.)
    const RARE = ["milk.call", "ninetyfour.tuesdays", "kept.board", "goodbye.dooley", "flight.newteam", "ladder.a", "finished.a", "legsup.a"];
    expect(out.filter((x) => !(x.endsWith("was never on offer") && RARE.some((r) => x.startsWith(`nfl.${r}:`))) && !/^nfl\.(later|didyoueat)\b/.test(x))).toEqual([]);
  });
  it("is in no career without the arcade look", () => {
    const s = make(1) as unknown as { world: Record<string, unknown> };
    const n = { save: { ...s, world: { ...s.world, tale: {} }, facts: [] }, tale: { v: 1, people: {}, marks: {}, seen: {}, open: [], threads: {}, notes: {} }, stage: "pro", step: 1, games: 20 };
    expect(chapters.filter((m) => m.if(n as never))).toEqual([]);
  });
});
