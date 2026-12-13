/**
 * Our own projection model (pure math, no I/O).
 *
 * For every player-week we project a STAT LINE, not a point total, so each
 * league can score it with its own rules. The line is built in five stages:
 *
 *   1. prior      — a position archetype scaled to a preseason expectation
 *   2. observed    — recency-weighted per-game rates from games actually played
 *   3. blend       — shrinkage between the two, by how much we have observed
 *   4. context     — matchup, implied team total, game script, weather
 *   5. availability— injury and bye handling
 *
 * Every stage records what it added or removed so the app can explain a number.
 */

import { DEFAULT_SCORING } from "./league-settings";
import { scoreStatLine, type StatLine } from "./scoring";
import { partialGameWeeks } from "./ros-context";
import { notPlaying } from "./injury-status";

// Bump this whenever the model's numbers can change. The news job (every minute) rebuilds this week
// and next as soon as the saved numbers were built by an older version, so a Publish takes effect on
// its own within a couple of minutes (news.server rebuildIfModelChanged).
export const PROJECTION_MODEL_VERSION = "proj-v2.11";

export type Confidence = "low" | "medium" | "high";

/**
 * Dials the engine is allowed to learn from finished weeks. Every one of them
 * used to be a hand-picked constant; now the defaults are only a starting point
 * and `projection-learning.server` refits them per position each week.
 */
export interface ModelParams {
  /** How stubbornly the preseason prior holds on. Higher = slower to trust new play. */
  priorStrength: number;
  /** How much opponent strength moves a projection. */
  matchupWeight: number;
  /** How much the team's implied point total moves a projection. */
  totalWeight: number;
  /** Flat correction added after everything else, in points. */
  bias: number;
  /** Stretch around the pivot: >1 opens the gap between big games and quiet ones. */
  stretch: number;
  /**
   * How much the market projection (Sleeper's weekly number) anchors the result.
   * 0 = pure model, 1 = pure market. Our edges (matchup, totals, weather, usage)
   * are applied on top of the anchored number.
   */
  anchorWeight: number;
}

export const DEFAULT_MODEL_PARAMS: ModelParams = {
  priorStrength: 3.5,
  matchupWeight: 0.4,
  totalWeight: 1,
  bias: 0,
  stretch: 1,
  anchorWeight: 0.9,
};

/** Calibration turns around this score, so quiet weeks aren't dragged negative. */
const CALIBRATION_PIVOT = 8;
/** Below this the weekly fit has never been checked (learning only scores projections of 3+). */
const CALIBRATION_FULL_FROM = 3;

/**
 * The learned correction for one projection. At 3 points and up it is the fitted line. Below that it
 * fades out, reaching nothing at zero: the straight line gave every near-zero player a floor of
 * 8 × (1 − stretch) + bias, up to 2.3, so a backup QB and a receiver who hadn't played all year both
 * showed "2.3" (Cory, Nov 30, 2026).
 */
export function calibratePoints(raw: number, stretch: number, bias: number): number {
  if (!(raw > 0)) return 0;
  const s = clamp(stretch, 0.6, 1.6);
  const b = clamp(bias, -6, 6);
  const fitted = CALIBRATION_PIVOT + s * (raw - CALIBRATION_PIVOT) + b;
  const share = Math.min(1, raw / CALIBRATION_FULL_FROM);
  return Math.max(0, raw + (fitted - raw) * share);
}

/** Recency half-life, in games, for observed rates. */
const RECENCY_HALF_LIFE = 3;
/** Max points a 1–2 game sample may lift the baseline over the prior. */
export const BREAKOUT_CAP = 4;
/** League-average implied team total; game totals are compared against it. */
const NEUTRAL_IMPLIED_TOTAL = 22.5;


