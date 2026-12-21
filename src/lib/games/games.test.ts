import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it, vi } from "vitest";

// Building ratings for 40,000 football rows takes a few seconds on a cold run.
if (typeof (vi as { setConfig?: unknown }).setConfig === "function") vi.setConfig({ testTimeout: 180_000, hookTimeout: 180_000 });

import { dailySeed, hashString, makeRng } from "./rng";
import { indexPack, recordLine, type GamesPack, type PackIndex } from "./pack";
import { actualMargin, marginFrom, phi, teamFeatures } from "./strength";
import { applyAction, boardOptions, botRun, finishRun, replayRun, startRun, PerfectError, type PerfectAction, type PerfectConfig } from "./perfect";
import { applyBuild, builderNowFrom, buildersFor, dealPool, finishBuild, replayBuild, startBuild, type BuilderAction } from "./builder";
import { careerFacts, checkChain, higherSequence, makeChain, makeGrid, makeMatch, makePath, makeRank, mysteryTarget, mysteryTiles, nowFrom, rankScore, searchPlayers, statPacks } from "./knowledge";
import { fitsSlot, overall, ratingCache } from "./ratings";
import { statLine } from "../../components/games/stat-lines";
import { scoreSubmission } from "./verify";
import { liveStreak, nextStreak, streakPayouts } from "./rewards";
import { SPORT_GAMES, playoffCut, playoffName, type GameSport } from "./sports";
import { buildGamesPost, gamesPostPlan } from "../games-posts";
import { xPostText } from "../content-plan";

const packs = new Map<GameSport, PackIndex>();
function load(sport: GameSport): PackIndex {
  const hit = packs.get(sport);
  if (hit) return hit;
  const pack = JSON.parse(readFileSync(join(process.cwd(), "public", "games-data", `${sport}.v1.json`), "utf8")) as GamesPack;
  const idx = indexPack(pack);
  packs.set(sport, idx);
  return idx;
}

const findPlayer = (ix: PackIndex, name: string) => ix.pack.players.findIndex((p) => p.n === name);
const findTs = (ix: PackIndex, abbr: string, season: number) => ix.pack.ts.findIndex((t) => t.a === abbr && t.s === season);

describe("games rng", () => {
  it("is deterministic per seed and differs across seeds", () => {
    const a = makeRng(42);
    const b = makeRng(42);
    const c = makeRng(43);
    const xs = [a.next(), a.next(), a.next()];
    expect([b.next(), b.next(), b.next()]).toEqual(xs);
    expect(c.next()).not.toBe(xs[0]);
    expect(hashString("abc")).toBe(hashString("abc"));
    expect(dailySeed("2026-11-09", "grid", "nba")).not.toBe(dailySeed("2026-11-10", "grid", "nba"));
  });
  it("phi table matches the normal CDF", () => {
    expect(phi(0)).toBe(0.5);
    expect(phi(1.96)).toBeCloseTo(0.975, 3);
    expect(phi(-1)).toBeCloseTo(0.1587, 3);
    expect(phi(9)).toBe(1);
  });
  it("names playoff runs by the wins they need", () => {
    expect(playoffName("nba")).toBe("98-0");
    expect(playoffName("nfl")).toBe("20-0");
  });
});

