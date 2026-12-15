/**
 * Dynasty age model (client-safe). A player's dynasty worth is today's value
 * carried forward over the next five seasons along his position's age curve,
 * discounted the further out it goes.
 */

type Curve = { rampFrom: number; peakStart: number; peakEnd: number; decline: number };

const CURVES: Record<string, Curve> = {
  QB: { rampFrom: 21, peakStart: 25, peakEnd: 33, decline: 0.09 },
  RB: { rampFrom: 20, peakStart: 22, peakEnd: 26, decline: 0.16 },
  WR: { rampFrom: 20, peakStart: 24, peakEnd: 29, decline: 0.13 },
  TE: { rampFrom: 21, peakStart: 25, peakEnd: 30, decline: 0.13 },
  K: { rampFrom: 21, peakStart: 25, peakEnd: 38, decline: 0.04 },
  // Basketball (all positions share a curve; bigs age a touch faster).
  NBA: { rampFrom: 15, peakStart: 24, peakEnd: 30, decline: 0.1 },
  NBA_C: { rampFrom: 15, peakStart: 24, peakEnd: 29, decline: 0.12 },
};

const YEAR_WEIGHTS = [1, 0.8, 0.64, 0.5, 0.4];

export function ageCurve(key: string, age: number): number {
  const c = CURVES[key];
  if (!c) return 1;
  if (age < c.peakStart) {
    const t = Math.max(0, (age - c.rampFrom) / Math.max(1, c.peakStart - c.rampFrom));
    return 0.72 + 0.28 * t;
  }
  if (age <= c.peakEnd) return 1;
  return Math.max(0, 1 - c.decline * (age - c.peakEnd));
}

/**
 * Multiplier on current value for dynasty purposes. ~1.0 for a player in the
 * middle of his prime, above 1 for young risers, well below 1 for players near
 * the cliff. Team defenses don't age.
 */
export function dynastyAgeMultiplier(curveKey: string, age: number | null | undefined, experience?: number | null) {
  if (curveKey === "DEF" || !CURVES[curveKey]) return 1;
  const a = age && age > 15 ? age : 25;
  // The curve is read RELATIVE to today. Current value already reflects how
  // good he is at his current age, so year 0 is always 1 and each later year is
  // (level at that age) / (level today). Reading the curve's absolute level
  // instead cut a productive 30-year-old back to 36% of himself before a single
  // future year was counted, and credited young players' growth twice.
  const now = Math.max(0.05, ageCurve(curveKey, a));
  let sum = 0;
  let w = 0;
  YEAR_WEIGHTS.forEach((wy, y) => {
    sum += wy * (ageCurve(curveKey, a + y) / now);
    w += wy;
  });
  let mult = sum / w;
  // Young players with little tape carry extra upside the numbers don't show yet.
  if (experience != null && experience <= 1 && a <= 23) mult *= 1.08;
  return Math.min(1.7, Math.max(0.25, mult));
}

/* ---------------- Durability ---------------- */

/** Regular-season games a player appeared in, out of the games his team played. */
export interface SeasonGames { season: number; played: number; possible: number }

/** Share of games a typical fantasy starter plays; the baseline nobody is punished for. */
export const TYPICAL_AVAILABILITY = 0.9;

/**
 * Which seasons count toward durability, from raw game-line counts. A stat
 * line only exists when a player touched the ball, so a backup's quiet weeks
 * look like missed games. A season counts only when he was a regular in it
 * (6+ games) or the season before it (8+ games — he was established, then
 * missed time). His first counted season starts at his first game, so a late
 * debut isn't read as an injury. A season with no games at all counts as fully
 * missed only for an established player.
 */
export function regularSeasons(raw: { season: number; played: number; teamGames: number; debut: number | null; weeks: number[] }[]): SeasonGames[] {
  const sorted = [...raw].sort((a, b) => a.season - b.season);
  const out: SeasonGames[] = [];
  let prevPlayed = 0;
  let any = false;
  for (const r of sorted) {
    const regular = r.played >= 6 || prevPlayed >= 8;
    if (regular && r.teamGames > 0) {
      let possible = r.teamGames;
      if (!any && r.debut !== null && prevPlayed < 8) possible = r.weeks.filter((w) => w >= r.debut!).length || r.played;
      out.push({ season: r.season, played: r.played, possible: Math.max(possible, r.played) });
      any = true;
    }
    prevPlayed = r.played;
  }
  return out;
}

/**
 * How available a player has been over his last three seasons. The newest
 * season counts most (50 / 30 / 20), and the result is pulled toward the
 * typical 90% by ten "ordinary" games so one short season can't sink a player.
 */
export function availability(history: SeasonGames[]) {
  const recent = [...history].filter((h) => h.possible > 0).sort((a, b) => b.season - a.season).slice(0, 3);
  const weights = [0.5, 0.3, 0.2];
  let played = 0.3 * 10 * TYPICAL_AVAILABILITY;
  let possible = 0.3 * 10;
  let missed = 0;
  let games = 0;
  recent.forEach((h, i) => {
    const got = Math.min(h.played, h.possible);
    played += weights[i]! * got;
    possible += weights[i]! * h.possible;
    missed += h.possible - got;
    games += h.possible;
  });
  return { rate: played / possible, missed, games, seasons: recent.length };
}

