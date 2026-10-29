/**
 * Playoff odds — pure Monte Carlo over the rest of the regular season.
 * Each team's weekly score is drawn from a normal centred on a blend of its
 * current roster strength (rest-of-season projection, injuries removed),
 * season scoring and recent form. Records are rebuilt from finished games,
 * then remaining games are played out, seeded by the league's rules and the
 * bracket simulated (higher seed hosts, byes to top seeds).
 */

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

export interface OddsResult {
  fieldSize: number;
  byes: number;
  weeksLeft: number;
  sims: number;
  teams: TeamOdds[];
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
  const leagueAvg = all.length ? all.reduce((a, b) => a + b, 0) / all.length : 100;
  const withStrength = stats.filter((s) => s.t.strength > 0);
  const avgStrength = withStrength.length ? withStrength.reduce((a, s) => a + s.t.strength, 0) / withStrength.length : 0;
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
  const weeksLeft = new Set(left.map((g) => g.week)).size;
  const nowGame = new Map<number, number>(); // team -> index in `left` of its current-week game
  left.forEach((g, i) => { if (g.week === input.currentWeek) { nowGame.set(g.a, i); nowGame.set(g.b, i); } });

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
      const sa = form[g.a]! + sd * gauss(r), sb = form[g.b]! + sd * gauss(r);
      pf[g.a] = pf[g.a]! + sa; pf[g.b] = pf[g.b]! + sb;
      if (sa > sb) { w[g.a] = w[g.a]! + 1; l[g.b] = l[g.b]! + 1; } else { w[g.b] = w[g.b]! + 1; l[g.a] = l[g.a]! + 1; }
      if (g.week === input.currentWeek) { nowResult[g.a] = sa > sb ? 1 : -1; nowResult[g.b] = sb > sa ? 1 : -1; }
    }
    order.sort((x, y) => {
      const px = (w[x]! + 0.5 * t[x]!) / Math.max(1, w[x]! + l[x]! + t[x]!);
      const py = (w[y]! + 0.5 * t[y]!) / Math.max(1, w[y]! + l[y]! + t[y]!);
      return py - px || pf[y]! - pf[x]!;
    });
    for (let i = 0; i < N; i++) { wins[i] = wins[i]! + w[i]! - w0[i]!; losses[i] = losses[i]! + l[i]! - l0[i]!; }
    for (let p = 0; p < N; p++) {
      const team = order[p]!;
      const inField = p < field;
      if (inField) { made[team] = made[team]! + 1; { const sc = seedCount[team]!; sc[p] = sc[p]! + 1; } seedSum[team] = seedSum[team]! + p + 1; if (p < byes) bye[team] = bye[team]! + 1; if (p === 0) top[team] = top[team]! + 1; }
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
    if (alive[0] !== undefined) champ[alive[0]] = champ[alive[0]]! + 1;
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
  return { fieldSize: field, byes, weeksLeft, sims, teams };
}