describe.each(["nba", "nfl", "wnba"] as const)("%s pack", (sport) => {
  const ix = load(sport);
  it("covers every season with one champion each", () => {
    expect(ix.seasons.length).toBeGreaterThanOrEqual(sport === "nfl" ? 27 : sport === "nba" ? 24 : 23);
    for (const s of ix.seasons) {
      const champs = (ix.tsBySeason.get(s) ?? []).filter((t) => ix.pack.ts[t]?.po === 4);
      // The 2020-21 WNBA bubble and current season can lack playoff rows; every other season has one champion.
      if (s === ix.seasons[ix.seasons.length - 1]) continue;
      expect(champs.length).toBeLessThanOrEqual(1);
    }
    expect(ix.champions.size).toBeGreaterThanOrEqual(ix.seasons.length - 2);
  });
  it("only keeps real teams (no All-Star sides)", () => {
    const len = SPORT_GAMES[sport].seasonGames;
    for (const t of ix.pack.ts) if (t.s !== ix.live) expect(t.g).toBeGreaterThanOrEqual(Math.min(len, 34) * 0.4);
  });
  it("passes the ship test on held-out seasons", () => {
    const limit = sport === "nfl" ? 2.0 : sport === "nba" ? 5.5 : 4;
    expect(ix.pack.model.heldOutMaeWins).toBeGreaterThan(0);
    expect(ix.pack.model.heldOutMaeWins).toBeLessThanOrEqual(limit);
  });
  it("rates the best real teams near the top and the worst near the bottom", () => {
    const preds = ix.pack.ts.map((_, i) => ({ i, pred: marginFrom(ix.pack.model, teamFeatures(ix, i)), act: actualMargin(ix, i) }));
    const byPred = [...preds].sort((a, b) => b.pred - a.pred);
    const bestActual = [...preds].sort((a, b) => b.act - a.act)[0]!;
    const rank = byPred.findIndex((p) => p.i === bestActual.i);
    expect(rank).toBeLessThan(preds.length * 0.05);
    const worstActual = [...preds].sort((a, b) => a.act - b.act)[0]!;
    expect(byPred.findIndex((p) => p.i === worstActual.i)).toBeGreaterThan(preds.length * 0.85);
  });
  it("calibrated perfect seasons near the target", () => {
    const cal = ix.pack.model.calibration;
    expect(cal.runs).toBeGreaterThan(300);
    expect(cal.botPerfect).toBeGreaterThan(cal.target / 3);
    expect(cal.botPerfect).toBeLessThan(cal.target * 3);
  });
});

describe("ratings make sense", () => {
  it("puts recognised MVP seasons at the top", () => {
    const nba = load("nba");
    const curry = findPlayer(nba, "Stephen Curry");
    const row2016 = (nba.byPlayer[curry] ?? []).find((i) => nba.pack.ts[nba.rows[i]!.ts]!.s === 2016)!;
    expect(overall(nba, row2016)).toBeGreaterThanOrEqual(97);
    const nfl = load("nfl");
    const brady = findPlayer(nfl, "Tom Brady");
    const row2007 = (nfl.byPlayer[brady] ?? []).find((i) => nfl.pack.ts[nfl.rows[i]!.ts]!.s === 2007)!;
    expect(overall(nfl, row2007)).toBeGreaterThanOrEqual(97);
  });
  it("knows the 73-9 Warriors and the 16-0 Patriots", () => {
    const nba = load("nba");
    const gsw = findTs(nba, "GS", 2016);
    expect(recordLine(nba.pack.ts[gsw]!)).toBe("73-9");
    const nfl = load("nfl");
    const ne = findTs(nfl, "NE", 2007);
    expect(recordLine(nfl.pack.ts[ne]!)).toBe("16-0");
  });
});

