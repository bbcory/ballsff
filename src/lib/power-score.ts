/**
 * Power rankings model. Pure — no I/O.
 *
 * A team's power score answers "who is actually the best team right now,
 * and who would you bet on from here", not "who has the best record".
 *
 *  - Rating: expected weekly score going forward. The same blend the playoff
 *    simulator uses (playoff-odds teamModels): season scoring, recent form and
 *    the projected best lineup (injuries to real starters only). The core.
 *  - Résumé: the record, luck-adjusted — actual win % blended with the
 *    all-play win % (what the record would be against everyone every week).
 *  - Outlook: projected final regular-season win % from the simulator, which
 *    already prices in the rest-of-season schedule.
 *  - Form: the last three weeks against the league.
 *
 * Early in the season the rating carries the score; as games pile up the
 * résumé earns more weight. Strength of schedule so far isn't added on top —
 * the all-play record already strips out who you happened to face, so adding
 * it again would count the same thing twice. It's still reported (with luck)
 * so the write-ups can explain a record.
 */

export interface PowerInput {
  id: string;
  /** Actual win % (ties count half). */
  winPct: number;
  /** Projected starter points per scoring period on the projection scale (0 = unknown). */
  strength: number;
  /** Points per scoring period this season. */
  ppg: number;
  /** Average of the last three finished scoring periods. */
  recent: number;
  /** Expected weekly score going forward, on the real scoring scale. */
  rating?: number | undefined;
  /** Share of all other teams outscored each week, 0–1. */
  allPlay?: number | undefined;
  /** Projected final regular-season win % (simulator), 0–1. */
  projWinPct?: number | undefined;
}

export type PowerComponent = "rating" | "resume" | "outlook" | "form";

/** Component weights by season stage (0 = no games, 1 = 8+ games). Always sums to 1. */
export function powerWeights(stage: number): Record<PowerComponent, number> {
  const s = Math.min(1, Math.max(0, stage));
  // Early on it's the roster (rest-of-season lineup strength from the whole roster); results
  // take over as games pile up. The schedule only enters through the projected record.
  return { rating: 0.7 - 0.32 * s, resume: 0.1 + 0.27 * s, outlook: 0.1 + 0.05 * s, form: 0.1 };
}

/** Résumé blend: the real record counts most, all-play irons out schedule luck. */
export const RESUME_BLEND = { actual: 0.6, allPlay: 0.4 } as const;

type Game = { week: number; a: string; b: string };

export interface ScheduleRow {
  gamesPlayed: number;
  /** All-play record across finished weeks. */
  allPlay: number;
  allPlayW: number;
  allPlayL: number;
  allPlayT: number;
  /** Wins you'd expect from your weekly scores alone (sum of weekly all-play shares). */
  expectedWins: number;
  /** Actual wins (ties half). */
  actualWins: number;
  /** actualWins − expectedWins. Positive = lucky. */
  luck: number;
  /** Points scored against per game. */
  paPerGame: number;
  /** Season scoring average of the opponents faced (who you've drawn). */
  oppPpg: number;
  /** Per game: how far opponents scored above (+) or below (−) their own average against you. */
  oppOver: number;
  /** Record in games decided by less than the close margin. */
  closeW: number;
  closeL: number;
  /** Average rating of the next three opponents. */
  sosNext: number;
  /** Average rating of every remaining regular-season opponent. */
  sosRest: number;
  restGames: number;
}

const avg = (xs: number[]) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : 0);

/**
 * Luck, schedule and all-play numbers for every team.
 * `ratingOf` is the expected weekly score (real scoring scale) used to judge
 * upcoming opponents; `closeShare` is the close-game margin as a share of the
 * league's average score (7% ≈ 8 points in a 115-point league).
 */
export function scheduleMetrics(input: {
  ids: string[];
  games: Game[];
  scoreOf: (team: string, week: number) => number;
  ratingOf: (team: string) => number;
  /** Last finished week. */
  last: number;
  /** Current (first unfinished) week. */
  week: number;
  regularWeeks: number;
  closeShare?: number;
}): Map<string, ScheduleRow> {
  const { ids, games, scoreOf, ratingOf, last, week, regularWeeks } = input;
  const played = (id: string, w: number) => scoreOf(id, w) > 0;
  const ppg = new Map(ids.map((id) => [id, avg(Array.from({ length: Math.max(0, last) }, (_, i) => scoreOf(id, i + 1)).filter((x) => x > 0))]));
  const leagueAvg = avg([...ppg.values()].filter((x) => x > 0)) || 100;
  const closeMargin = leagueAvg * (input.closeShare ?? 0.07);

  const out = new Map<string, ScheduleRow>();
  for (const id of ids) {
    const oppOf = (g: Game) => (g.a === id ? g.b : g.b === id ? g.a : null);
    let apW = 0, apL = 0, apT = 0, expected = 0, actual = 0, games0 = 0, closeW = 0, closeL = 0;
    const pa: number[] = [], oppAvgs: number[] = [], over: number[] = [];
    for (let w = 1; w <= last; w++) {
      if (!played(id, w)) continue;
      const mine = scoreOf(id, w);
      let beat = 0, faced = 0;
      for (const o of ids) {
        if (o === id || !played(o, w)) continue;
        faced++;
        const theirs = scoreOf(o, w);
        if (mine > theirs) { apW++; beat++; } else if (mine < theirs) apL++; else { apT++; beat += 0.5; }
      }
      const g = games.find((x) => x.week === w && oppOf(x));
      const opp = g ? oppOf(g)! : null;
      if (!opp || !played(opp, w)) continue;
      const theirs = scoreOf(opp, w);
      games0++;
      if (faced) expected += beat / faced;
      actual += mine > theirs ? 1 : mine === theirs ? 0.5 : 0;
      pa.push(theirs);
      const oppAvg = ppg.get(opp) ?? 0;
      oppAvgs.push(oppAvg);
      over.push(theirs - oppAvg);
      if (Math.abs(mine - theirs) < closeMargin) { if (mine > theirs) closeW++; else if (mine < theirs) closeL++; }
    }
    const upcoming = games
      .filter((g) => g.week >= week && g.week <= regularWeeks && oppOf(g))
      .sort((x, y) => x.week - y.week)
      .map((g) => ratingOf(oppOf(g)!));
    const apTotal = apW + apL + apT;
    out.set(id, {
      gamesPlayed: games0,
      allPlay: apTotal ? (apW + 0.5 * apT) / apTotal : 0.5,
      allPlayW: apW,
      allPlayL: apL,
      allPlayT: apT,
      expectedWins: round2(expected),
      actualWins: actual,
      luck: round2(actual - expected),
      paPerGame: round1(avg(pa)),
      oppPpg: round1(avg(oppAvgs)),
      oppOver: round1(avg(over)),
      closeW,
      closeL,
      sosNext: round1(avg(upcoming.slice(0, 3))),
      sosRest: round1(avg(upcoming)),
      restGames: upcoming.length,
    });
  }
  return out;
}

