import { describe, expect, it } from "vitest";
import { checkPack, fakeCareer } from "../../tale/check";
import type { TalePack } from "../../tale/types";
import { PACK } from "./index";
import { YEARS } from "./years";

type Man = { id: string; st: string; t: number; p: string; ovr: number; j: string; ht: number; wt: number; inj?: { w: number } };
type Fake = { stage: "pro" | "retired"; season: number; year: number; wk: number; start: boolean; yrs: number; star: boolean; hist: { stage: string; gp: number; season: number; ab: string; finish: string; stats: Record<string, number> }[]; cast: unknown[]; guys: unknown[]; best: boolean; tale: { arcade: true }; pro: { phase: string; role: { now: string }; lines: Record<string, { gp: number; gs: number; stats: Record<string, number> }>; league: { season: number; week: number; teams: { ab: string }[]; depth: Record<string, string[]>[]; schedule: { week: number; h: number; a: number; hs?: number; as?: number }[]; players: Man[] } } };
const POS = ["QB", "RB", "WR", "CB", "EDGE"];
const line = (season: number, finish: string) => ({ stage: "pro", gp: 17, season, ab: "T4", finish, stats: { pyd: 900, ryd: 900, recyd: 900, tkl: 900, ptd: 9 } });
/** The club's chart says what his season says: he starts, or he sits (behind Vickery, once there is one). */
const chart = (w: Fake, pos: string) => {
  const v = w.pro.league.players.some((x) => x.id === "g-story-vickery" && x.t === 4) ? ["g-story-vickery"] : [], n = ({ WR: 3, CB: 2, EDGE: 2 } as Record<string, number>)[pos] ?? 1, more = ["x1", "x2"].slice(0, n - 1);
  w.pro.role = { now: w.start ? "starter" : "backup" };
  w.pro.league.depth = Array.from({ length: 10 }, (_, t) => ({ [pos]: t !== 4 ? [] : w.start ? [...more, "me-t", ...v] : [...more, ...(v.length ? v : ["x3"]), "me-t"] }));
};
const make = (seed: number) => {
  const s = fakeCareer(seed, "nfl"), p = POS[seed % 5]!;
  const man = (id: string, t: number, ovr: number, st = "act"): Man => ({ id, st, t, p, ovr, j: "9", ht: 74, wt: 220 });
  const world: Fake = { stage: "pro", season: 2027, year: 2027, wk: 0, start: true, yrs: 0, star: seed % 2 === 0, best: seed % 8 === 0, hist: seed % 10 === 9 ? [] : [line(2026, "")], cast: [], guys: [], tale: { arcade: true }, pro: { phase: "season", role: { now: "starter" }, lines: {}, league: { season: 2027, week: 1, teams: Array.from({ length: 10 }, (_, i) => ({ ab: `T${i}` })), depth: [], schedule: Array.from({ length: 22 }, (_, i) => ({ week: i + 1, h: 4, a: i % 3 === 0 || i >= 18 ? 9 : 2 })), players: [man("me-t", 4, 84), man("guy-tull", 9, 82), man("g-tape-crandall", 4, 60), man("g-tape-sut", 4, 55, "ps"), man("x3", 4, 88)] } } };
  chart(world, p);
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
        // (A day of the week with no game in it.)
        if (w.wk < 24 && rng.next() < 0.3) return { save: s };
        if (w.wk < 24) {
          w.wk++;
          const playing = w.wk <= 23 && (w.wk <= 18 || w.star);
          w.pro.league.week = Math.min(23, w.wk);
          w.pro.phase = w.wk >= 23 ? "decide" : "season";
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
            const g = w.pro.league.schedule[w.wk - 1];
            if (g) (g.hs = won ? 20 : 10), (g.as = won ? 10 : 20);
          }
          if (w.wk === 23) { file("season.over"); const top = w.best || rng.next() < 0.1, title = w.star && rng.next() < (w.best ? 0.5 : 0.4); if (title) file("title", "pro"); if (w.star) file("allstar"); if (top && rng.next() < 0.7) file("mvp"); w.hist.push(line(w.year, title ? "Champions" : rng.next() < 0.4 ? "Lost the championship game" : "")); }
        } else {
          w.wk = 0; w.season++; w.year++; w.pro.league.season++; w.pro.phase = "season"; for (const g of w.pro.league.schedule) { delete g.hs; delete g.as; } age++; w.pro.league.week = 1; me.inj = undefined as never;
          // (Vickery is let go some summers, and in some years the player has one man too many ahead of him.)
          const v = man("g-story-vickery");
          if (v && rng.next() < 0.3) v.t = -1;
          w.start = rng.next() < 0.6;
          me.ovr = 84;
          // (What the world does with a last season: over, or one year more. And some stop without a word.)
          const t = w.tale as { bye?: { y: number; more?: true } };
          if ((t.bye && (t.bye.more || rng.next() < 0.5)) || (!t.bye && age > 34 && rng.next() < 0.15)) w.stage = "retired";
          else if (t.bye) t.bye = { y: w.year, more: true };
          if (rng.next() < 0.3) { const cr = man("g-tape-crandall")!; cr.t = -1; }
        }
        chart(w, s.player.pos);
        if (w.wk === 0 && !w.start && rng.next() < 0.5) { const l = w.pro.league.depth[4]![s.player.pos]!, up = l.filter((x) => x !== "me-t" && x !== "g-story-vickery" && x !== "x3"); w.pro.league.depth[4] = { [s.player.pos]: [...up, "x3", "me-t", "g-story-vickery"] }; }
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