const PASS_KEYS = ["pass_att", "pass_cmp", "pass_yd", "pass_td", "pass_int"];
const RUSH_KEYS = ["rush_att", "rush_yd", "rush_td"];
const REC_KEYS = ["rec_tgt", "rec", "rec_yd", "rec_td"];
const KICK_KEYS = ["fgm_0_19", "fgm_20_29", "fgm_30_39", "fgm_40_49", "fgm_50_59", "fgm_60p", "fgmiss", "xpm"];
const DEF_KEYS = ["sack", "int", "fum_rec", "def_td", "safe"];
const TD_KEYS = new Set(["pass_td", "rush_td", "rec_td", "def_td"]);
/** Team-allowed totals: levels, not counting stats, so volume multipliers never touch them. */
export const ALLOWED_KEYS = ["pts_allow", "yds_allow"];
/**
 * How fast each kind of stat earns trust over the prior. Opportunity (attempts,
 * targets, carries) settles in a few games; touchdowns and interceptions take
 * far longer, so one multi-TD week can't move a player like a jump in targets.
 */
const VOLUME_KEYS = new Set(["pass_att", "pass_cmp", "rush_att", "rec_tgt", "rec"]);
const SLOW_KEYS = new Set(["pass_td", "rush_td", "rec_td", "pass_int", "def_td", "fum", "fum_lost"]);
export function priorStrengthFor(key: string, priorStrength: number) {
  if (VOLUME_KEYS.has(key)) return priorStrength * 0.6;
  if (SLOW_KEYS.has(key)) return priorStrength * 2;
  return priorStrength;
}

/** Per-game archetype for each position, later rescaled to the prior. */
const ARCHETYPES: Record<string, StatLine> = {
  // Fumbles and first downs are in every template so leagues that score them
  // never see those stats shrunk toward zero by the prior.
  QB: { pass_att: 33, pass_cmp: 21, pass_yd: 235, pass_td: 1.5, pass_int: 0.7, pass_fd: 11, rush_att: 4, rush_yd: 18, rush_td: 0.2, rush_fd: 1.2, fum: 0.35, fum_lost: 0.15 },
  RB: { rush_att: 13, rush_yd: 55, rush_td: 0.4, rush_fd: 3, rec_tgt: 3.3, rec: 2.6, rec_yd: 20, rec_td: 0.12, rec_fd: 1, fum: 0.12, fum_lost: 0.06 },
  WR: { rec_tgt: 6.5, rec: 4.2, rec_yd: 52, rec_td: 0.33, rec_fd: 2.5, rush_att: 0.2, rush_yd: 1.2, fum: 0.06, fum_lost: 0.03 },
  TE: { rec_tgt: 5, rec: 3.5, rec_yd: 38, rec_td: 0.28, rec_fd: 1.9, fum: 0.05, fum_lost: 0.03 },
  K: { fgm_20_29: 0.4, fgm_30_39: 0.5, fgm_40_49: 0.4, fgm_50_59: 0.2, fgmiss: 0.2, xpm: 2.2 },
  DEF: { sack: 2.3, int: 0.8, fum_rec: 0.6, def_td: 0.12, safe: 0.03, pts_allow: 21, yds_allow: 330 },
};

export function neutralPoints(stats: StatLine, position: string) {
  return scoreStatLine(stats, position, DEFAULT_SCORING);
}

function clamp(value: number, low: number, high: number) {
  return Math.min(high, Math.max(low, value));
}

function round2(value: number) {
  return Math.round(value * 100) / 100;
}

function scaleLine(line: StatLine, keys: string[], factor: number): StatLine {
  const out: StatLine = { ...line };
  for (const key of keys) {
    const value = out[key];
    if (typeof value === "number") out[key] = value * factor;
  }
  return out;
}

function multiplyLine(line: StatLine, factor: number, skip: string[] = []): StatLine {
  const out: StatLine = {};
  for (const [key, value] of Object.entries(line)) {
    out[key] = skip.includes(key) ? value : value * factor;
  }
  return out;
}

