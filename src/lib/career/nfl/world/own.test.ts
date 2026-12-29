/** Two old faults, mended (Dec 28, 2026 for new careers, Dec 29 for all): a title was filed twice, and the league signed his contracts for him. */
import { readFileSync } from "node:fs";
import { brotliDecompressSync, constants } from "node:zlib";
import { describe, expect, it } from "vitest";
import { aiExtend, aiResign } from "@/lib/rebuild/market";
import { startHoldouts } from "@/lib/rebuild/people";
import type { Contract } from "@/lib/rebuild/types";
import type { CareerSave, FiledFact, GameResult } from "../../contract";
import { hisPlace } from "../../his-place";
import { legacyCard } from "../../legacy-card";
import { eachTitleOnce, legacyOf } from "../../math";
import { hofVote, leagueMe, votedOn } from "./pro";
import type { NflWorld } from "./state";
import { testPlayer } from "./testkit";
import { footballWorld as W } from "./world";

const old = JSON.parse(brotliDecompressSync(readFileSync("src/lib/career/old/careers.br"), { params: { [constants.BROTLI_DECODER_PARAM_LARGE_WINDOW]: 1 } }).toString()) as Record<string, CareerSave>;
/** A career in the league, as it was saved, or as one made today. */
const career = (name: string, own: boolean) => {
  const s = structuredClone(old[name]!), w = s.world as unknown as NflWorld;
  if (own) w.own = true;
  return { s, w, p: s.player, league: w.pro!.league, me: leagueMe(w.pro!.league, s.player)! };
};
const titles = (f: readonly { k: string; v?: number | string }[]) => f.filter((x) => x.k === "title" && x.v === "pro").length;

describe("a title counts once", () => {
  /** He plays the championship game and wins it, and the season ends. */
  const win = (own: boolean) => {
    const { s, w, p, league, me } = career("open: nfl skipped", own), season = league.season;
    league.week = 22;
    league.schedule = [...league.schedule.filter((g) => !g.po), { id: "last", week: 22, h: me.t, a: (me.t + 1) % league.teams.length, po: 4 } as (typeof league.schedule)[number]];
    delete me.inj;
    const id = W.now(w, p).todos.find((t) => t.kind === "game")!.id;
    const r: GameResult = { ...W.sim(W.ask(w, p, id, "sim")), won: true, score: [27, 20] };
    delete r.injury;
    const night = W.played(w, p, id, r), end = W.act(night.world, p, "p:season-end");
    const facts: FiledFact[] = [...s.facts, ...[...night.facts, ...end.facts].map((f) => ({ ...f, s: season, at: 1 }))];
    return { night, end, facts, w: end.world, season };
  };
  it("every career files it on the night and not again, also one begun before; both read one", () => {
    for (const own of [true, false]) {
      const x = win(own), hist = W.history(x.w);
      expect([titles(x.night.facts), titles(x.end.facts), titles(x.w.factLog!)]).toEqual([1, 0, 1]);
      expect(hist.at(-1)!.finish).toBe("Champions");
      expect(legacyOf(x.facts, hist).parts.find((q) => q.t === "Championships")?.v).toBe(10);
      expect(legacyOf(votedOn(x.w.factLog!, hist), hist).parts.find((q) => q.t === "Championships")?.v).toBe(10);
      expect(hofVote(hist, x.w.factLog!, "WR").inputs.find((q) => q.k === "title")?.v).toBe(7);
      expect(legacyCard("nfl", "WR", x.facts, hist)!.won.find((q) => q.t === "Titles")?.n).toBe(1);
      expect(hisPlace({ sport: "nfl", first: "A", last: "B", num: "1", facts: x.facts, history: hist, colors: () => null }).trophies.find((q) => q.id === "title")!.years).toEqual([x.season]);
    }
  }, 60_000);
  it("one his team won while he was hurt is still filed at the season's end", () => {
    const { w, p, league, me } = career("open: nfl skipped", true);
    league.week = 23;
    league.champion = me.t;
    expect(titles(W.act(w, p, "p:season-end").facts)).toBe(1);
  }, 60_000);
  it("a career that has two of them twice has two, wherever it is read", () => {
    const s = old["v0: nfl retired"]!, w = s.world as unknown as NflWorld, hist = W.history(w);
    expect([titles(s.facts), titles(w.factLog!)]).toEqual([4, 4]);
    expect(titles(eachTitleOnce(s.facts))).toBe(2);
    expect(titles(eachTitleOnce(votedOn(w.factLog!, hist)))).toBe(2);
    expect(legacyCard("nfl", s.player.pos, s.facts, hist)!.won.find((q) => q.t === "Titles")?.n).toBe(2);
    // (Two college titles in two years, and a pro title the book has no season for, stay what they are.)
    expect(eachTitleOnce(votedOn([{ k: "title", v: "national" }, { k: "title", v: "national" }, { k: "title", v: "pro" }], []))).toHaveLength(3);
  });
  it("basketball, which files each once, loses none", () => {
    for (const [name, s] of Object.entries(old)) if (s.sport === "nba") expect(eachTitleOnce(s.facts), name).toEqual(s.facts);
  });
});

