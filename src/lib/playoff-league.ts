/**
 * Playoff Leagues (pure, tested in tests/playoff-league.test.ts). When a
 * league's season ends, the same members start a new league that drafts only
 * from the 14 NFL playoff teams and plays a head-to-head bracket through the
 * Super Bowl. Plan: Claude doc "BB Sports — Playoff Leagues Plan".
 *
 * Weeks: the app numbers the NFL postseason as weeks 19–22 so every week-keyed
 * table (lineups, stats, projections, matchups, nfl_games) works unchanged:
 *   19 Wild Card · 20 Divisional · 21 Conference · 22 Super Bowl
 * ESPN calls those seasontype 3, weeks 1, 2, 3 and 5 (4 is the Pro Bowl);
 * Sleeper calls them post weeks 1–4.
 *
 * Bracket: seeds from the regular-season finish, draft in reverse seed order,
 * top seeds get byes when the field isn't a power of two, ties go to the
 * higher seed, and the final adds two NFL weeks so it never hangs on whoever
 * has Super Bowl players. Teams out of the title race still play every week
 * (a third-place game and consolation games); places below 4th go by total
 * playoff points. Nothing here is random or reads a clock.
 */
import { seedOrder } from "./playoff-mode";

export const PLAYOFF_FORMAT = "playoff";
export const PLAYOFF_WEEKS = [19, 20, 21, 22] as const;
export type PlayoffWeek = (typeof PLAYOFF_WEEKS)[number];

export const PLAYOFF_WEEK_NAME: Record<PlayoffWeek, string> = { 19: "Wild Card", 20: "Divisional", 21: "Conference", 22: "Super Bowl" };

export const MIN_TEAMS = 4;
export const MAX_TEAMS = 10;

/** One-tap default lineup: QB, 2 RB, 2 WR, TE, FLEX, K, DEF + 5 bench = 14 players. */
export const PLAYOFF_ROSTER = { QB: 1, RB: 2, WR: 2, TE: 1, FLEX: 1, K: 1, DEF: 1, BENCH: 5 } as const;
export const PLAYOFF_ROSTER_SIZE = Object.values(PLAYOFF_ROSTER).reduce((a, b) => a + b, 0);

/** FAAB every team starts the playoffs with (FAAB leagues only). */
export const PLAYOFF_FAAB = 100;

/** BB Points (Cory, Nov 17 2026): paid once per league. */
export const PLAYOFF_POINTS = { win: 75, champion: 500, runnerUp: 250, third: 150, mostPoints: 150 } as const;

export function isPlayoffWeek(week: number): week is PlayoffWeek {
  return (PLAYOFF_WEEKS as readonly number[]).includes(week);
}

/** ESPN scoreboard week (seasontype 3) for an app playoff week. */
export function espnPostWeek(week: PlayoffWeek): number {
  return week === 22 ? 5 : week - 18;
}

/** Sleeper post-season week (1–4) for an app playoff week. */
export function sleeperPostWeek(week: PlayoffWeek): number {
  return week - 18;
}

/** The app week for an ESPN post-season week (the Pro Bowl, week 4, has none). */
export function appWeekForEspnPost(espnWeek: number): PlayoffWeek | null {
  if (espnWeek === 5) return 22;
  if (espnWeek >= 1 && espnWeek <= 3) return (espnWeek + 18) as PlayoffWeek;
  return null;
}

/* ---------------------------------------------------------------- the field */

export type Conference = "AFC" | "NFC";

export interface FieldTeam {
  /** NFL team code as the app stores it (e.g. "KC"). */
  team: string;
  conference: Conference;
  /** 1–7 within the conference. */
  seed: number;
}

export interface NflPlayoffGame {
  week: PlayoffWeek;
  home: string;
  away: string;
  /** Final scores; null while not final. */
  homeScore: number | null;
  awayScore: number | null;
}

/** Winner of a finished NFL game, else null. */
export function nflWinner(g: NflPlayoffGame): string | null {
  if (g.homeScore == null || g.awayScore == null || g.homeScore === g.awayScore) return null;
  return g.homeScore > g.awayScore ? g.home : g.away;
}

