/**
 * Live Picks (pure, client-safe): free calls on live team games. Nothing is
 * staked and nothing can be lost — a correct call pays a few BB Points, a
 * streak of correct calls pays a bonus, and there's a daily limit.
 * Separate from Predict; no lines, no odds, no spreads.
 */

export type PickKind = "winner" | "next_score" | "rest_of_way";
export type PickSide = "home" | "away";
export type PickStatus = "open" | "won" | "lost" | "void";

/** Team sports Live Picks runs on. */
export const PICK_SPORTS = ["nfl", "ncaaf", "nba", "wnba", "ncaam", "ncaaw", "nhl", "mlb", "soccer"] as const;

/**
 * "Who scores next" only where scores are spaced out enough to settle from
 * the once-a-minute score refresh (basketball scores too often between reads).
 */
const NEXT_SCORE_SPORTS = new Set(["nfl", "ncaaf", "nhl", "mlb", "soccer"]);

const REG_PERIODS: Record<string, number> = { nfl: 4, ncaaf: 4, nba: 4, wnba: 4, ncaaw: 4, ncaam: 2, nhl: 3, mlb: 9, soccer: 2 };

export const PICK_POINTS: Record<PickKind, number> = { winner: 10, next_score: 5, rest_of_way: 10 };
/** Bonus every this many correct calls in a row. */
export const STREAK_STEP = 5;
export const STREAK_BONUS = 25;
/** Calls per person per day (Eastern). */
export const DAILY_PICKS = 25;
/** "Who scores next" calls per game per person. */
export const NEXT_SCORE_PER_GAME = 8;
/**
 * A score first seen this soon after a "who scores next" call is voided, not
 * paid: TV and other apps can run ahead of the feed, so a call made after the
 * score already happened must never win.
 */
export const NEXT_SCORE_GRACE_S = 60;
/** An open call on a game that never finishes (postponed, feed gone) is voided after this. */
export const STALE_HOURS = 36;

export const KIND_LABEL: Record<PickKind, string> = {
  winner: "Who wins",
  next_score: "Who scores next",
  rest_of_way: "Who scores more the rest of the way",
};

export interface PickGame {
  sport: string;
  status: "pre" | "in" | "post";
  period: number;
  home: { code: string; score: number | null };
  away: { code: string; score: number | null };
}

export function isPickSport(sport: string): boolean {
  return (PICK_SPORTS as readonly string[]).includes(sport);
}

/** Which calls are open on this game right now, with the reason when one isn't. */
export function pickWindow(game: PickGame): Record<PickKind, { open: boolean; reason: string }> {
  const sport = game.sport;
  const reg = REG_PERIODS[sport] ?? 4;
  const closed = (reason: string) => ({ open: false, reason });
  const ok = { open: true, reason: "" };
  if (!isPickSport(sport)) {
    const no = closed("Live Picks isn't on for this sport.");
    return { winner: no, next_score: no, rest_of_way: no };
  }
  if (game.status === "post") {
    const done = closed("This game is final.");
    return { winner: done, next_score: done, rest_of_way: done };
  }
  const pre = game.status === "pre";
  // Winner: before kickoff or during the first period/quarter/half/inning-1.
  const winner = pre || game.period <= 1 ? ok : closed("Who wins closes after the first period.");
  const next_score = !NEXT_SCORE_SPORTS.has(sport)
    ? closed("Scores come too fast in this sport for this call.")
    : pre
      ? closed("Opens at the start of the game.")
      : ok;
  // Rest of the way: live, and not in the final regulation period or later.
  const rest_of_way = pre ? closed("Opens at the start of the game.") : game.period >= reg ? closed("Closes at the start of the final period.") : ok;
  return { winner, next_score, rest_of_way };
}

export interface OpenPick {
  kind: PickKind;
  side: PickSide;
  base_home: number;
  base_away: number;
  created_at: string;
}

/**
 * Settle one open call against the game as it stands. Null = still open.
 * Ties and simultaneous scores (both teams scored between reads) are void, never lost.
 */
export function settlePick(p: OpenPick, game: PickGame | null, now: Date = new Date()): { status: Exclude<PickStatus, "open"> } | null {
  const age = now.getTime() - Date.parse(p.created_at);
  if (!game) return age > STALE_HOURS * 3_600_000 ? { status: "void" } : null;
  const h = Number(game.home.score ?? 0);
  const a = Number(game.away.score ?? 0);
  const final = game.status === "post";

  if (p.kind === "next_score") {
    const homeUp = h > p.base_home;
    const awayUp = a > p.base_away;
    if ((homeUp || awayUp) && age < NEXT_SCORE_GRACE_S * 1000) return { status: "void" };
    if (homeUp && awayUp) return { status: "void" };
    if (homeUp || awayUp) return { status: (homeUp ? "home" : "away") === p.side ? "won" : "lost" };
    if (final) return { status: "void" }; // nobody scored again
    return age > STALE_HOURS * 3_600_000 ? { status: "void" } : null;
  }

  if (!final) return age > STALE_HOURS * 3_600_000 ? { status: "void" } : null;
  if (p.kind === "winner") {
    if (h === a) return { status: "void" };
    return { status: (h > a ? "home" : "away") === p.side ? "won" : "lost" };
  }
  // rest_of_way
  const dh = h - p.base_home;
  const da = a - p.base_away;
  if (dh === da) return { status: "void" };
  return { status: (dh > da ? "home" : "away") === p.side ? "won" : "lost" };
}

/** Current run of correct calls from settled results, newest first (voids are skipped). */
export function currentStreak(results: PickStatus[]): number {
  let n = 0;
  for (const r of results) {
    if (r === "void" || r === "open") continue;
    if (r === "won") n++;
    else break;
  }
  return n;
}

/** Bonus for reaching this streak length (every STREAK_STEP in a row). */
export function streakBonusAt(streak: number): number {
  return streak > 0 && streak % STREAK_STEP === 0 ? STREAK_BONUS : 0;
}

/** Plain record line: "12–7 · 63%". */
export function recordLine(won: number, lost: number): string {
  const total = won + lost;
  return total ? `${won}–${lost} · ${Math.round((won / total) * 100)}%` : "No calls settled yet";
}

/** What the call says, for history rows and toasts. */
export function pickLabel(kind: PickKind, teamCode: string): string {
  if (kind === "winner") return `${teamCode} wins`;
  if (kind === "next_score") return `${teamCode} scores next`;
  return `${teamCode} scores more the rest of the way`;
}