describe("his contract is his own", () => {
  const SEEDS = Array.from({ length: 12 }, (_, i) => i + 1);
  /** How many of twelve leagues change his deal in the summer window, or have him hold out. */
  const league = (own: boolean) => {
    const was = career("open: nfl star", own), id = was.me.id;
    const count = (k: (season: number) => Contract, exp: number, run: (l: typeof was.league) => void) => SEEDS.filter((seed) => {
      const { league: l, me } = { league: was.league, me: was.me };
      Object.assign(l, { seed, off: { stage: "resign", tags: {}, talks: {}, sheets: [] } });
      if (own) l.own = id;
      l.carry = l.teams.map(() => 200_000);
      Object.assign(me, { k: k(l.season), exp, age: 26, ovr: 90, t: was.w.pro!.t, st: "act" });
      delete me.ho;
      const before = JSON.stringify(me.k);
      run(l);
      return JSON.stringify(me.k) !== before || !!me.ho;
    }).length;
    const one = (s: number): Contract => ({ s, base: [1000], pro: [0], gtd: [0] });
    return [count(one, 5, (l) => aiExtend(l, -1)), count((s) => one(s - 1), 5, (l) => aiResign(l, -1)), count((s) => ({ ...one(s), base: [1000, 1000] }), 5, (l) => {
      // (Four a year at most: here nobody else is old enough to.)
      for (const x of l.players) if (x.id !== id) x.exp = 1;
      startHoldouts(l);
    })];
  };
  it("the league extends, re-signs and lets hold out anybody but him", () => {
    expect(league(true)).toEqual([0, 0, 0]);
    for (const n of league(false)) expect(n).toBeGreaterThan(0);
  }, 120_000);
  it("a new career goes into the last year of his deal with the deal he signed, and is asked when it is up", () => {
    const p0 = testPlayer("WR", 60);
    expect(W.create({ player: p0, seed: 1, year: 2026 }).own).toBe(true);
    for (const own of [true, false]) {
    const { w, p, me, league: l } = career("open: nfl traded", own);
    // (Between two seasons, one year to go.)
    me.k = { s: l.season, base: [9000, 9500], pro: [0, 0], gtd: [0, 0] };
    me.exp = 4;
    w.pro!.decided = ["trade"];
    const next = W.act(w, p, "p:camp-open").world, him = leagueMe(next.pro!.league, p)!;
    expect(next.pro!.league.season).toBe(l.season + 1);
    expect(him.t).toBeGreaterThanOrEqual(0);
    expect(him.k!.s + him.k!.base.length - 1).toBe(l.season + 1);
    next.pro!.phase = "decide";
    next.pro!.decided = [];
    expect(W.now(next, p).todos[0]?.id).toBe("p:contract");
    }
  }, 120_000);
});

describe("a title from before is never lost", () => {
  /** He wins the championship game. `before`: with the version that did not remember having filed it. */
  const final = (w: NflWorld, p: CareerSave["player"], before: boolean) => {
    const league = w.pro!.league, me = leagueMe(league, p)!;
    league.week = 22;
    league.schedule = [...league.schedule.filter((g) => !g.po), { id: "last", week: 22, h: me.t, a: (me.t + 1) % league.teams.length, po: 4 } as (typeof league.schedule)[number]];
    delete me.inj;
    const id = W.now(w, p).todos.find((t) => t.kind === "game")!.id, r: GameResult = { ...W.sim(W.ask(w, p, id, "sim")), won: true, score: [27, 20] };
    delete r.injury;
    const night = W.played(w, p, id, r).world as NflWorld;
    if (before) night.pro!.seen = night.pro!.seen.filter((x) => !x.startsWith("title:"));
    return W.act(night, p, "p:season-end").world as NflWorld;
  };
  const votes = (w: NflWorld) => hofVote(W.history(w), w.factLog!, "WR").inputs.find((q) => q.k === "title")?.v;
  it("won before the update and the season ended after it: filed twice as it was then, and still one", () => {
    const { w, p } = career("open: nfl skipped", false), end = final(w, p, true);
    expect(titles(end.factLog!)).toBe(2);
    expect(votes(end)).toBe(7);
  }, 60_000);
  it("one from before (filed twice) and one from now (filed once) are two, not three and not one", () => {
    const { w, p } = career("open: nfl skipped", false), one = final(w, p, true);
    one.pro!.league.season += 1;
    one.pro!.phase = "season";
    delete one.pro!.league.off;
    const two = final(one, p, false);
    expect(titles(two.factLog!)).toBe(3);
    expect(votes(two)).toBe(14);
  }, 60_000);
});