/** Teams knocked out so far, each with the week it lost. */
export function eliminated(games: NflPlayoffGame[]): Map<string, PlayoffWeek> {
  const out = new Map<string, PlayoffWeek>();
  for (const g of games) {
    const w = nflWinner(g);
    if (!w) continue;
    const loser = w === g.home ? g.away : g.home;
    if (!out.has(loser)) out.set(loser, g.week);
  }
  return out;
}

/** A player can be added in a Playoff League only if his team is in the field and not knocked out. */
export function canAddPlayer(team: string, field: FieldTeam[], out: Map<string, PlayoffWeek>): boolean {
  return field.some((f) => f.team === team) && !out.has(team);
}

/** Does this team play (not bye, not out) in the given week? Week 19: the two #1 seeds have byes. */
export function playsInWeek(team: string, week: PlayoffWeek, field: FieldTeam[], out: Map<string, PlayoffWeek>): boolean {
  const f = field.find((x) => x.team === team);
  if (!f) return false;
  const lostIn = out.get(team);
  if (lostIn !== undefined && lostIn < week) return false;
  if (week === 19 && f.seed === 1) return false;
  return true;
}

/**
 * Chance each NFL team reaches each round, and how many games it's expected
 * to play (Wild Card through the Super Bowl). `rating` is any strength number
 * (points per game margin works); missing ratings default from the seed. The
 * higher seed hosts and gets a small edge. Exact: every outcome is enumerated.
 */
export function expectedGames(field: FieldTeam[], rating: Map<string, number> = new Map(), out: Map<string, PlayoffWeek> = new Map()): Map<string, { games: number; reach: Record<PlayoffWeek, number> }> {
  const r = (t: FieldTeam) => rating.get(t.team) ?? (8 - t.seed) * 1.2;
  const pWin = (a: FieldTeam, b: FieldTeam) => {
    // Already decided games win/lose for sure.
    if (out.has(b.team) && !out.has(a.team)) return 1;
    if (out.has(a.team) && !out.has(b.team)) return 0;
    const home = a.seed < b.seed ? 1.5 : a.seed > b.seed ? -1.5 : 0;
    return 1 / (1 + Math.exp(-(r(a) - r(b) + home) / 6));
  };
  const res = new Map<string, { games: number; reach: Record<PlayoffWeek, number> }>();
  for (const t of field) res.set(t.team, { games: 0, reach: { 19: t.seed === 1 ? 0 : 1, 20: 0, 21: 0, 22: 0 } });
  const confChamp = new Map<Conference, Map<string, number>>();

  for (const conf of ["AFC", "NFC"] as const) {
    const s = (n: number) => field.find((t) => t.conference === conf && t.seed === n);
    const seeds = [1, 2, 3, 4, 5, 6, 7].map(s);
    const champ = new Map<string, number>();
    confChamp.set(conf, champ);
    if (seeds.some((x) => !x)) continue;
    const [s1, s2, s3, s4, s5, s6, s7] = seeds as FieldTeam[];
    const wc: Array<[FieldTeam, FieldTeam]> = [[s2!, s7!], [s3!, s6!], [s4!, s5!]];
    // 8 Wild Card outcomes.
    for (let m = 0; m < 8; m += 1) {
      let p = 1;
      const winners: FieldTeam[] = [];
      wc.forEach(([a, b], i) => { const aw = ((m >> i) & 1) === 0; const pa = pWin(a, b); p *= aw ? pa : 1 - pa; winners.push(aw ? a : b); });
      if (p === 0) continue;
      for (const w of winners) res.get(w.team)!.reach[20] += p;
      res.get(s1!.team)!.reach[20] += p;
      // Divisional: #1 hosts the lowest seed left; the other two meet.
      const left = [...winners].sort((a, b) => a.seed - b.seed);
      const div: Array<[FieldTeam, FieldTeam]> = [[s1!, left[2]!], [left[0]!, left[1]!]];
      for (let d = 0; d < 4; d += 1) {
        let q = p;
        const dw: FieldTeam[] = [];
        div.forEach(([a, b], i) => { const aw = ((d >> i) & 1) === 0; const pa = pWin(a, b); q *= aw ? pa : 1 - pa; dw.push(aw ? a : b); });
        if (q === 0) continue;
        for (const w of dw) res.get(w.team)!.reach[21] += q;
        const [x, y] = dw.sort((a, b) => a.seed - b.seed) as [FieldTeam, FieldTeam];
        const px = pWin(x, y);
        champ.set(x.team, (champ.get(x.team) ?? 0) + q * px);
        champ.set(y.team, (champ.get(y.team) ?? 0) + q * (1 - px));
      }
    }
  }
  for (const m of confChamp.values()) for (const [t, p] of m) res.get(t)!.reach[22] += p;
  for (const v of res.values()) v.games = v.reach[19] + v.reach[20] + v.reach[21] + v.reach[22];
  return res;
}