describe.each(["nba", "nfl"] as const)("%s Perfect Season", (sport) => {
  const ix = load(sport);
  const config: PerfectConfig = { sport, seed: 123456, mode: "classic", era: "all", playoffs: true };
  it("replays to the same draft, record and season", () => {
    const state = botRun(ix, config);
    expect(state.phase).toBe("done");
    expect(state.picks.length).toBe(SPORT_GAMES[sport].slots.length);
    // Rebuild the action list from the picks and replay it.
    const actions: PerfectAction[] = state.picks.map((p) => ({ t: "pick", row: p.row, slot: p.slot }));
    if (SPORT_GAMES[sport].coach) actions.push({ t: "coach" });
    const again = replayRun(ix, config, actions);
    expect(again.picks).toEqual(state.picks);
    const r1 = finishRun(ix, state);
    const r2 = finishRun(ix, again);
    expect(r1.record).toBe(r2.record);
    expect(r1.projected.wins).toBe(r2.projected.wins);
    expect(r1.season.games.map((g) => g.us)).toEqual(r2.season.games.map((g) => g.us));
  });
  it("refuses picks that aren't on the board or don't fit the spot", () => {
    const s = startRun(ix, config);
    const opts = boardOptions(ix, s);
    expect(opts.length).toBeGreaterThan(0);
    const off = ix.rows.find((r) => r.ts !== s.board)!;
    expect(() => applyAction(ix, s, { t: "pick", row: off.i, slot: opts[0]!.slots[0]! })).toThrow(PerfectError);
    const wrongSlot = SPORT_GAMES[sport].slots.map((x) => x.key).find((k) => !opts[0]!.slots.includes(k) && SPORT_GAMES[sport].slots.find((x) => x.key === k)!.fits.length);
    if (wrongSlot) expect(() => applyAction(ix, s, { t: "pick", row: opts[0]!.row, slot: wrongSlot })).toThrow(PerfectError);
  });
  it("uses re-spins once each", () => {
    let s = startRun(ix, config);
    s = applyAction(ix, s, { t: "skipTeam" });
    expect(() => applyAction(ix, s, { t: "skipTeam" })).toThrow(PerfectError);
    s = applyAction(ix, s, { t: "skipSeason" });
    expect(s.skipsSeason).toBe(0);
  });
  it("keeps the salary cap", () => {
    const s = startRun(ix, { ...config, mode: "cap" });
    expect(s.budget).toBeGreaterThan(0);
    const st = botRun(ix, { ...config, mode: "cap", seed: 99 });
    const spent = st.picks.reduce((n, p) => n + p.price, 0);
    expect(spent).toBeLessThanOrEqual(sport === "nfl" ? 160 : 130);
  });
  it("scores a submission the same way the server will", () => {
    const state = botRun(ix, { ...config, mode: "daily", seed: dailySeed("2026-11-09", "perfect", sport), playoffs: false });
    const actions: PerfectAction[] = state.picks.map((p) => ({ t: "pick", row: p.row, slot: p.slot }));
    if (SPORT_GAMES[sport].coach) actions.push({ t: "coach" });
    const scored = scoreSubmission(ix, { game: "perfect", config: state.config, actions });
    expect(scored.score).toBeGreaterThan(0.25);
    expect(scored.line).toMatch(/^\d+-\d+(-0)? · /);
  });
  it("bot drafts win a lot but rarely everything", () => {
    let wins = 0;
    let perfect = 0;
    const n = 60;
    for (let i = 0; i < n; i++) {
      const st = botRun(ix, { ...config, seed: 1000 + i, playoffs: false });
      const r = finishRun(ix, st);
      wins += r.season.wins;
      if (r.perfect) perfect++;
    }
    const avg = wins / n / SPORT_GAMES[sport].seasonGames;
    expect(avg).toBeGreaterThan(0.6);
    expect(avg).toBeLessThan(0.97);
    expect(perfect).toBeLessThan(n * 0.2);
  });
});

describe.each(["nba", "nfl"] as const)("%s playoffs", (sport) => {
  const ix = load(sport);
  it("follow the season only when the team makes the cut, and name how it ended", () => {
    let made = 0;
    let missed = 0;
    for (let i = 0; i < 40; i++) {
      const st = botRun(ix, { sport, seed: 5000 + i * 31, mode: "classic", era: "all", playoffs: false });
      const r = finishRun(ix, st);
      if (r.season.wins >= playoffCut(sport)) {
        made++;
        expect(r.season.playoffs).not.toBeNull();
        expect(r.playoffs === "Champions" || r.playoffs.startsWith("Lost in the ")).toBe(true);
      } else {
        missed++;
        expect(r.season.playoffs).toBeNull();
        expect(r.playoffs).toBe("Missed the playoffs");
      }
      if (r.flawless) expect(r.record).toBe(playoffName(sport));
    }
    expect(made).toBeGreaterThan(0);
    void missed;
  });
});

