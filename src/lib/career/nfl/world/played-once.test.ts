/** What a whole first season played on an old career turned up (Dec 29, 2026): play-off ties, a star on the practice squad, the hurt man of a team that is out. */
import { readFileSync } from "node:fs";
import { brotliDecompressSync, constants } from "node:zlib";
import { describe, expect, it } from "vitest";
import { makeRng } from "@/lib/games/rng";
import { autoDepth, lineupFrom } from "@/lib/rebuild/depth";
import { rosterOf } from "@/lib/rebuild/season";
import { Game } from "@/lib/rebuild/sim";
import type { CareerSave } from "../../contract";
import { oneStat, STAT_NAME } from "../../stats";
import { leagueMe, proTodos } from "./pro";
import type { NflWorld } from "./state";
import { footballWorld as W } from "./world";

const old = JSON.parse(brotliDecompressSync(readFileSync("src/lib/career/old/careers.br"), { params: { [constants.BROTLI_DECODER_PARAM_LARGE_WINDOW]: 1 } }).toString()) as Record<string, CareerSave>;
const career = (name: string) => {
  const s = structuredClone(old[name]!), w = s.world as unknown as NflWorld;
  return { s, w, p: s.player, league: w.pro!.league, me: leagueMe(w.pro!.league, s.player)! };
};

describe("a game that may not end level", () => {
  it("goes on until somebody leads, and every other game stays what it was", () => {
    const { league } = career("open: nfl skipped"), line = (t: number) => { const men = rosterOf(league, t).filter((x) => x.st === "act"); return lineupFrom(autoDepth(men), men); };
    let level = 0;
    for (let i = 0; i < 260; i++) {
      const run = (noTie: boolean) => { const g = new Game(line(i % 32), line((i + 7) % 32), makeRng(i + 1), { noTie }); g.run(); return [...g.score]; };
      const [a, b] = [run(false), run(true)];
      expect(b[0]).not.toBe(b[1]);
      if (a[0] === a[1]) level++;
      else expect(b).toEqual(a);
    }
    expect(level).toBeGreaterThan(0);
  }, 120_000);
});

describe("turning every offer down", () => {
  it("costs a star his money, not his place: he is on somebody's team, not on the practice squad", () => {
    for (const seed of [1, 2, 3]) {
      const { w: w0, p, league, me } = career("open: nfl traded");
      league.seed += seed * 7919;
      me.k = { s: league.season, base: [9000], pro: [0], gtd: [0] };
      me.ovr = 89;
      w0.pro!.decided = [];
      let w = w0 as unknown as ReturnType<typeof W.create>;
      for (const pick of ["test", "wait", "play", undefined]) {
        const t = W.now(w, p).todos[0]!;
        w = W.act(w, p, t.id, (({ id }) => (id ? { option: id } : {}))({ id: t.options?.find((o) => o.id === pick)?.id ?? t.options?.at(-1)?.id })).world as typeof w;
        if ((w as unknown as NflWorld).pro!.phase === "season") break;
      }
      const l = (w as unknown as NflWorld).pro!.league, him = leagueMe(l, p)!;
      expect((w as unknown as NflWorld).pro!.phase).toBe("season");
      expect([him.t >= 0, him.st]).toEqual([true, "act"]);
      expect(rosterOf(l, him.t).filter((x) => x.st === "act").length).toBeLessThanOrEqual(53);
    }
  }, 120_000);
});

it("hurt or not: when his team is out of the play-offs, the season is over", () => {
  const { w, p, league, me } = career("open: nfl skipped");
  me.inj = { t: "Sprained ankle", w: 3, at: 18 };
  league.week = 20;
  league.schedule = league.schedule.filter((g) => g.week !== 20);
  expect(proTodos(w, p)[0]).toMatchObject({ title: "Divisional round: no game", note: "Your season is over. The playoffs go on." });
  league.week = 12;
  expect(proTodos(w, p)[0]!.title).toBe("Week 12: out hurt");
});

it("one of anything reads as one", () => {
  expect(["car", "tfl", "pd", "allow", "rec", "sck", "rectd", "recyd", "fta"].map((k) => oneStat(STAT_NAME[k]!))).toEqual(["Carry", "Tackle for loss", "Pass defended", "Catch allowed", "Catch", "Time sacked", "Receiving TD", "Receiving yard", "Free throw tried"]);
  for (const n of Object.values(STAT_NAME)) expect(oneStat(n), n).not.toMatch(/ies|los$|sse|minu$/);
});