/* -------------------------------------------------------------- the bracket */

export interface BracketRound {
  /** "Round 1" · "Quarterfinal" · "Semifinal" · "Championship". */
  name: string;
  /** App weeks whose points add up for this round's matchups. */
  weeks: PlayoffWeek[];
}

/** How a field of 4–10 teams fits into the four NFL weeks. */
export function bracketPlan(teams: number): { size: number; rounds: BracketRound[] } {
  const n = Math.max(MIN_TEAMS, Math.min(MAX_TEAMS, Math.floor(teams)));
  if (n <= 4) return { size: 4, rounds: [{ name: "Semifinal", weeks: [19, 20] }, { name: "Championship", weeks: [21, 22] }] };
  if (n <= 8) return { size: 8, rounds: [{ name: "Quarterfinal", weeks: [19] }, { name: "Semifinal", weeks: [20] }, { name: "Championship", weeks: [21, 22] }] };
  return { size: 16, rounds: [{ name: "Round 1", weeks: [19] }, { name: "Quarterfinal", weeks: [20] }, { name: "Semifinal", weeks: [21] }, { name: "Championship", weeks: [22] }] };
}

/**
 * Seeds for the members who joined: their regular-season finish first, in
 * order; anyone without one goes after them in a fixed order from `key`.
 */
export function seedTeams(standingOrder: string[], joined: string[], key = ""): string[] {
  const set = new Set(joined);
  const ranked = standingOrder.filter((t) => set.has(t));
  const rest = joined.filter((t) => !ranked.includes(t)).sort((a, b) => hash(`${key}:${a}`) - hash(`${key}:${b}`) || a.localeCompare(b));
  return [...ranked, ...rest];
}

/** Draft order: reverse of the seeds (the last seed picks first). */
export function playoffDraftOrder(seeded: string[]): string[] {
  return [...seeded].reverse();
}

export type Scores = Map<string, Partial<Record<PlayoffWeek, number>>>;

export interface Matchup {
  key: string;
  kind: "bracket" | "third" | "consolation";
  round: string;
  weeks: PlayoffWeek[];
  home: string;
  away: string;
  homeSeed: number;
  awaySeed: number;
  /** Null until every week of the matchup is final. */
  winner: string | null;
}

export interface BracketState {
  matchups: Matchup[];
  /** Teams sitting out a bracket round on a bye, by round name. */
  byes: Record<string, string[]>;
  champion: string | null;
  runnerUp: string | null;
  third: string | null;
  /** Final places 1…n once the playoffs are over (else empty). */
  places: string[];
  /** Most total points across all four weeks (null until done; ties to the higher seed). */
  mostPoints: string | null;
}

const sum = (scores: Scores, team: string, weeks: readonly PlayoffWeek[]) => weeks.reduce((n, w) => n + (scores.get(team)?.[w] ?? 0), 0);

/**
 * The whole bracket from the seeds and the scores of finished weeks
 * (`doneWeeks`). Later rounds appear as soon as the round before is decided.
 */