describe("basketball ratings follow real value", () => {
  const ix = load("nba");
  const rowOf = (name: string, season: number) => {
    const p = findPlayer(ix, name);
    return (ix.byPlayer[p] ?? []).find((i) => ix.pack.ts[ix.rows[i]!.ts]!.s === season)!;
  };
  it("a 37-minute star outrates a role player on the same team", () => {
    expect(overall(ix, rowOf("Kevin Durant", 2025))).toBeGreaterThan(overall(ix, rowOf("Tyus Jones", 2025)) + 6);
    expect(overall(ix, rowOf("Devin Booker", 2025))).toBeGreaterThan(overall(ix, rowOf("Tyus Jones", 2025)));
  });
  it("only a handful of players a season reach 90", () => {
    const rows = ix.rows.filter((r) => ix.pack.ts[r.ts]!.s === 2025);
    const ninety = rows.filter((r) => overall(ix, r.i) >= 90).length;
    expect(ninety).toBeLessThan(40);
    expect(ninety).toBeGreaterThan(8);
  });
});

describe.each(["nba", "nfl", "wnba"] as const)("%s Build-a-Player", (sport) => {
  const ix = load(sport);
  for (const v of buildersFor(sport)) {
    it(`${v.label} replays and finishes`, () => {
      const config = { sport, version: v.key, seed: 777, career: true };
      let s = startBuild(ix, config);
      const actions: BuilderAction[] = [{ t: "pass" }];
      s = applyBuild(ix, s, { t: "pass" });
      for (const skill of v.skills) {
        actions.push({ t: "take", skill: skill.key });
        s = applyBuild(ix, s, { t: "take", skill: skill.key });
      }
      expect(s.done).toBe(true);
      const again = replayBuild(ix, config, actions);
      expect(again.taken).toEqual(s.taken);
      const r = finishBuild(ix, s, ratingCache(ix).value);
      expect(r.overall).toBeGreaterThanOrEqual(40);
      expect(r.overall).toBeLessThanOrEqual(99);
      expect(r.career?.length).toBe(15);
      expect(r.comp).toBeGreaterThanOrEqual(0);
    });
    it(`${v.label}: the Now wheel only lands on recent starter-level seasons`, () => {
      const from = builderNowFrom(ix);
      const list = dealPool(ix, v, "now");
      expect(list.length).toBeGreaterThan(20);
      for (const i of list) {
        expect(ix.pack.ts[ix.rows[i]!.ts]!.s).toBeGreaterThanOrEqual(from);
        expect(overall(ix, i)).toBeGreaterThanOrEqual(75);
      }
      const s = startBuild(ix, { sport, version: v.key, seed: 99, career: false, pool: "now" });
      expect(list).toContain(s.board);
    });
  }
});

