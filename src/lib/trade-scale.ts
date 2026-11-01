/**
 * Week-by-week trade value and its internal comparison scale.
 *
 * A player's value is built one remaining week at a time instead of from an
 * averaged rest-of-season total, so a short-term starting role, a bye, an
 * injury absence and a return from IR all land in the weeks they happen.
 * Pure functions only — the data loading lives in trade-grade.server.ts.
 */

export const TRADE_SCALE_MAX = 10000;
export const VALUE_GRADE_MAX = 99;

export type InjuryPhase = "healthy" | "questionable" | "doubtful" | "out" | "ir";

export function injuryPhase(status: string | null | undefined): InjuryPhase {
  const s = (status ?? "").toLowerCase();
  if (!s) return "healthy";
  if (s.startsWith("q")) return "questionable";
  if (s.startsWith("doubt") || s === "d") return "doubtful";
  if (s.includes("ir") || s.includes("reserve") || s.includes("pup") || s.includes("nfi")) return "ir";
  if (s.startsWith("o") || s.includes("sus")) return "out";
  return "healthy";
}

/** Weeks a player is expected to miss from today, by designation. */
export function expectedMissedWeeks(phase: InjuryPhase): number {
  switch (phase) {
    case "ir":
      return 4;
    case "out":
      return 1;
    default:
      return 0;
  }
}

/** Multiplier on the very next week for game-time designations. */
function nextWeekAvailability(phase: InjuryPhase): number {
  if (phase === "questionable") return 0.85;
  if (phase === "doubtful") return 0.25;
  return 1;
}

/** Share of value kept after returning from a multi-week absence. */
export const RETURN_UNCERTAINTY = 0.85;

export interface WeeklyValueInput {
  /** Projection for each remaining week, in order (null = no projection row). */
  weekly: (number | null)[];
  /** Healthy per-game rate, used for weeks after an injury return when the feed shows zeros. */
  healthyRate: number;
  injury: string | null | undefined;
  /** Weekly replacement level at his position. */
  replacement: number;
  /** Weekly points of the last league-wide starter at his position. */
  starterLine: number;
  /** True for weeks that are fantasy playoff weeks, same order as `weekly`. */
  playoff: boolean[];
  /** True for bye weeks (always zero, never back-filled with the healthy rate). */
  bye?: boolean[];
}

export interface WeeklyValue {
  /** Value from the upcoming week only. */
  thisWeek: number;
  /** Value from all later weeks. */
  later: number;
  total: number;
  /** Value earned inside the fantasy playoff weeks only. */
  playoff: number;
  /** Points the player is expected to score across the remaining weeks. */
  expectedPoints: number;
  /** Week index (0-based) he is expected back, when injured. */
  returnIndex: number;
}

const DECAY = 0.97;
const PLAYOFF_BOOST = 1.25;

/**
 * Value of one week: full surplus above replacement, plus partial bench
 * credit that ramps from 70% of replacement up to replacement level — a
 * near-starter is worth something, true clutter is not.
 */
export function weekValue(points: number, replacement: number, starterLine: number): number {
  if (points <= 0 || replacement <= 0) return Math.max(0, points - Math.max(0, replacement));
  if (points >= replacement) {
    // Start likelihood: anyone at or above the starter line starts every week.
    const line = Math.max(starterLine, replacement + 0.01);
    const start = Math.min(1, 0.6 + 0.4 * ((points - replacement) / (line - replacement)));
    return (points - replacement) * start + benchCredit(replacement, replacement);
  }
  return benchCredit(points, replacement);
}

function benchCredit(points: number, replacement: number): number {
  const floor = replacement * 0.7;
  if (points <= floor) return 0;
  return (points - floor) * 0.35;
}

export function weeklyTradeValue(input: WeeklyValueInput): WeeklyValue {
  const phase = injuryPhase(input.injury);
  const missed = expectedMissedWeeks(phase);
  let thisWeek = 0;
  let later = 0;
  let playoff = 0;
  let expected = 0;
  input.weekly.forEach((raw, index) => {
    let points: number;
    if (index < missed || input.bye?.[index]) points = 0;
    else {
      const projected = raw ?? input.healthyRate;
      // The feed often keeps an injured player at zero for every week; after
      // the expected return use his healthy rate instead.
      const afterReturn = missed > 0 && projected <= 0.1 ? input.healthyRate : projected;
      points = afterReturn * (missed > 0 ? RETURN_UNCERTAINTY : 1);
      if (index === 0) points *= nextWeekAvailability(phase);
    }
    expected += points;
    const weight = Math.pow(DECAY, index) * (input.playoff[index] ? PLAYOFF_BOOST : 1);
    const value = weekValue(points, input.replacement, input.starterLine) * weight;
    if (index === 0) thisWeek += value;
    else later += value;
    if (input.playoff[index]) playoff += value;
  });
  return {
    thisWeek,
    later,
    total: thisWeek + later,
    playoff,
    expectedPoints: expected,
    returnIndex: missed,
  };
}

/**
 * Contingent value for a backup behind a starter on the same NFL team: the
 * starter's value times the chance the backup inherits the job. Running backs
 * carry the most handcuff value. Capped below a marginal starter.
 */
export function insuranceValue(
  position: string,
  depthOrder: number,
  leadValue: number,
  leadInjured: boolean,
  cap: number,
): number {
  if (depthOrder < 2 || leadValue <= 0) return 0;
  const base = position === "RB" ? 0.22 : position === "QB" ? 0.05 : position === "TE" ? 0.05 : 0.04;
  const share = (depthOrder === 2 ? base : base * 0.35) * (leadInjured ? 1.6 : 1);
  return Math.min(leadValue * share, cap);
}

/**
 * Normalize raw model value for internal package comparison. The power curve
 * keeps bench differences available to the grader instead of rounding away.
 */
export function toTradePoints(value: number, maxValue: number): number {
  if (value <= 0 || maxValue <= 0) return 0;
  const ratio = Math.min(1.2, value / maxValue);
  return Math.round(TRADE_SCALE_MAX * Math.pow(ratio, 0.8));
}

/**
 * Convert any league-relative internal value into the public 1–99 Value Grade.
 * A square-root curve: the league's best asset is 99, every-week starters
 * land in the 70s–80s, flex pieces in the 50s–60s and true depth below that.
 * (The old 1.35 power curve pushed solid starters into the 30s.)
 */
export const VALUE_GRADE_CURVE = 0.5;
export function tradeValueGrade(value: number, maxValue = TRADE_SCALE_MAX): number {
  if (value <= 0 || maxValue <= 0) return 1;
  const ratio = Math.min(1, value / maxValue);
  return Math.min(VALUE_GRADE_MAX, Math.max(1, Math.round(1 + 98 * Math.pow(ratio, VALUE_GRADE_CURVE))));
}

/** Plain tier name for a Value Grade. */
export function valueGradeTier(grade: number): string {
  if (grade >= 90) return "Elite";
  if (grade >= 80) return "Every-week starter";
  if (grade >= 68) return "Solid starter";
  if (grade >= 55) return "Flex";
  if (grade >= 35) return "Bench";
  return "Fringe";
}

/**
 * Bench-spot cost: when a team takes back more players than it sends and that
 * pushes it over the roster limit, it must drop its lowest-valued players.
 */
export function rosterSpotCost(afterValues: number[], limit: number): number {
  const over = afterValues.length - limit;
  if (over <= 0) return 0;
  return [...afterValues].sort((a, b) => a - b).slice(0, over).reduce((n, v) => n + v, 0);
}
