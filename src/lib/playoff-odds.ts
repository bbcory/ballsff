/**
 * Playoff odds — pure Monte Carlo over the rest of the regular season.
 * Each team's weekly score is drawn from a normal centred on a blend of its
 * current roster strength (rest-of-season projection, injuries removed),
 * season scoring and recent form. Records are rebuilt from finished games,
 * then remaining games are played out, seeded by the league's rules and the
 * bracket simulated (higher seed hosts, byes to top seeds).
 */

import { medianResults, wildcardCount } from "./standings-rules";

export interface OddsTeam {
  id: string;
  name: string;
  /** Finished weekly scores, keyed by week. */
  weekly: Map<number, number>;
  /** Projected starter points per scoring period from the current roster (0 = unknown). */
  strength: number;
}

export interface OddsInput {
  teams: OddsTeam[];
  games: { week: number; a: string; b: string }[];
  /** First week not yet final (games before it count as played). */
  currentWeek: number;
  regularWeeks: number;
  fieldSize: number;
  sims?: number;
  seed?: number;
  /**
   * What-if picks: remaining games whose winner is fixed. Scores are still drawn
   * (so points-for tiebreaks stay realistic); the two are swapped when the drawn
   * result disagrees with the pick.
   */
  forced?: { week: number; winner: string; loser: string }[];
  /** League median game: every team also plays the week's median (standings-rules.ts). */
  median?: boolean;
  /** Points wildcards: the last N playoff spots go to the most points among teams that missed on record. */
  wildcards?: number;
}

/** Stable key for a game regardless of home/away order. */
export function gameKey(week: number, x: string, y: string) {
  return x < y ? `${week}|${x}|${y}` : `${week}|${y}|${x}`;
}

export interface TeamOdds {
  id: string;
  name: string;
  record: string;
  playoffPct: number;
  byePct: number;
  topSeedPct: number;
  champPct: number;
  avgSeed: number;
  seedPct: number[];
  projWins: number;
  projLosses: number;
  /** Odds if this team wins / loses its current-week game (null if no game). */
  ifWin: number | null;
  ifLose: number | null;
  /** Clinched (100% in every sim) or eliminated (0%). */
  status: "clinched" | "eliminated" | "alive";
  mean: number;
}

/** One team's odds under one outcome of one current-week game. */
export interface ConditionalOdds {
  playoffPct: number;
  byePct: number;
  champPct: number;
  avgSeed: number;
}

/**
 * What one current-week game means for the whole league: every team's odds if
 * side A wins versus if side B wins. `stakes` is the total playoff-odds movement
 * across all teams (how much the league should care about this game).
 */
export interface GameImplications {
  week: number;
  a: string;
  b: string;
  /** Share of sims in which A won (A's win chance by the model). */
  aWinPct: number;
  ifA: Record<string, ConditionalOdds>;
  ifB: Record<string, ConditionalOdds>;
  stakes: number;
}

export interface OddsResult {
  fieldSize: number;
  byes: number;
  weeksLeft: number;
  sims: number;
  teams: TeamOdds[];
  /** Current-week games only; empty once the regular season is over. */
  implications: GameImplications[];
}

export function byesFor(fieldSize: number) {
  const rounds = Math.max(1, Math.ceil(Math.log2(Math.max(2, fieldSize))));
  return 2 ** rounds - fieldSize;
}

function rng(seed: number) {
  let s = seed >>> 0 || 1;
  return () => {
    s ^= s << 13; s >>>= 0;
    s ^= s >>> 17;
    s ^= s << 5; s >>>= 0;
    return s / 4294967296;
  };
}

function gauss(r: () => number) {
  const u = Math.max(1e-12, r()), v = r();
  return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
}

/** Expected weekly score per team plus the league's week-to-week spread. */
export function teamModels(teams: OddsTeam[], currentWeek: number) {
  const all: number[] = [];
  const stats = teams.map((t) => {
    const xs = [...t.weekly.entries()].filter(([w, v]) => w < currentWeek && v > 0).sort((a, b) => a[0] - b[0]).map(([, v]) => v);
    all.push(...xs);
    const ppg = xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : 0;
    const recentXs = xs.slice(-3);
    const recent = recentXs.length ? recentXs.reduce((a, b) => a + b, 0) / recentXs.length : ppg;
    return { t, xs, ppg, recent };
  });
  const withStrength = stats.filter((s) => s.t.strength > 0);
  const avgStrength = withStrength.length ? withStrength.reduce((a, s) => a + s.t.strength, 0) / withStrength.length : 0;
  // No games yet: the projections are the only scale there is, so keep them in real points
  // (a made-up average of 100 turned a 140-point roster into "110.8 a week").
  const leagueAvg = all.length ? all.reduce((a, b) => a + b, 0) / all.length : avgStrength > 0 ? avgStrength : 100;
  // Projections run on their own scale; rescale so the league average matches real scoring.
  const scale = avgStrength > 0 ? leagueAvg / avgStrength : 0;
  let resid = 0, n = 0;
  for (const s of stats) for (const x of s.xs) { resid += (x - s.ppg) ** 2; n++; }
  const sd = n > teams.length ? Math.sqrt(resid / (n - teams.length)) : leagueAvg * 0.2;
  const models = new Map<string, number>();
  for (const s of stats) {
    const played = s.xs.length;
    const form = played ? 0.7 * s.ppg + 0.3 * s.recent : leagueAvg;
    const roster = s.t.strength > 0 && scale > 0 ? s.t.strength * scale : form;
    // Early on, lean on the roster; as results pile up, results earn more weight (capped so roster moves still matter).
    const wForm = Math.min(0.55, played / (played + 5));
    const mean = wForm * form + (1 - wForm) * roster;
    models.set(s.t.id, 0.9 * mean + 0.1 * leagueAvg);
  }
  return { models, sd: Math.max(sd, leagueAvg * 0.08), leagueAvg };
}