describe.each(["nba", "nfl", "wnba"] as const)("%s knowledge games", (sport) => {
  const ix = load(sport);
  it("Mystery: the right guess lights every tile", () => {
    const t = mysteryTarget(ix, 5, "all");
    expect(mysteryTiles(ix, t, t).every((x) => x.state === "hit")).toBe(true);
    const s = scoreSubmission(ix, { game: "mystery", seed: 5, pool: "all", guesses: [t] });
    expect(s.score).toBe(8);
  });
  it("Grid: every square has at least three answers", () => {
    for (const seed of [1, 2, 3]) {
      const g = makeGrid(ix, seed);
      for (const line of g.answers) for (const cell of line) expect(cell.length).toBeGreaterThanOrEqual(3);
    }
  });
  it("Career Path: a path of 3+ teams and four clues", () => {
    const p = makePath(ix, 11, 1);
    expect(p.stops.length).toBeGreaterThanOrEqual(3);
    expect(p.clues.length).toBe(4);
  });
  it("Chain: the best path checks out and a broken one doesn't", () => {
    const c = makeChain(ix, 21);
    expect(c.best).toBeGreaterThanOrEqual(2);
    expect(checkChain(ix, c, c.bestPath).ok).toBe(true);
    expect(checkChain(ix, c, [c.from, c.to]).ok).toBe(false);
  });
  it("Higher or Lower never repeats a value back to back", () => {
    const seq = higherSequence(ix, 3, sport === "nfl" ? "ryd" : "ppg");
    expect(seq.length).toBeGreaterThan(30);
    for (let i = 1; i < seq.length; i++) expect(seq[i]!.value).not.toBe(seq[i - 1]!.value);
  });
  it("Stat Match and Blind Rank give distinct values and a perfect score for the true order", () => {
    const m = makeMatch(ix, 8);
    expect(new Set(m.entries.map((e) => e.value)).size).toBe(6);
    const r = makeRank(ix, 8);
    const truth = r.entries.map((_, i) => i).sort((a, b) => r.entries[b]!.value - r.entries[a]!.value);
    expect(rankScore(r, truth).score).toBe(10);
  });
  it("Today's players: every puzzle sticks to players from the last two seasons", () => {
    const from = nowFrom(ix);
    const facts = careerFacts(ix);
    const active = (p: number) => (facts[p]?.last ?? 0) >= from;
    expect(active(mysteryTarget(ix, 12, "current"))).toBe(true);
    const g = makeGrid(ix, 4, 3, "now");
    for (const line of g.answers) for (const cell of line) for (const p of cell) expect(active(p)).toBe(true);
    const c = makeChain(ix, 7, "now");
    expect(active(c.from) && active(c.to)).toBe(true);
    for (const e of makeMatch(ix, 3, "now").entries) expect(e.season).toBeGreaterThanOrEqual(from);
    for (const e of makeRank(ix, 3, 5, "now").entries) expect(e.season).toBeGreaterThanOrEqual(from);
    expect(active(makePath(ix, 6, 1, "now").target)).toBe(true);
  });
  it("search finds players by part of a name", () => {
    const name = ix.pack.players[mysteryTarget(ix, 9, "legends")]!.n;
    const hits = searchPlayers(ix, name.split(" ").slice(-1)[0]!);
    expect(hits.some((h) => h.name === name)).toBe(true);
  });
});

// ---------- every sport ----------

const NEW_SPORTS = (["mlb", "nhl", "ncaaf", "ncaam", "ncaaw"] as const).filter((s) => existsSync(join(process.cwd(), "public", "games-data", `${s}.v1.json`)));

