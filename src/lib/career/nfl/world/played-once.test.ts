/** What a whole first season played on an old career turned up (Dec 29, 2026): play-off ties, a star on the practice squad, the hurt man of a team that is out. */
import { readFileSync } from "node:fs";
import { brotliDecompressSync, constants } from "node:zlib";
import { describe, expect, it } from "vitest";
import { makeRng } from "@/lib/games/rng";
import { autoDepth, lineupFrom } from "@/lib/rebuild/depth";
import { rosterOf } from "@/lib/rebuild/season";
import { Game } from "@/lib/rebuild/sim";
import type { CareerSave, Fact } from "../../contract";
import { oneStat, STAT_NAME } from "../../stats";
import { leagueMe, proTodos, stepWeek } from "./pro";
import type { NflWorld } from "./state";
import { footballWorld as W } from "./world";

const old = JSON.parse(brotliDecompressSync(readFileSync("src/lib/career/old/careers.br"), { params: { [constants.BROTLI_DECODER_PARAM_LARGE_WINDOW]: 1 } }).toString()) as Record<string, CareerSave>;
type World = ReturnType<typeof W.create>;
const pro = (w: World) => (w as unknown as NflWorld).pro!;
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
  const act = (w: World, p: CareerSave["player"], option?: string) => W.act(w, p, W.now(w, p).todos[0]!.id, option ? { option } : {}).world as World;
  /** A receiver of this rating whose deal has run out, and he wants to hear what everybody offers. */
  const market = (ovr: number, seed: number) => {
    const { w, p, league, me } = career("open: nfl traded");
    league.seed += seed * 7919;
    me.k = { s: league.season, base: [9000], pro: [0], gtd: [0] };
    me.ovr = ovr;
    w.pro!.decided = [];
    return { p, w: act(w as unknown as World, p, "test") };
  };
  it("brings fewer and lower ones until camp, never more", () => {
    const m = market(89, 1);
    let w = m.w, was = pro(w).offers!;
    expect(was.length).toBe(4);
    for (let i = 0; i < 2; i++) {
      w = act(w, m.p, "wait");
      const now = pro(w).offers!;
      expect(now.length).toBe(was.length - 1);
      for (const o of now) expect(o.apy).toBeLessThan(was.find((x) => x.t === o.t)!.apy);
      expect(W.now(w, m.p).todos[0]!.note).not.toBe("Offers on the table.");
      was = now;
    }
    // (One of those can still be signed.)
    const signed = act(w, m.p, String(was[0]!.t));
    expect(leagueMe(pro(signed).league, m.p)!.t).toBe(was[0]!.t);
    w = act(w, m.p, "wait");
    expect(pro(w).offers).toBeUndefined();
    expect(leagueMe(pro(w).league, m.p)!.t).toBe(-1);
  }, 120_000);
  it("ends with a call on the last day and a one-year deal, never on a practice squad", () => {
    for (const [ovr, seed] of [[89, 1], [89, 2], [80, 3], [74, 4]] as const) {
      const m = market(ovr, seed);
      let w = m.w;
      for (let i = 0; i < 9 && pro(w).phase !== "season"; i++) w = act(w, m.p, pro(w).offers ? "wait" : W.now(w, m.p).todos[0]!.id === "p:retire" ? "play" : undefined);
      const l = pro(w).league, him = leagueMe(l, m.p)!;
      expect([ovr, him.t >= 0, him.st]).toEqual([ovr, true, "act"]);
      expect(him.k!.base.length + him.k!.s - l.season).toBe(1);
      expect(him.k!.base[0]! + him.k!.pro[0]!).toBeGreaterThan(ovr > 85 ? 5000 : 200);
      expect(rosterOf(l, him.t).filter((x) => x.st === "act").length).toBeLessThanOrEqual(53);
    }
  }, 240_000);
  it("a star stuck on a practice squad since before is up after the next week; somebody who belongs there stays", () => {
    for (const [ovr, st] of [[89, "act"], [61, "ps"]] as const) {
      const { w, p, league, me } = career("open: nfl rookie");
      me.st = "ps";
      me.k = { s: league.season, base: [260], pro: [0], gtd: [0] };
      delete me.inj;
      me.ovr = ovr;
      // (Three better ones before the second man, so he starts for nobody.)
      if (st === "ps") for (const x of league.players.filter((y) => y.t === me.t && y.p === me.p && y.id !== me.id && y.st === "act").slice(0, 4)) x.ovr = 88;
      const facts: Fact[] = [], notes: string[] = [];
      const low = Object.fromEntries(Object.entries(p.now).map(([k, v]) => [k, Math.round(v * 0.66)])) as typeof p.now;
      stepWeek(w, st === "ps" ? { ...p, now: low } : p, facts, notes);
      expect(leagueMe(league, p)!.st, String(ovr)).toBe(st);
      if (st === "act") expect(notes).toContain("Called up to the active roster.");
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
