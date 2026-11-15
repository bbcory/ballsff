/**
 * Where the ball is on a 0–100 field (0 = away end zone, 100 = home end zone), worked out
 * from the spot ESPN prints ("DAL 16") so it can't be flipped, plus which way the offense
 * is going, the line to gain, yards to the end zone and red zone (pure, tested).
 *
 * ESPN's raw yardLine isn't always measured from the same end, which put the ball at the
 * wrong end of the field ("DAL 16" drawn next to the 49ers' end zone).
 */

export interface FieldInput {
  /** "DAL 16", "SF 35", "50". */
  spot?: string | null;
  /** Abbreviation of the team with the ball. */
  possession?: string | null;
  homeCode: string;
  awayCode: string;
  /** Yards to go for a first down. */
  distance?: number | null;
  /** "1st & Goal at DAL 4" → goal to go. */
  downText?: string | null;
  yardsToEndzone?: number | null;
  /** ESPN's raw field number, last resort. */
  yardLine?: number | null;
  espnRedZone?: boolean | null;
}

export interface FieldPosition {
  ballPct: number | null;
  firstDownPct: number | null;
  /** Which end zone the offense is driving at. */
  attacking: "home" | "away" | null;
  yardsToGoal: number | null;
  redZone: boolean;
}

const clamp = (n: number) => Math.max(0, Math.min(100, n));
const norm = (s: string) => s.toUpperCase().replace(/[^A-Z]/g, "");

/** Some feeds use a different abbreviation in the spot than the scoreboard (WSH/WAS, JAC/JAX). */
function sameTeam(a: string, b: string) {
  const x = norm(a), y = norm(b);
  if (!x || !y) return false;
  if (x === y) return true;
  const alias: Record<string, string> = { WAS: "WSH", JAC: "JAX", LA: "LAR", ARZ: "ARI", BLT: "BAL", CLV: "CLE", HST: "HOU", SL: "LAR" };
  return (alias[x] ?? x) === (alias[y] ?? y);
}

export function fieldPosition(i: FieldInput): FieldPosition {
  const attacking: FieldPosition["attacking"] = i.possession ? (sameTeam(i.possession, i.awayCode) ? "home" : sameTeam(i.possession, i.homeCode) ? "away" : null) : null;

  let ball: number | null = null;
  const spot = String(i.spot ?? "").trim();
  const m = spot.match(/^([A-Za-z]{2,4})\s+(\d{1,2})$/);
  if (m) {
    const n = Number(m[2]);
    if (sameTeam(m[1]!, i.homeCode)) ball = 100 - n;
    else if (sameTeam(m[1]!, i.awayCode)) ball = n;
  } else if (/^50$/.test(spot)) ball = 50;
  if (ball == null && i.yardsToEndzone != null && attacking) ball = attacking === "home" ? 100 - i.yardsToEndzone : i.yardsToEndzone;
  if (ball == null && i.yardLine != null) ball = i.yardLine;
  if (ball == null) return { ballPct: null, firstDownPct: null, attacking, yardsToGoal: null, redZone: Boolean(i.espnRedZone) };
  ball = clamp(ball);

  const yardsToGoal = attacking === "home" ? 100 - ball : attacking === "away" ? ball : null;
  const goalToGo = /goal/i.test(i.downText ?? "");
  const dist = goalToGo && yardsToGoal != null ? yardsToGoal : i.distance;
  const firstDownPct = dist != null && attacking ? clamp(ball + (attacking === "home" ? dist : -dist)) : null;
  const redZone = yardsToGoal != null ? yardsToGoal <= 20 : Boolean(i.espnRedZone);
  return { ballPct: ball, firstDownPct, attacking, yardsToGoal, redZone };
}