describe.each(NEW_SPORTS)("%s pack", (sport) => {
  const ix = load(sport);
  it("has seasons, teams with records, and one champion a season (where there was one)", () => {
    expect(ix.seasons.length).toBeGreaterThan(8);
    const champs = new Map<number, number>();
    for (const i of ix.champions) champs.set(ix.pack.ts[i]!.s, (champs.get(ix.pack.ts[i]!.s) ?? 0) + 1);
    for (const n of champs.values()) expect(n).toBe(1);
    // Seasons without a champion: no World Series in 1901, 1902, 1904 and 1994; no college tournaments in 2020.
    expect(champs.size).toBeGreaterThanOrEqual(ix.seasons.length - 4);
  });
  it("fits real teams better than guessing the average", () => {
    const m = ix.pack.model;
    const spread = ix.pack.ts.map((_, i) => Math.abs(actualMargin(ix, i)));
    const avg = spread.reduce((a, b) => a + b, 0) / spread.length;
    expect(m.heldOutMaeMargin).toBeLessThan(avg * 0.8);
  });
  it("Perfect Season replays, plays a season and a cut-based playoff", () => {
    const config: PerfectConfig = { sport, seed: 4242, mode: "classic", era: "all", playoffs: false };
    const st = botRun(ix, config);
    expect(st.phase).toBe("done");
    expect(st.picks.length).toBe(SPORT_GAMES[sport].slots.length);
    const actions: PerfectAction[] = st.picks.map((p) => ({ t: "pick", row: p.row, slot: p.slot }));
    if (SPORT_GAMES[sport].coach) actions.push({ t: "coach" });
    const scored = scoreSubmission(ix, { game: "perfect", config, actions });
    const r = finishRun(ix, st);
    expect(scored.line.startsWith(r.record)).toBe(true);
    expect(r.season.games.length).toBe(SPORT_GAMES[sport].seasonGames);
    expect(r.season.playoffs === null).toBe(r.season.wins < playoffCut(sport));
  });
  it("every slot can be filled from real boards", () => {
    for (const slot of SPORT_GAMES[sport].slots) {
      const any = ix.rows.some((r) => fitsSlot(ix, r.i, slot.key));
      expect(any).toBe(true);
    }
  });
  for (const v of buildersFor(sport)) {
    it(`${v.label} finishes with a stat line`, () => {
      let s = startBuild(ix, { sport, version: v.key, seed: 31, career: true, pool: "now" });
      for (const skill of v.skills) s = applyBuild(ix, s, { t: "take", skill: skill.key });
      const r = finishBuild(ix, s, ratingCache(ix).value);
      expect(r.season.line.length).toBeGreaterThan(3);
      expect(r.career?.length).toBe(15);
      for (const l of r.season.line) expect(l.value).not.toMatch(/NaN|Infinity/);
    });
  }
  it("knowledge games build for today's players and all-time", () => {
    for (const scope of ["now", "all"] as const) {
      const g = makeGrid(ix, 3, 3, scope);
      expect(g.cols.length).toBe(3);
      expect(makeMatch(ix, 5, scope).entries.length).toBe(6);
      expect(makeRank(ix, 5, 5, scope).entries.length).toBe(5);
      expect(higherSequence(ix, 9, statPacks(sport)[0]!.key, 80, scope).length).toBeGreaterThan(20);
      const p = makePath(ix, 7, 1, scope);
      expect(p.stops.length).toBeGreaterThanOrEqual(1);
    }
    const t = mysteryTarget(ix, 5, "current");
    expect(mysteryTiles(ix, t, t).every((x) => x.state === "hit")).toBe(true);
    expect(ix.pack.players[t]!.p).not.toBe("DEF");
  });
  it("stat lines read cleanly", () => {
    for (const r of ix.rows.slice(0, 400)) expect(statLine(ix, r.i)).not.toMatch(/NaN|undefined|Infinity/);
  });
});

describe("Games posts for the content calendar", () => {
  it("a week's three Games posts are three different games", () => {
    const sports = ["nba", "nfl", "nhl"] as const;
    for (const day of ["2026-11-09", "2026-11-16", "2027-01-04"]) {
      const games = [0, 1, 2].map((slot) => gamesPostPlan(day, sports, slot).game);
      expect(new Set(games).size).toBe(3);
    }
  });
  it("only picks a sport in season when one is", () => {
    expect(["nba", "nhl", "nfl", "ncaaf", "ncaam"]).toContain(gamesPostPlan("2026-11-13", ["nba", "nhl", "nfl", "ncaaf", "ncaam", "mlb", "wnba"], 1).sport);
    expect(["mlb", "wnba"]).toContain(gamesPostPlan("2026-07-10", ["nba", "nfl", "mlb", "wnba"], 0).sport);
  });
  it.each(["grid", "perfect", "mystery", "higher"] as const)("%s post reads cleanly and fits an X post", (game) => {
    for (const sport of ["nba", "nfl"] as const) {
      const post = buildGamesPost(load(sport), game, "2026-11-09");
      expect(post.headline.length).toBeGreaterThan(8);
      expect(post.lines.length).toBeGreaterThan(0);
      for (const l of [post.headline, ...post.lines, ...post.bullets]) expect(l).not.toMatch(/undefined|NaN/);
      const x = xPostText("app_games", post.headline, [], post.lines.join(" · "), sport, post.ask);
      expect(x.length).toBeLessThanOrEqual(280);
      expect(x).toContain(post.headline);
    }
  });
  it("today's Grid post shows today's real Daily Grid", () => {
    const ix = load("nba");
    const post = buildGamesPost(ix, "grid", "2026-11-09");
    const g = makeGrid(ix, dailySeed("2026-11-09", "grid", "nba"), 3, "now");
    const first = g.cols[0]!;
    expect(post.bullets[0]).toContain(first.team !== undefined ? ix.pack.teams[first.team]!.n : first.label);
  });
});