export function simulateOdds(input: OddsInput): OddsResult {
  const sims = input.sims ?? 10000;
  const r = rng(input.seed ?? 20261029);
  const ids = input.teams.map((t) => t.id);
  const idx = new Map(ids.map((id, i) => [id, i]));
  const N = ids.length;
  const field = Math.min(N, Math.max(1, input.fieldSize));
  const byes = Math.min(field, byesFor(field));
  const { models, sd } = teamModels(input.teams, input.currentWeek);
  const mean = ids.map((id) => models.get(id) ?? 0);

  // Baseline from finished games.
  const w0 = new Float64Array(N), l0 = new Float64Array(N), t0 = new Float64Array(N), pf0 = new Float64Array(N);
  const regular = input.games.filter((g) => g.week <= input.regularWeeks && idx.has(g.a) && idx.has(g.b));
  const left: { week: number; a: number; b: number }[] = [];
  for (const g of regular) {
    const a = idx.get(g.a)!, b = idx.get(g.b)!;
    if (g.week < input.currentWeek) {
      const sa = input.teams[a]!.weekly.get(g.week) ?? 0, sb = input.teams[b]!.weekly.get(g.week) ?? 0;
      if (!(sa > 0) && !(sb > 0)) continue;
      pf0[a] = pf0[a]! + sa; pf0[b] = pf0[b]! + sb;
      if (sa > sb) { w0[a] = w0[a]! + 1; l0[b] = l0[b]! + 1; } else if (sb > sa) { w0[b] = w0[b]! + 1; l0[a] = l0[a]! + 1; } else { t0[a] = t0[a]! + 1; t0[b] = t0[b]! + 1; }
    } else left.push({ week: g.week, a, b });
  }
  // League median for finished weeks: every team that played a counted game that week.
  const median = Boolean(input.median);
  if (median) {
    const byWeek = new Map<number, { id: string; pts: number }[]>();
    for (const g of regular) {
      if (g.week >= input.currentWeek) continue;
      const sa = input.teams[idx.get(g.a)!]!.weekly.get(g.week) ?? 0, sb = input.teams[idx.get(g.b)!]!.weekly.get(g.week) ?? 0;
      if (!(sa > 0) && !(sb > 0)) continue;
      byWeek.set(g.week, [...(byWeek.get(g.week) ?? []), { id: g.a, pts: sa }, { id: g.b, pts: sb }]);
    }
    for (const played of byWeek.values()) {
      for (const [id, res] of medianResults(played)) {
        const i = idx.get(id)!;
        if (res === 1) w0[i] = w0[i]! + 1; else if (res === -1) l0[i] = l0[i]! + 1; else t0[i] = t0[i]! + 1;
      }
    }
  }
  const wcN = wildcardCount(input.wildcards, field, N);
  // Remaining games grouped by week, for the simulated median results.
  const leftByWeek = new Map<number, number[]>();
  left.forEach((g, k) => leftByWeek.set(g.week, [...(leftByWeek.get(g.week) ?? []), k]));
  const weekGroups = [...leftByWeek.values()];
  const drawA = new Float64Array(left.length), drawB = new Float64Array(left.length);
  const scratch: number[] = [];
  const weeksLeft = new Set(left.map((g) => g.week)).size;
  // Forced winners by game (only games still to play, both teams in the league).
  const forcedWinner = new Map<string, number>();
  for (const f of input.forced ?? []) {
    const wi = idx.get(f.winner), li = idx.get(f.loser);
    if (wi === undefined || li === undefined || wi === li) continue;
    forcedWinner.set(gameKey(f.week, f.winner, f.loser), wi);
  }
  const leftForced = left.map((g) => forcedWinner.get(gameKey(g.week, ids[g.a]!, ids[g.b]!)) ?? -1);
  const nowGame = new Map<number, number>(); // team -> index in `left` of its current-week game
  left.forEach((g, i) => { if (g.week === input.currentWeek) { nowGame.set(g.a, i); nowGame.set(g.b, i); } });
  // Current-week games, for league-wide implications (every team's odds under either result).
  const nowIdx = left.map((g, i) => (g.week === input.currentWeek ? i : -1)).filter((i) => i >= 0);
  const G = nowIdx.length;
  const condMade = new Float64Array(2 * G * N), condBye = new Float64Array(2 * G * N), condChamp = new Float64Array(2 * G * N), condSeed = new Float64Array(2 * G * N);
  const condRuns = new Float64Array(2 * G);
  const sideWon = new Int8Array(G); // per sim: 0 = A won, 1 = B won

  const made = new Float64Array(N), bye = new Float64Array(N), top = new Float64Array(N), champ = new Float64Array(N), seedSum = new Float64Array(N);
  const seedCount = Array.from({ length: N }, () => new Float64Array(field));
  const wins = new Float64Array(N), losses = new Float64Array(N);
  const winGames = new Float64Array(N), winMade = new Float64Array(N), loseGames = new Float64Array(N), loseMade = new Float64Array(N);

  const w = new Float64Array(N), l = new Float64Array(N), t = new Float64Array(N), pf = new Float64Array(N), form = new Float64Array(N);
  const nowResult = new Int8Array(N);
  const order = ids.map((_, i) => i);
  for (let s = 0; s < sims; s++) {
    w.set(w0); l.set(l0); t.set(t0); pf.set(pf0);
    // A per-run nudge to each team's level keeps odds honest about model error.
    for (let i = 0; i < N; i++) form[i] = mean[i]! * (1 + 0.06 * gauss(r));
    nowResult.fill(0);
    for (let k = 0; k < left.length; k++) {
      const g = left[k]!;
      let sa = form[g.a]! + sd * gauss(r), sb = form[g.b]! + sd * gauss(r);
      const fw = leftForced[k]!;
      if ((fw === g.a && sa <= sb) || (fw === g.b && sb < sa)) { const tmp = sa; sa = sb; sb = tmp; if (fw === g.a && sa === sb) sa += 0.01; }
      pf[g.a] = pf[g.a]! + sa; pf[g.b] = pf[g.b]! + sb;
      drawA[k] = sa; drawB[k] = sb;
      if (sa > sb) { w[g.a] = w[g.a]! + 1; l[g.b] = l[g.b]! + 1; } else { w[g.b] = w[g.b]! + 1; l[g.a] = l[g.a]! + 1; }
      if (g.week === input.currentWeek) { nowResult[g.a] = sa > sb ? 1 : -1; nowResult[g.b] = sb > sa ? 1 : -1; }
    }
    if (median) {
      for (const ks of weekGroups) {
        scratch.length = 0;
        for (const k of ks) scratch.push(drawA[k]!, drawB[k]!);
        if (scratch.length < 2) continue;
        scratch.sort((x, y) => x - y);
        const m = scratch.length >> 1;
        const med = scratch.length % 2 ? scratch[m]! : (scratch[m - 1]! + scratch[m]!) / 2;
        for (const k of ks) {
          const g = left[k]!;
          for (const [team, pts] of [[g.a, drawA[k]!], [g.b, drawB[k]!]] as const) {
            if (pts > med) w[team] = w[team]! + 1; else if (pts < med) l[team] = l[team]! + 1; else t[team] = t[team]! + 1;
          }
        }
      }
    }
    for (let gi = 0; gi < G; gi++) { const g = left[nowIdx[gi]!]!; sideWon[gi] = nowResult[g.a] === 1 ? 0 : 1; condRuns[gi * 2 + sideWon[gi]!] = condRuns[gi * 2 + sideWon[gi]!]! + 1; }
    order.sort((x, y) => {
      const px = (w[x]! + 0.5 * t[x]!) / Math.max(1, w[x]! + l[x]! + t[x]!);
      const py = (w[y]! + 0.5 * t[y]!) / Math.max(1, w[y]! + l[y]! + t[y]!);
      return py - px || pf[y]! - pf[x]!;
    });
    if (wcN > 0 && N > field - wcN) {
      const rest = order.slice(field - wcN);
      const byPf = [...rest].sort((x, y) => pf[y]! - pf[x]!).slice(0, wcN);
      const picked = new Set(byPf);
      const next = [...order.slice(0, field - wcN), ...byPf, ...rest.filter((x) => !picked.has(x))];
      for (let i = 0; i < N; i++) order[i] = next[i]!;
    }
    for (let i = 0; i < N; i++) { wins[i] = wins[i]! + w[i]! - w0[i]!; losses[i] = losses[i]! + l[i]! - l0[i]!; }
    for (let p = 0; p < N; p++) {
      const team = order[p]!;
      const inField = p < field;
      if (inField) {
        made[team] = made[team]! + 1; { const sc = seedCount[team]!; sc[p] = sc[p]! + 1; } seedSum[team] = seedSum[team]! + p + 1; if (p < byes) bye[team] = bye[team]! + 1; if (p === 0) top[team] = top[team]! + 1;
        for (let gi = 0; gi < G; gi++) { const at = (gi * 2 + sideWon[gi]!) * N + team; condMade[at] = condMade[at]! + 1; condSeed[at] = condSeed[at]! + p + 1; if (p < byes) condBye[at] = condBye[at]! + 1; }
      }
      if (nowResult[team] === 1) { winGames[team] = winGames[team]! + 1; if (inField) winMade[team] = winMade[team]! + 1; }
      else if (nowResult[team] === -1) { loseGames[team] = loseGames[team]! + 1; if (inField) loseMade[team] = loseMade[team]! + 1; }
    }
    // Bracket: byes sit out round one; then highest seed vs lowest each round.
    let alive = order.slice(0, field);
    let round = alive.slice(0, byes);
    const play = alive.slice(byes);
    const roundOne: number[] = [];
    for (let i = 0; i < play.length / 2; i++) roundOne.push(duel(play[i]!, play[play.length - 1 - i]!));
    alive = [...round, ...roundOne];
    while (alive.length > 1) {
      round = [];
      for (let i = 0; i < alive.length / 2; i++) round.push(duel(alive[i]!, alive[alive.length - 1 - i]!));
      alive = round;
    }
    if (alive[0] !== undefined) {
      champ[alive[0]] = champ[alive[0]]! + 1;
      for (let gi = 0; gi < G; gi++) { const at = (gi * 2 + sideWon[gi]!) * N + alive[0]; condChamp[at] = condChamp[at]! + 1; }
    }
  }
  function duel(a: number, b: number) {
    const sa = form[a]! + sd * gauss(r), sb = form[b]! + sd * gauss(r);
    return sa >= sb ? a : b;
  }

  const pct = (x: number, d = sims) => (d > 0 ? Math.round((x / d) * 1000) / 10 : 0);
  const teams: TeamOdds[] = ids.map((id, i) => ({
    id,
    name: input.teams[i]!.name,
    record: `${w0[i]}-${l0[i]}${t0[i] ? `-${t0[i]}` : ""}`,
    playoffPct: pct(made[i]!),
    byePct: pct(bye[i]!),
    topSeedPct: pct(top[i]!),
    champPct: pct(champ[i]!),
    avgSeed: made[i]! ? Math.round((seedSum[i]! / made[i]!) * 10) / 10 : 0,
    seedPct: Array.from(seedCount[i]!, (c) => pct(c)),
    projWins: Math.round((w0[i]! + wins[i]! / sims) * 10) / 10,
    projLosses: Math.round((l0[i]! + losses[i]! / sims) * 10) / 10,
    ifWin: nowGame.has(i) && winGames[i]! > 0 ? pct(winMade[i]!, winGames[i]!) : null,
    ifLose: nowGame.has(i) && loseGames[i]! > 0 ? pct(loseMade[i]!, loseGames[i]!) : null,
    status: made[i] === sims ? "clinched" : made[i] === 0 ? "eliminated" : "alive",
    mean: Math.round(mean[i]! * 10) / 10,
  }));
  teams.sort((a, b) => b.playoffPct - a.playoffPct || a.avgSeed - b.avgSeed);

  const implications: GameImplications[] = nowIdx.map((li, gi) => {
    const g = left[li]!;
    const side = (s: 0 | 1) => {
      const runs = condRuns[gi * 2 + s]!;
      const out: Record<string, ConditionalOdds> = {};
      for (let i = 0; i < N; i++) {
        const at = (gi * 2 + s) * N + i;
        const m = condMade[at]!;
        out[ids[i]!] = {
          playoffPct: pct(m, runs),
          byePct: pct(condBye[at]!, runs),
          champPct: pct(condChamp[at]!, runs),
          avgSeed: m > 0 ? Math.round((condSeed[at]! / m) * 10) / 10 : 0,
        };
      }
      return out;
    };
    const ifA = side(0), ifB = side(1);
    let stakes = 0;
    for (const id of ids) stakes += Math.abs((ifA[id]?.playoffPct ?? 0) - (ifB[id]?.playoffPct ?? 0));
    return { week: g.week, a: ids[g.a]!, b: ids[g.b]!, aWinPct: pct(condRuns[gi * 2]!), ifA, ifB, stakes: Math.round(stakes * 10) / 10 };
  });
  implications.sort((x, y) => y.stakes - x.stakes);
  return { fieldSize: field, byes, weeksLeft, sims, teams, implications };
}
