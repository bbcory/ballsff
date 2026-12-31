/**
 * Fourth down, as a coach weighs it (Dec 31, 2026). Counted first, 6,000 games: as often as the real league all in all (1.40 tries a team and game; the league 1.41 in 2024), but like a table: 4th and 2 on the 20 never,
 * on the 25 always; 4th and 1 at midfield always; a punt from inside the other side's 40 a hundred times a season (the league: 15); and behind late he went for 4th and 17 on his own 21 with three and a half minutes left.
 * Real numbers used (Fox Sports, July 2025, for 2024): 4th and 1 gone for 71 % of the time, 88 % in the other half; 67 tries before the fourth quarter from inside his own 40 in the whole season. The rest of the table is
 * our judgment. Both teams, in games begun with it (`SimOptions.fourths`). Pure.
 */

/** THE SWITCH for games that begin now, in the new look. */
export const FOURTHS = { on: true };

export interface Fourth {
  togo: number;
  /** Yards from his own goal line. */
  yl: number;
  q: number;
  /** Seconds left in the half. */
  left: number;
  /** Points he is behind (ahead: below zero). */
  behind: number;
  timeouts: number;
  /** How long the kick would be, and how far his kicker is good from. */
  kick: number;
  range: number;
  /** The coach's nerve, -1 to 1. */
  nerve: number;
}
/** 4th and 1: this share of them thrown. */
export const SHORT_THROWN = 0.27;
export type Call4 = "go" | "fg" | "punt";

/** How often he goes, by spot (from his own goal line) and yards to go, on a normal down of a normal game. */
const SPOTS = [0, 20, 30, 40, 50, 60, 67, 80, 90, 101] as const;
const TABLE: Record<"1" | "2" | "3" | "5" | "8", readonly number[]> = {
  "1": [0.02, 0.2, 0.55, 0.74, 0.92, 0.95, 0.88, 0.78, 0.88],
  "2": [0, 0.03, 0.12, 0.25, 0.62, 0.85, 0.42, 0.22, 0.4],
  "3": [0, 0, 0.02, 0.07, 0.36, 0.72, 0.17, 0.07, 0.2],
  "5": [0, 0, 0, 0.02, 0.14, 0.5, 0.05, 0.02, 0.07],
  "8": [0, 0, 0, 0, 0.03, 0.3, 0.01, 0.01, 0.01],
};
export function goes(f: Pick<Fourth, "togo" | "yl" | "nerve">, push = 0): number {
  const row = TABLE[f.togo <= 1 ? "1" : f.togo <= 2 ? "2" : f.togo <= 3 ? "3" : f.togo <= 5 ? "5" : "8"], at = SPOTS.findIndex((s, i) => f.yl >= s && f.yl < SPOTS[i + 1]!), p = f.togo >= 10 ? 0 : (row[Math.max(0, at)] ?? 0);
  if (p <= 0) return 0;
  const o = Math.log(p / (1 - p)) + f.nerve * 0.9 + push;
  return 1 / (1 + Math.exp(-o));
}

/** `roll`: 0 to 1. */
export function fourthCall(f: Fourth, roll: number): Call4 {
  const good = f.kick <= f.range, long = f.kick <= f.range + 3, late = f.q >= 4;
  // Overtime and behind: this is the last of it.
  if (f.q >= 5 && f.behind > 0) return f.behind <= 3 && good ? "fg" : "go";
  if (f.q === 2 && f.left < 30) return good ? "fg" : "punt";
  if (late && f.behind > 0) {
    if (f.behind <= 3 && good) return f.togo <= 1 && f.left > 150 && roll < goes(f) ? "go" : "fg";
    // (Two scores: the three he needs anyway. One: with time for another drive.)
    if (good && f.togo > 2 && ((f.behind > 8 && f.behind <= 11) || (f.behind <= 8 && f.left > 240))) return "fg";
    // Far from it, a long way to go, and time to get the ball back: he punts.
    const back = f.behind <= 8 ? (f.timeouts >= 2 ? 150 : 210) : f.behind <= 16 ? 330 : 420;
    if (f.yl < 45 && f.togo >= 4 && f.left >= back) return "punt";
    if (f.left < 300 || (f.behind > 8 && f.left < 600)) return "go";
  }
  // The other side's 40 and nearer is no place to punt from: he goes, or takes the long kick.
  const p = goes(f, late && f.behind > 0 ? 0.6 : late && f.behind < 0 && f.left < 300 && f.yl < 50 ? -0.8 : 0);
  if (roll < p) return "go";
  if (good || (f.yl >= 60 && long)) return "fg";
  return f.yl >= 60 && f.togo <= 6 ? "go" : "punt";
}