const round1 = (n: number) => Math.round(n * 10) / 10;
const round2 = (n: number) => Math.round(n * 100) / 100;

/** z-scores; a flat column (everyone equal) is all zeros. */
export function zScores(values: number[]) {
  const mean = avg(values);
  const sd = Math.sqrt(avg(values.map((v) => (v - mean) ** 2)));
  return values.map((v) => (sd > 1e-9 ? (v - mean) / sd : 0));
}

export interface PowerScore {
  id: string;
  score: number;
  /** League-relative z per component. */
  z: Record<PowerComponent, number>;
  /** Weighted contribution of each component to the score. */
  parts: Record<PowerComponent, number>;
}

/**
 * Score and order every team. `gamesPlayed` is the typical number of finished
 * games (sets the season stage). Missing optional inputs fall back sensibly:
 * no rating → season scoring, no all-play → actual record, no outlook → résumé.
 */
export function powerScores(teams: PowerInput[], gamesPlayed = 8): PowerScore[] {
  const W = powerWeights(gamesPlayed / 8);
  const col: Record<PowerComponent, number[]> = {
    rating: teams.map((t) => t.rating ?? t.ppg),
    resume: teams.map((t) => RESUME_BLEND.actual * t.winPct + RESUME_BLEND.allPlay * (t.allPlay ?? t.winPct)),
    outlook: teams.map((t) => t.projWinPct ?? t.winPct),
    form: teams.map((t) => t.recent || t.ppg),
  };
  const zs = Object.fromEntries((Object.keys(col) as PowerComponent[]).map((k) => [k, zScores(col[k])])) as Record<PowerComponent, number[]>;
  return teams
    .map((t, i) => {
      const z = { rating: zs.rating[i]!, resume: zs.resume[i]!, outlook: zs.outlook[i]!, form: zs.form[i]! };
      const parts = { rating: W.rating * z.rating, resume: W.resume * z.resume, outlook: W.outlook * z.outlook, form: W.form * z.form };
      return { id: t.id, score: parts.rating + parts.resume + parts.outlook + parts.form, z, parts };
    })
    // Ties: better rating first, then record — never input order.
    .sort((a, b) => b.score - a.score || b.z.rating - a.z.rating || b.z.resume - a.z.resume);
}

/** 1 = highest value. Ties share the better rank. */
export function rankOf(values: Map<string, number>, highIsFirst = true) {
  const list = [...values.values()];
  return (id: string) => {
    const v = values.get(id);
    if (v === undefined) return 0;
    return list.filter((x) => (highIsFirst ? x > v : x < v)).length + 1;
  };
}

/** "1st", "2nd", "11th"… */
export function ordinal(n: number) {
  const s = ["th", "st", "nd", "rd"], v = n % 100;
  return `${n}${s[(v - 20) % 10] ?? s[v] ?? s[0]}`;
}

/** Luck in plain words from wins above/below expectation. */
export function luckLabel(luck: number): "very lucky" | "lucky" | "about even" | "unlucky" | "very unlucky" {
  if (luck >= 1.5) return "very lucky";
  if (luck >= 0.75) return "lucky";
  if (luck <= -1.5) return "very unlucky";
  if (luck <= -0.75) return "unlucky";
  return "about even";
}

const STAT_KEYS = ["rating", "ratingRank", "luck", "actualWins", "expectedWins", "sosRank", "restRank", "restGames", "formRank", "n"] as const;

/** Only the known numeric stats survive (commissioner saves pass them back from the client). */
export function cleanPowerStats(raw: unknown): Record<string, number | null> | null {
  if (!raw || typeof raw !== "object") return null;
  const src = raw as Record<string, unknown>;
  const out: Record<string, number | null> = {};
  for (const k of STAT_KEYS) {
    const v = src[k];
    if (typeof v === "number" && Number.isFinite(v)) out[k] = Math.round(v * 100) / 100;
    else if (k === "restRank" && v === null) out[k] = null;
    else if (k !== "restRank") return null;
  }
  return out;
}