export function bracketState(seeded: string[], scores: Scores, doneWeeks: readonly PlayoffWeek[]): BracketState {
  const n = seeded.length;
  const plan = bracketPlan(n);
  const seedOf = new Map(seeded.map((t, i) => [t, i + 1]));
  const done = new Set(doneWeeks);
  const decided = (weeks: readonly PlayoffWeek[]) => weeks.every((w) => done.has(w));
  const matchups: Matchup[] = [];
  const byes: Record<string, string[]> = {};
  const loserOf = new Map<string, string>();

  let slots: Array<string | null> = seedOrder(plan.size).map((s) => (s <= n ? seeded[s - 1]! : null));
  let champion: string | null = null, runnerUp: string | null = null;
  const semiLosers: string[] = [];

  for (const [ri, round] of plan.rounds.entries()) {
    const next: Array<string | null> = [];
    let open = false;
    for (let i = 0; i < slots.length; i += 2) {
      const a = slots[i] ?? null, b = slots[i + 1] ?? null;
      if (a && !b) { next.push(a); (byes[round.name] ??= []).push(a); continue; }
      if (!a && b) { next.push(b); (byes[round.name] ??= []).push(b); continue; }
      if (!a || !b) { next.push(null); open = true; continue; }
      const home = seedOf.get(a)! <= seedOf.get(b)! ? a : b, away = home === a ? b : a;
      const winner = decided(round.weeks) ? (sum(scores, home, round.weeks) >= sum(scores, away, round.weeks) ? home : away) : null;
      if (winner) loserOf.set(`${ri}:${i}`, winner === home ? away : home);
      matchups.push({ key: `b${ri}-${i / 2}`, kind: "bracket", round: round.name, weeks: [...round.weeks], home, away, homeSeed: seedOf.get(home)!, awaySeed: seedOf.get(away)!, winner });
      if (!winner) open = true;
      next.push(winner);
      if (winner && ri === plan.rounds.length - 2) semiLosers.push(winner === home ? away : home);
      if (winner && ri === plan.rounds.length - 1) { champion = winner; runnerUp = winner === home ? away : home; }
    }
    slots = next;
    if (open) break;
  }

  // Third place: the two semifinal losers, over the championship weeks.
  const finalWeeks = plan.rounds.at(-1)!.weeks;
  let third: string | null = null;
  if (semiLosers.length === 2) {
    const [x, y] = [...semiLosers].sort((a, b) => seedOf.get(a)! - seedOf.get(b)!) as [string, string];
    const winner = decided(finalWeeks) ? (sum(scores, x, finalWeeks) >= sum(scores, y, finalWeeks) ? x : y) : null;
    third = winner;
    matchups.push({ key: "third", kind: "third", round: "Third place", weeks: [...finalWeeks], home: x, away: y, homeSeed: seedOf.get(x)!, awaySeed: seedOf.get(y)!, winner });
  }

  // Consolation: every week, anyone without a game that week plays someone else in the same spot.
  for (const w of PLAYOFF_WEEKS) {
    const busy = new Set(matchups.filter((m) => m.weeks.includes(w)).flatMap((m) => [m.home, m.away]));
    // A bye in a bracket round isn't a free week for consolation purposes: they're resting, not out.
    const resting = new Set(plan.rounds.filter((r) => r.weeks.includes(w)).flatMap((r) => byes[r.name] ?? []));
    // Only once the bracket for that week is known (its earlier rounds decided) can the free teams be paired.
    const roundForWeek = plan.rounds.findIndex((r) => r.weeks.includes(w));
    const known = roundForWeek <= 0 || decided(plan.rounds[roundForWeek - 1]!.weeks);
    if (!known) continue;
    const free = seeded.filter((t) => !busy.has(t) && !resting.has(t));
    for (let i = 0; i + 1 < free.length; i += 2) {
      const home = free[i]!, away = free[i + 1]!;
      const winner = done.has(w) ? (sum(scores, home, [w]) >= sum(scores, away, [w]) ? home : away) : null;
      matchups.push({ key: `c${w}-${i / 2}`, kind: "consolation", round: "Consolation", weeks: [w], home, away, homeSeed: seedOf.get(home)!, awaySeed: seedOf.get(away)!, winner });
    }
  }

  const over = decided(finalWeeks) && Boolean(champion);
  const total = (t: string) => sum(scores, t, PLAYOFF_WEEKS);
  const byPoints = [...seeded].sort((a, b) => total(b) - total(a) || seedOf.get(a)! - seedOf.get(b)!);
  const fourth = third ? semiLosers.find((t) => t !== third) ?? null : null;
  const top = [champion, runnerUp, third, fourth].filter((t): t is string => Boolean(t));
  const places = over ? [...top, ...byPoints.filter((t) => !top.includes(t))] : [];
  return { matchups, byes, champion, runnerUp, third, places, mostPoints: decided(PLAYOFF_WEEKS) ? byPoints[0] ?? null : null };
}