/** Archetype for a position, rescaled so it scores `points` in neutral PPR. */
export function priorLine(position: string, points: number): StatLine {
  const base = ARCHETYPES[position] ?? ARCHETYPES["WR"]!;
  const line: StatLine = { ...base };
  if (position === "DEF") {
    const baseScore = neutralPoints(line, position);
    const counting = neutralPoints({ ...line, pts_allow: undefined as unknown as number, yds_allow: undefined as unknown as number }, position);
    const floor = baseScore - counting;
    const target = Math.max(0.5, points - floor);
    const factor = counting > 0 ? clamp(target / counting, 0.3, 3) : 1;
    return { ...scaleLine(line, DEF_KEYS, factor), pts_allow: line["pts_allow"] ?? 21, yds_allow: line["yds_allow"] ?? 330 };
  }
  const baseScore = neutralPoints(line, position);
  if (baseScore <= 0) return line;
  // The floor has to go near zero: a third-string quarterback must be allowed
  // to project like a third-string quarterback, not like a starter's shadow.
  const factor = clamp(points / baseScore, 0.02, 3);
  return multiplyLine(line, factor, ALLOWED_KEYS);
}

export interface ObservedWeek {
  week: number;
  stats: StatLine;
}

/**
 * Recency-weighted per-game rates from games the player actually played.
 * Half-life of three games: last week counts roughly twice as much as three
 * weeks ago, so a changed role shows up fast without one spike taking over.
 */
export function observedLine(weeks: ObservedWeek[], throughWeek: number): { line: StatLine; games: number } {
  if (weeks.length === 0) return { line: {}, games: 0 };
  const totals: StatLine = {};
  let weightSum = 0;
  for (const w of weeks) {
    const age = Math.max(0, throughWeek - w.week);
    const weight = Math.pow(0.5, age / RECENCY_HALF_LIFE);
    weightSum += weight;
    for (const [key, value] of Object.entries(w.stats)) {
      if (typeof value !== "number" || !Number.isFinite(value)) continue;
      totals[key] = (totals[key] ?? 0) + value * weight;
    }
  }
  if (weightSum <= 0) return { line: {}, games: 0 };
  const line: StatLine = {};
  for (const [key, value] of Object.entries(totals)) line[key] = value / weightSum;
  return { line, games: weeks.length };
}

/**
 * Drop games a player clearly didn't finish (hurt early, ejected): usage and
 * points both collapse far below his own norm. Counting them as full games
 * dragged returning starters down for weeks. Same rule as the season context.
 */
export function dropPartialGames(weeks: ObservedWeek[], position: string): ObservedWeek[] {
  if (weeks.length < 3 || !["QB", "RB", "WR", "TE"].includes(position)) return weeks;
  const games = weeks.map((w) => ({
    week: w.week,
    points: neutralPoints(w.stats, position),
    opportunities: Number(w.stats["rush_att"] ?? 0) + Number(w.stats["rec_tgt"] ?? 0) + (position === "QB" ? Number(w.stats["pass_att"] ?? 0) : 0),
    rushAttempts: Number(w.stats["rush_att"] ?? 0),
    targets: Number(w.stats["rec_tgt"] ?? 0),
    touchdowns: 0,
  }));
  const dropped = new Set(partialGameWeeks(games));
  return dropped.size ? weeks.filter((w) => !dropped.has(w.week)) : weeks;
}

/** Shrinkage blend: observed earns its weight as games pile up. */
export function blendLines(
  prior: StatLine,
  observed: StatLine,
  games: number,
  priorStrength: number = DEFAULT_MODEL_PARAMS.priorStrength,
): StatLine {
  const keys = new Set([...Object.keys(prior), ...Object.keys(observed)]);
  const out: StatLine = {};
  for (const key of keys) {
    const p = prior[key] ?? 0;
    const o = observed[key] ?? 0;
    const w = games / (games + priorStrengthFor(key, priorStrength));
    out[key] = p * (1 - w) + o * w;
  }
  return out;
}