describe("games streaks", () => {
  it("counts consecutive days and resets after a gap", () => {
    expect(nextStreak(null, "2026-11-09", 0)).toBe(1);
    expect(nextStreak("2026-11-08", "2026-11-09", 4)).toBe(5);
    expect(nextStreak("2026-11-09", "2026-11-09", 5)).toBe(5);
    expect(nextStreak("2026-11-06", "2026-11-09", 5)).toBe(1);
  });
  it("pays 7 once and every 30", () => {
    expect(streakPayouts(6, 7).map((p) => p.amount)).toEqual([100]);
    expect(streakPayouts(29, 30).map((p) => p.amount)).toEqual([400]);
    expect(streakPayouts(8, 9)).toEqual([]);
  });
});

describe("games seasons in progress", () => {
  it("a live season shows up in the knowledge games but never in drafts or stat comparisons", () => {
    for (const sport of (["nfl", "nba", "nhl", "ncaaf"] as const).filter((s) => existsSync(join(process.cwd(), "public", "games-data", `${s}.v1.json`)))) {
      const ix = load(sport);
      if (!ix.live) continue;
      expect(ix.lastFull).toBeLessThan(ix.live);
      expect(ix.fullSeasons).not.toContain(ix.live);
      // Drafts.
      for (const seed of [1, 2, 3]) {
        const st = botRun(ix, { sport, seed, mode: "classic", era: "all", playoffs: false });
        for (const p of st.picks) expect(ix.pack.ts[ix.rows[p.row]!.ts]!.s).not.toBe(ix.live);
      }
      for (const v of buildersFor(sport)) for (const pool of ["now", "all"] as const) for (const ri of dealPool(ix, v, pool)) expect(ix.pack.ts[ix.rows[ri]!.ts]!.s).not.toBe(ix.live);
      // Stat comparisons use finished seasons.
      for (const pack of statPacks(sport).slice(0, 2)) for (const item of higherSequence(ix, 5, pack.key, 40, "now")) expect(item.season).not.toBe(ix.live);
      // Players whose newest season is the live one count as current.
      expect(careerFacts(ix).some((f) => f.last === ix.live)).toBe(true);
      expect(nowFrom(ix)).toBe(ix.lastFull - 1);
    }
  });
  it("MLB runs through the latest finished season with recent awards", () => {
    const ix = load("mlb");
    expect(ix.lastFull).toBeGreaterThanOrEqual(2025);
    const judge = ix.pack.players.findIndex((p) => p.n === "Aaron Judge" && p.e);
    expect(judge).toBeGreaterThanOrEqual(0);
    expect(ix.mvpKeys.has(`2025-${judge}`)).toBe(true);
    const dodgers2024 = ix.pack.ts.find((t) => t.s === 2024 && t.po === 4);
    expect(dodgers2024?.n).toBe("Los Angeles Dodgers");
  });
});

describe("the streak shown on the Games home (Dec 21, 2026)", () => {
  it("counts only if the last daily was today or yesterday, and warns when today's is still to play", () => {
    expect(liveStreak("2026-12-21", "2026-12-21", 5)).toEqual({ streak: 5, atRisk: false });
    expect(liveStreak("2026-12-20", "2026-12-21", 5)).toEqual({ streak: 5, atRisk: true });
    expect(liveStreak("2026-12-18", "2026-12-21", 5)).toEqual({ streak: 0, atRisk: false });
    expect(liveStreak(null, "2026-12-21", 3)).toEqual({ streak: 0, atRisk: false });
    // Across a month and a year end.
    expect(liveStreak("2026-12-31", "2027-01-01", 9)).toEqual({ streak: 9, atRisk: true });
  });
});