/** The matchups a given week shows (a two-week matchup shows in both weeks). */
export function matchupsForWeek(state: BracketState, week: PlayoffWeek): Matchup[] {
  return state.matchups.filter((m) => m.weeks.includes(week));
}

/** BB Points owed once the playoffs are done: refs are unique per league so they're paid once. */
export function playoffPayouts(leagueId: string, state: BracketState): Array<{ team: string; amount: number; ref: string; reason: string }> {
  const out: Array<{ team: string; amount: number; ref: string; reason: string }> = [];
  for (const m of state.matchups) {
    if (m.kind !== "bracket" || !m.winner) continue;
    out.push({ team: m.winner, amount: PLAYOFF_POINTS.win, ref: `${leagueId}:${m.key}`, reason: "playoff_league_win" });
  }
  if (!state.places.length) return out;
  if (state.champion) out.push({ team: state.champion, amount: PLAYOFF_POINTS.champion, ref: `${leagueId}:champion`, reason: "playoff_league_champion" });
  if (state.runnerUp) out.push({ team: state.runnerUp, amount: PLAYOFF_POINTS.runnerUp, ref: `${leagueId}:runner_up`, reason: "playoff_league_runner_up" });
  if (state.third) out.push({ team: state.third, amount: PLAYOFF_POINTS.third, ref: `${leagueId}:third`, reason: "playoff_league_third" });
  if (state.mostPoints) out.push({ team: state.mostPoints, amount: PLAYOFF_POINTS.mostPoints, ref: `${leagueId}:most_points`, reason: "playoff_league_most_points" });
  return out;
}

/* ------------------------------------------------------------------- timing */

/**
 * Can a league start its Playoff League? From the day after its own last
 * regular week until the first Wild Card kickoff (the draft must finish by then).
 */
export function startWindowOpen(input: { leagueLastWeek: number; nflWeek: number; regularWeekDone: boolean; firstKickoff: string | null; now: Date }): boolean {
  const pastSeason = input.nflWeek > input.leagueLastWeek || (input.nflWeek === input.leagueLastWeek && input.regularWeekDone);
  if (!pastSeason) return false;
  if (!input.firstKickoff) return true;
  return input.now.getTime() < Date.parse(input.firstKickoff);
}

function hash(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i += 1) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
  return h >>> 0;
}

/* ------------------------------------------------------------- draft board */

export interface BoardIn {
  id: string;
  /** QB / RB / WR / TE / K / DEF. */
  position: string;
  nflTeam: string;
  /** Projected points per game in the league's scoring. */
  outlook: number;
}

export interface BoardOut<T extends BoardIn> {
  player: T;
  /** Expected playoff games for his team (Wild Card through the Super Bowl). */
  games: number;
  /** His team's seed (1–7). */
  seed: number;
  /** Points over a replacement starter at his position, times expected games. */
  value: number;
  /** His team has a Wild Card bye (a sure 0 in round 1). */
  wildCardBye: boolean;
}

/**
 * The playoff draft board: only players on the 14 playoff teams, ranked by how
 * much better than a replacement starter they are per game, times how many
 * games their team is expected to play. Replacement = the Nth best at the
 * position, N = teams × starters there (FLEX spread over RB/WR/TE). Players of
 * knocked-out teams are left off.
 */