export interface GameContext {
  /** Opponent-adjusted points allowed to this position, relative to average. 1 = neutral. */
  matchupRatio: number | null;
  /** Implied points for this player's team from the betting total and spread. */
  impliedTotal: number | null;
  /** This team's spread. Negative means favoured. */
  spread: number | null;
  /** The opponent's implied points — what a team defense is expected to allow. */
  oppImplied?: number | null;
  windMph: number | null;
  precipPct: number | null;
  dome: boolean;
  /** No game this week (bye or unscheduled). */
  bye: boolean;
  injuryStatus: string;
  /**
   * Odds this player is actually on the field in a real role this week, from
   * depth position and how recently he has played. 1 = a locked-in starter.
   * Without it a backup gets a starter's line and simply scores zero.
   */
  playProbability?: number;
}

/** Market projection below this share of ours = he no longer has the role. */
export const ROLE_GONE_RATIO = 0.3;

export interface Contribution {
  label: string;
  points: number;
}

export interface ProjectionResult {
  stats: StatLine;
  points: number;
  confidence: Confidence;
  contributions: {
    base: number;
    matchup: number;
    gameScript: number;
    weather: number;
    /** What anchoring to the market projection added or removed. */
    market?: number;
    availability: number;
    /** What the learned weekly correction added or removed. */
    calibration?: number;

    total: number;
    priorWeight: number;
    games: number;
    notes: string[];
  };
}

export function availabilityMultiplier(status: string): number {
  const s = (status ?? "").toUpperCase().trim();
  if (!s || s === "ACTIVE" || s === "HEALTHY") return 1;
  // One shared list (injury-status.ts): before, NFI and the long spellings fell through to 95%.
  if (notPlaying(s)) return 0;
  if (s === "QUESTIONABLE" || s === "Q") return 0.85;
  return 0.95;
}

export interface ProjectInput {
  position: string;
  priorPoints: number;
  observed: ObservedWeek[];
  throughWeek: number;
  context: GameContext;
  /** Learned dials for this position. Defaults are the shipped starting point. */
  params?: Partial<ModelParams> | undefined;
  /** Market (Sleeper) weekly projection, already role- and usage-aware. */
  anchorPoints?: number | null | undefined;
}