/**
 * Dynasty value multiplier for durability: 1.0 for a typical record, a small
 * bonus for an iron man (up to +3%), and up to −20% for a player who keeps
 * missing time. A player currently on IR / out for the year takes a further
 * small cut, since part of his prime is already gone.
 */
export function durabilityMultiplier(history: SeasonGames[], injuryStatus?: string | null) {
  const a = availability(history);
  let mult = Math.pow(a.rate / TYPICAL_AVAILABILITY, 0.75);
  if (/^(IR|PUP|NFI)$/i.test((injuryStatus ?? "").trim())) mult *= 0.97;
  return Math.min(1.03, Math.max(0.8, mult));
}

/**
 * Long absence (Dec 15, 2026, Cory: Brandon Aiyuk ranked 98th after nearly two seasons without a game). The
 * model holds a proven player's old baseline, and availability only sees seasons he has game lines in, so a
 * season he never played didn't count against him. A veteran (not a rookie) who has gone a long time without
 * playing loses model value; the trade market gets half the cut, since it prices some of this already.
 *  - no games this season or last (once this season is a few weeks old): ×0.45
 *  - early in a season (before Week 5), none last season: ×0.6
 * A player who missed only this season (a benched QB, say) is left alone. No game history at all (no ESPN id
 * matched) is unknown, not idle. `played` maps a season to games played.
 */
export function inactivityMultiplier(o: { played: Record<number, number>; season: number; week: number; yearsExp: number | null; position: string }) {
  if (o.position === "K" || o.position === "DEF") return 1;
  if (Object.keys(o.played).length === 0) return 1;
  if ((o.yearsExp ?? 0) < 1) return 1;
  const now = o.played[o.season] ?? 0;
  const last = o.played[o.season - 1] ?? 0;
  // A second-year player had no "last season" to miss.
  const lastCounts = (o.yearsExp ?? 0) >= 2;
  if (o.week < 5) return lastCounts && last === 0 ? 0.6 : 1;
  if (now === 0 && lastCounts && last === 0) return 0.45;
  return 1;
}

/**
 * Our side of the dynasty score, before blending with the trade market:
 * points per game above what a waiver-level starter at the position scores
 * (plus a sliver of raw scoring so young backups aren't all zero), carried
 * forward on the age curve and trimmed for durability.
 */
export function dynastyModelValue(opts: { rate: number; replacement: number; ageMult: number; durability: number; position: string }) {
  const above = Math.max(0, opts.rate - opts.replacement) + 0.12 * Math.max(0, opts.rate);
  const streamer = opts.position === "K" || opts.position === "DEF" ? 0.25 : 1;
  return above * opts.ageMult * opts.durability * streamer;
}

/** Site-admin adjustment, −40%..+40% of a player's blended score. */
export function clampAdjust(pct: unknown) {
  const n = Math.round(Number(pct) || 0);
  return Math.max(-40, Math.min(40, n));
}

/** Short reasons shown under a player on the dynasty board. */
export function dynastyNotes(r: { idle?: number | undefined; position: string; age: number | null; ageMult: number; durability: number; missed: number; games: number; marketRank: number | null; modelRank: number; adjust: number }): string[] {
  const out: string[] = [];
  if (r.ageMult >= 1.08) out.push("Years of prime ahead");
  else if (r.ageMult <= 0.8 && r.age) out.push(`Age ${r.age}: fewer prime years left`);
  if (r.idle !== undefined && r.idle < 1) out.push("Hasn't played since before last season");
  if (r.durability <= 0.95 && r.games > 0) out.push(`Missed ${r.missed} of his last ${r.games} games`);
  else if (r.durability >= 1.02 && r.games >= 30) out.push("Rarely misses a game");
  if (r.marketRank !== null && r.modelRank - r.marketRank >= 12) out.push("Trade market is higher on him than our model");
  if (r.marketRank !== null && r.marketRank - r.modelRank >= 12) out.push("Our model is higher on him than the trade market");
  if (r.adjust) out.push(`BB adjustment ${r.adjust > 0 ? "+" : ""}${r.adjust}%`);
  return out;
}

export function nbaCurveKey(positions: string[]) {
  return positions.length === 1 && positions[0] === "C" ? "NBA_C" : "NBA";
}

export interface DynastyRankRow {
  id: string;
  name: string;
  position: string;
  team: string | null;
  age: number | null;
  headshot: string | null;
  redraftRank: number;
  dynastyRank: number;
  score: number;
  market: number | null;
  model: number;
  ageMult: number;
  /** Football only: durability multiplier and the games behind it. */
  durability?: number;
  missed?: number;
  games?: number;
  marketRank?: number | null;
  modelRank?: number;
  /** Site-admin adjustment in percent (0 = none). */
  adjust?: number;
  /** Football only: first-year player. */
  rookie?: boolean;
  notes?: string[];
}