export function playoffBoard<T extends BoardIn>(
  players: T[],
  field: FieldTeam[],
  expected: Map<string, { games: number }>,
  league: { teamCount: number; starters: Partial<Record<string, number>> },
  out: Map<string, PlayoffWeek> = new Map(),
): Array<BoardOut<T>> {
  const seedOf = new Map(field.map((f) => [f.team, f.seed]));
  const live = players.filter((p) => seedOf.has(p.nflTeam) && !out.has(p.nflTeam));
  const flex = league.starters["FLEX"] ?? 0;
  const need = (pos: string) => {
    const base = league.starters[pos] ?? 0;
    const share = pos === "RB" ? 0.4 : pos === "WR" ? 0.45 : pos === "TE" ? 0.15 : 0;
    return Math.max(1, Math.round(league.teamCount * (base + flex * share)));
  };
  const byPos = new Map<string, number[]>();
  for (const p of live) (byPos.get(p.position) ?? byPos.set(p.position, []).get(p.position)!).push(p.outlook);
  for (const v of byPos.values()) v.sort((a, b) => b - a);
  const repl = (pos: string) => { const v = byPos.get(pos) ?? []; return v.at(Math.min(v.length - 1, need(pos))) ?? 0; };
  return live
    .map((p) => {
      const games = expected.get(p.nflTeam)?.games ?? 1;
      const over = Math.max(0, p.outlook - repl(p.position));
      // A sliver of raw volume breaks ties between replacement-level players.
      const value = Math.round((over * games + p.outlook * games * 0.05) * 100) / 100;
      return { player: p, games: Math.round(games * 100) / 100, seed: seedOf.get(p.nflTeam)!, value, wildCardBye: seedOf.get(p.nflTeam) === 1 };
    })
    .sort((a, b) => b.value - a.value || b.player.outlook - a.player.outlook || a.player.id.localeCompare(b.player.id));
}

/* ------------------------------------------------------- the current round */

/** Tuesday 12 AM Eastern after a moment (the app's weekly rollover). */
export function tuesdayAfter(iso: string): number {
  const t = Date.parse(iso);
  // Walk forward in hours until it's Tuesday 00:00–00:59 Eastern (cheap and DST-proof).
  const fmt = new Intl.DateTimeFormat("en-US", { timeZone: "America/New_York", weekday: "short", hour: "numeric", hourCycle: "h23" });
  for (let h = 1; h <= 24 * 8; h += 1) {
    const at = t + h * 3_600_000;
    const parts = fmt.formatToParts(new Date(at));
    const wd = parts.find((p) => p.type === "weekday")?.value;
    const hr = Number(parts.find((p) => p.type === "hour")?.value ?? -1);
    if (wd === "Tue" && hr === 0) return at - (at % 3_600_000);
  }
  return t + 7 * 86_400_000;
}

/**
 * The playoff week a Playoff League is on: the first of 19–22 that isn't over.
 * A week is over once all its games are final and the Tuesday rollover after its
 * last kickoff has passed (the same hold as the regular season). Before the
 * schedule exists it's the Wild Card week.
 */
export function playoffWeekNow(games: Array<{ week: number; status: string | null; kickoff: string | null }>, now: Date): PlayoffWeek {
  for (const w of PLAYOFF_WEEKS) {
    const gs = games.filter((g) => g.week === w);
    if (!gs.length) return w;
    if (gs.some((g) => g.status !== "post")) return w;
    const last = gs.map((g) => g.kickoff).filter((k): k is string => Boolean(k)).sort().at(-1);
    if (!last || now.getTime() < tuesdayAfter(last)) return w;
  }
  return 22;
}

/** Weeks of the playoffs that are over (for bracketState's doneWeeks). */
export function finishedWeeks(current: PlayoffWeek, games: Array<{ week: number; status: string | null }>): PlayoffWeek[] {
  return PLAYOFF_WEEKS.filter((w) => {
    if (w < current) return true;
    if (w !== 22 || current !== 22) return false;
    const gs = games.filter((g) => g.week === 22);
    return gs.length > 0 && gs.every((g) => g.status === "post");
  });
}