/** Full model for one player-week. Returns a stat line plus the reasoning. */
export function projectPlayerWeek(input: ProjectInput): ProjectionResult {
  const { position, context } = input;
  const params: ModelParams = { ...DEFAULT_MODEL_PARAMS, ...(input.params ?? {}) };
  const notes: string[] = [];

  const prior = priorLine(position, Math.max(0, input.priorPoints));
  const { line: observed, games } = observedLine(input.observed, input.throughWeek);
  let blended = games > 0 ? blendLines(prior, observed, games, params.priorStrength) : prior;
  // Small-sample guard: with under 3 real games, a hot start can lift the
  // baseline by at most BREAKOUT_CAP points over the preseason expectation.
  if (games > 0 && games < 3) {
    const priorPts = neutralPoints(prior, position);
    const blendPts = neutralPoints(blended, position);
    const cap = priorPts + BREAKOUT_CAP;
    if (blendPts > cap && blendPts > 0) {
      blended = multiplyLine(blended, cap / blendPts, ALLOWED_KEYS);
      notes.push("Small sample: breakout lift capped until the role holds");
    }
  }
  const basePoints = neutralPoints(blended, position);
  const priorWeight = 1 - games / (games + params.priorStrength);

  // Stage 1: opponent strength for this position.
  let line = blended;
  if (context.matchupRatio && Number.isFinite(context.matchupRatio)) {
    const span = clamp(0.45 * params.matchupWeight, 0.02, 0.4);
    const mult = clamp(1 + params.matchupWeight * (context.matchupRatio - 1), 1 - span, 1 + span);
    line = multiplyLine(line, mult, ALLOWED_KEYS);
    if (mult > 1.03) notes.push("Favourable matchup for the position");
    if (mult < 0.97) notes.push("Tough matchup for the position");
  }
  const afterMatchup = neutralPoints(line, position);

  // Stage 2: how many points this offence is expected to score, and how the
  // spread pushes them toward running or throwing.
  if (context.impliedTotal && Number.isFinite(context.impliedTotal)) {
    const ratio = context.impliedTotal / NEUTRAL_IMPLIED_TOTAL;
    const tw = clamp(params.totalWeight, 0, 2);
    const tdMult = clamp(1 + 0.8 * tw * (ratio - 1), 1 - 0.2 * tw, 1 + 0.25 * tw);
    const volMult = clamp(1 + 0.25 * tw * (ratio - 1), 1 - 0.08 * tw, 1 + 0.1 * tw);

    line = multiplyLine(line, volMult, [...ALLOWED_KEYS, ...TD_KEYS]);
    const withTd: StatLine = { ...line };
    for (const key of TD_KEYS) if (typeof withTd[key] === "number") withTd[key] = withTd[key]! * tdMult;
    line = withTd;
    if (context.impliedTotal >= 26) notes.push(`High-scoring spot (${context.impliedTotal.toFixed(1)} implied)`);
    if (context.impliedTotal <= 18.5) notes.push(`Low team total (${context.impliedTotal.toFixed(1)} implied)`);
  }
  if (context.spread !== null && Number.isFinite(context.spread)) {
    const favoured = -context.spread;
    const rushMult = clamp(1 + 0.02 * favoured, 0.9, 1.15);
    const passMult = clamp(1 - 0.012 * favoured, 0.88, 1.12);
    line = scaleLine(line, RUSH_KEYS, rushMult);
    line = scaleLine(line, PASS_KEYS, passMult);
    line = scaleLine(line, REC_KEYS, passMult);
    if (favoured >= 7) notes.push("Heavy favourite, script leans run");
    if (favoured <= -7) notes.push("Underdog, script leans pass");
  }
  const afterScript = neutralPoints(line, position);

  // Stage 3: weather. Domes are neutral; wind hurts throwing and kicking most.
  if (!context.dome) {
    const wind = context.windMph ?? 0;
    if (wind > 12) {
      const passMult = Math.max(0.86, 1 - 0.012 * (wind - 12));
      const kickMult = Math.max(0.85, 1 - 0.015 * (wind - 12));
      line = scaleLine(line, PASS_KEYS, passMult);
      line = scaleLine(line, REC_KEYS, passMult);
      line = scaleLine(line, KICK_KEYS, kickMult);
      notes.push(`Wind ${Math.round(wind)} mph`);
    }
    const precip = context.precipPct ?? 0;
    if (precip >= 50) {
      line = scaleLine(line, PASS_KEYS, 0.97);
      line = scaleLine(line, REC_KEYS, 0.97);
      line = scaleLine(line, RUSH_KEYS, 1.02);
      notes.push("Rain or snow in the forecast");
    }
  }
  const afterWeather = neutralPoints(line, position);

  // Stage 3a: a team defense allows roughly what the betting market expects the
  // opponent to score. Without this every D/ST carried ~21 points allowed, so
  // league points-allowed and yards-allowed brackets were nearly identical for
  // every defense. Only the line's shape changes here; the market anchor below
  // still sets the total, because the market already prices the opponent in.
  if (position === "DEF" && context.oppImplied != null && Number.isFinite(context.oppImplied) && context.oppImplied > 0) {
    const opp = context.oppImplied;
    const own = line["pts_allow"] ?? 21;
    const yards = line["yds_allow"] ?? 330;
    line = {
      ...line,
      pts_allow: 0.75 * opp + 0.25 * own,
      yds_allow: yards * clamp(Math.pow(opp / NEUTRAL_IMPLIED_TOTAL, 0.5), 0.85, 1.15),
    };
    if (opp <= 18.5) notes.push(`Opponent implied for only ${opp.toFixed(1)}`);
    if (opp >= 26) notes.push(`Opponent implied for ${opp.toFixed(1)}`);
  }
  // Points that come from allowed-total brackets, which multipliers never scale.
  const allowedPoints = (l: StatLine) =>
    position === "DEF" ? neutralPoints(l, position) - neutralPoints({ ...l, pts_allow: undefined as unknown as number, yds_allow: undefined as unknown as number }, position) : 0;

  // Stage 3b: market anchor. The outside projection already knows the depth
  // chart and role; we keep our context edges by carrying the same relative
  // lift on top of it instead of replacing it.
  let afterAnchor = afterWeather;
  const anchor = input.anchorPoints;
  if (anchor != null && anchor > 0 && afterWeather > 0) {
    const edge = clamp(afterWeather / Math.max(0.5, basePoints), 0.88, 1.15);
    // The market under a third of our number means the role is gone (a starter
    // benched back to backup, a QB who filled in for an injury). Our line is built
    // from the games he started, so blending kept ~40% of a starter's projection for
    // a backup. Then the market's number stands on its own.
    const roleGone = anchor < ROLE_GONE_RATIO * afterWeather;
    const w = roleGone ? 1 : clamp(params.anchorWeight, 0, 1);
    const target = w * anchor * edge + (1 - w) * afterWeather;
    const fixed = allowedPoints(line);
    const counting = neutralPoints(line, position) - fixed;
    // Up to 8x (was 3x): a backup stepping into a starter's job has a tiny line of his own, and the
    // 3x limit held him at three times that however high the outside number went.
    const mult = counting > 0 ? clamp((target - fixed) / counting, roleGone ? 0.01 : 0.4, 8) : 1;
    if (mult > 3) notes.push("Bigger role this week than he has had");
    if (roleGone) notes.push("Role change: projected as a backup");
    line = multiplyLine(line, mult, ALLOWED_KEYS);
    afterAnchor = neutralPoints(line, position);
  }

  // Stage 4: can he even play, and is the role really his?
  const role = clamp(context.playProbability ?? 1, 0, 1);
  const avail = context.bye ? 0 : availabilityMultiplier(context.injuryStatus) * role;
  if (context.bye) notes.push("On bye");
  else if (avail === 0) notes.push("Not expected to play");
  else if (role < 0.5) notes.push("Backup role, limited snaps expected");
  else if (avail < 1) notes.push("Injury tag applied");
  // Not playing means no stat line at all — never a points-allowed bracket.
  if (avail === 0) line = {};
  else if (avail !== 1) line = multiplyLine(line, avail, ALLOWED_KEYS);
  const rawPoints = avail === 0 ? 0 : neutralPoints(line, position);

  // Stage 5: the learned correction. Finished weeks tell us how far off this
  // position has been running and whether the big games need more room, so the
  // whole line is nudged by what actually happened, not by a hand-picked guess.
  let finalPoints = rawPoints;
  if (rawPoints > 0 && (params.stretch !== 1 || params.bias !== 0)) {
    finalPoints = calibratePoints(rawPoints, params.stretch, params.bias);
    const fixed = allowedPoints(line);
    const ratio = rawPoints - fixed > 0 ? Math.max(0, finalPoints - fixed) / (rawPoints - fixed) : 1;
    if (Number.isFinite(ratio) && ratio >= 0 && Math.abs(ratio - 1) > 0.001) {
      line = multiplyLine(line, ratio, ALLOWED_KEYS);
    }
  }

  const hasOdds = context.impliedTotal !== null || context.spread !== null;
  const confidence: Confidence = games >= 4 && hasOdds ? "high" : games >= 2 ? "medium" : "low";

  const stats: StatLine = {};
  for (const [key, value] of Object.entries(line)) {
    if (typeof value === "number" && Number.isFinite(value) && value !== 0) stats[key] = round2(value);
  }

  return {
    stats,
    points: round2(Math.max(0, finalPoints)),
    confidence,
    contributions: {
      base: round2(basePoints),
      matchup: round2(afterMatchup - basePoints),
      gameScript: round2(afterScript - afterMatchup),
      weather: round2(afterWeather - afterScript),
      market: round2(afterAnchor - afterWeather),
      availability: round2(rawPoints - afterAnchor),
      calibration: round2(finalPoints - rawPoints),
      total: round2(Math.max(0, finalPoints)),
      priorWeight: round2(priorWeight),
      games,
      notes,
    },
  };
}

