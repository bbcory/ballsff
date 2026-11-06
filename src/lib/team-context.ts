/**
 * Season-to-date team and player context from nflverse play-by-play (pure,
 * tested in tests/team-context.test.ts). Built weekly by the pbp import
 * (src/lib/pbp-context.server.ts) and read by Lab boards: Touchdown luck,
 * Defense streams and Weather.
 *
 * Every rate and weight here was fitted on nflverse play-by-play 2021–2025
 * (checked against 2026 through week 9), never hand-picked.
 */

/* --------------------------------- Team side --------------------------------- */

/** Totals for one team on offense (what it did) or defense (what it allowed / took away). */
export interface TeamAgg {
  games: number;
  plays: number;
  runPlays: number;
  runEpa: number;
  /** Dropbacks: pass attempts plus sacks. */
  passPlays: number;
  passEpa: number;
  /** Plays with positive EPA (nflverse "success"). */
  success: number;
  /** Drives with a snap at the opponent's 20 or closer, and how many ended in a TD. */
  rzTrips: number;
  rzTd: number;
  sacks: number;
  ints: number;
  fumLost: number;
  /** Points scored (offense) or allowed (defense), from final scores. */
  pts: number;
  /** Scrimmage yards gained (offense) or allowed (defense). */
  yds: number;
  /** Defensive and return touchdowns scored by this team (defense side only). */
  dtd: number;
}

export interface TeamContext {
  off: Record<string, TeamAgg>;
  def: Record<string, TeamAgg>;
}

export function emptyTeamAgg(): TeamAgg {
  return { games: 0, plays: 0, runPlays: 0, runEpa: 0, passPlays: 0, passEpa: 0, success: 0, rzTrips: 0, rzTd: 0, sacks: 0, ints: 0, fumLost: 0, pts: 0, yds: 0, dtd: 0 };
}

/* -------------------------------- Player scoring -------------------------------- */

/** One player's scoring chances this season: carries and targets, weighted by where they happened. */
export interface ScoringAgg {
  team: string;
  games: number;
  carries: number;
  targets: number;
  /** Carries + targets at the opponent's 20 or closer. */
  rz: number;
  /** Carries at the opponent's 5 or closer. */
  gl: number;
  /** Touchdowns a league-average player would score on these exact chances. */
  xTd: number;
  td: number;
}

/** Yard-line buckets (distance to the end zone, upper bounds) for the expected-TD table. */
export const XTD_BUCKETS = [1, 2, 3, 5, 10, 15, 20, 30, 50, 100] as const;

/** Chance one carry / one target scores, by yard line (nflverse 2021–2025 regular seasons). */
export const XTD_RATES = {
  rush: [0.5751, 0.4519, 0.3597, 0.2487, 0.1283, 0.0583, 0.0365, 0.0168, 0.0072, 0.0025],
  target: [0.5718, 0.5122, 0.4418, 0.4363, 0.2911, 0.1702, 0.1071, 0.0617, 0.0224, 0.0055],
} as const;

export function xTdChance(kind: "rush" | "target", yardsToGo: number): number {
  const i = XTD_BUCKETS.findIndex((b) => yardsToGo <= b);
  return XTD_RATES[kind][i < 0 ? XTD_BUCKETS.length - 1 : i] ?? 0;
}

export function emptyScoringAgg(team: string): ScoringAgg {
  return { team, games: 0, carries: 0, targets: 0, rz: 0, gl: 0, xTd: 0, td: 0 };
}

/**
 * Share of a player's touchdowns above (or below) expectation that carries into
 * the rest of the season. Fitted: first-half TDs minus expected TDs vs the
 * second half's, per game, players with 40+ chances (slope 0.385). The other
 * ~62% was luck and fades.
 */
export const TD_CARRYOVER = 0.385;

export interface TdLuck {
  td: number;
  xTd: number;
  /** Touchdowns above expectation (+ = running hot, − = due). */
  diff: number;
  games: number;
  /** Fair touchdowns per game from here: expectation plus the part of the gap that's real. */
  fairPerGame: number;
  /** His actual TDs per game so far. */
  actualPerGame: number;
  /** Fantasy points per game his TD rate should move from here (6 per TD). */
  ptsPerGame: number;
}

export function tdLuck(a: ScoringAgg, ptsPerTd = 6): TdLuck | null {
  if (!a.games) return null;
  const actual = a.td / a.games, expected = a.xTd / a.games;
  const fair = expected + TD_CARRYOVER * (actual - expected);
  return {
    td: a.td,
    xTd: round1(a.xTd),
    diff: round1(a.td - a.xTd),
    games: a.games,
    fairPerGame: round2(fair),
    actualPerGame: round2(actual),
    ptsPerGame: round1((fair - actual) * ptsPerTd),
  };
}

/* ---------------------------------- Weather ---------------------------------- */

/**
 * How weather moves fantasy output, vs the same team's other games (nflverse
 * 2021–2025, outdoor games). Per mph of wind above 10, per °F below 45, and for
 * rain or snow. Rushing showed no reliable change.
 */
export const WEATHER_EFFECTS = {
  pass: { perWind: -0.0129, perCold: -0.0044, precip: -0.1516 },
  receiving: { perWind: -0.0101, perCold: -0.003, precip: -0.1193 },
  rush: { perWind: 0, perCold: 0, precip: 0 },
} as const;

export interface WeatherImpact {
  /** Fractional change, e.g. −0.12 = 12% fewer points. */
  pass: number;
  receiving: number;
  rush: number;
}

export function weatherImpact(w: { windMph: number | null; tempF: number | null; precipPct: number | null; dome: boolean } | null | undefined): WeatherImpact | null {
  if (!w) return null;
  if (w.dome) return { pass: 0, receiving: 0, rush: 0 };
  const wind = Math.max(0, (w.windMph ?? 0) - 10), cold = Math.max(0, 45 - (w.tempF ?? 60)), wet = Math.min(1, Math.max(0, (w.precipPct ?? 0) / 100));
  const one = (e: { perWind: number; perCold: number; precip: number }) => round3(Math.max(-0.6, e.perWind * wind + e.perCold * cold + e.precip * wet)) || 0;
  return { pass: one(WEATHER_EFFECTS.pass), receiving: one(WEATHER_EFFECTS.receiving), rush: one(WEATHER_EFFECTS.rush) };
}

function round1(n: number) { return Math.round(n * 10) / 10; }
function round2(n: number) { return Math.round(n * 100) / 100; }
function round3(n: number) { return Math.round(n * 1000) / 1000; }
