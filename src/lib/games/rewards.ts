/**
 * What Games pays and unlocks. BB Points from Games sit inside the app's
 * everyday 600-a-day cap (predict_award), except the one-time perfect-season
 * and streak rewards. BB Level is never stored here: it comes from lifetime
 * points like everywhere else (points.ts), and these unlocks read it.
 */
import { DAILY_GAMES, type GameKey, type GameSport } from "./sports";
import type { PerfectMode } from "./perfect";

export const GAMES_EARN = {
  /** Finish a daily game. */
  daily: 10,
  /** Solve a daily well (Mystery in 3 or fewer, flawless Grid, 5 of 5 rank…). */
  dailyGood: 10,
  /** Finish every daily game today (in one sport). */
  sweep: 40,
  /** Finish an Unlimited run (first UNLIMITED_PAID_PER_DAY a day). */
  unlimited: 5,
  /** Top 10 on a daily leaderboard (paid once a day). */
  top10: 25,
  /** Win a 1v1 (first DUEL_PAID_PER_DAY wins a day, DUEL_PAID_PER_RIVAL against the same person). */
  duel: 20,
  /** First perfect season in a sport, ever (outside the daily cap). */
  perfect: 500,
  streak7: 100,
  streak30: 400,
} as const;

export const UNLIMITED_PAID_PER_DAY = 5;
export const DUEL_PAID_PER_DAY = 5;
/** Paid wins a day against the same person, so two people can't trade wins for points. */
export const DUEL_PAID_PER_RIVAL = 2;

/** Ledger ref types (each covered by the once-only unique index in migration 0217). */
export const GAMES_REF = {
  daily: "games_daily",
  dailyGood: "games_daily_good",
  sweep: "games_sweep",
  unlimited: "games_unlimited",
  top10: "games_top10",
  duel: "games_duel",
  perfect: "games_perfect",
  streak7: "games_streak7",
  streak30: "games_streak30",
  /** Ladder season payout, once per season (index added in 0269). */
  ladder: "games_ladder",
} as const;

/** BB Level unlocks inside Games. The base games are never locked. */
export const GAMES_UNLOCKS: Array<{ level: number; key: string; label: string }> = [
  { level: 1, key: "classic", label: "Every game, Classic and Daily" },
  { level: 3, key: "knower", label: "Ball Knower mode" },
  { level: 3, key: "ranked", label: "Ranked 1v1 and the ladder" },
  { level: 5, key: "cap", label: "Salary Cap mode and the first court and field skins" },
  { level: 8, key: "franchise", label: "One Franchise and One Season modes" },
  { level: 10, key: "career", label: "Career mode in Build-a-Player" },
  { level: 12, key: "nomvp", label: "No MVPs and Role Players Only modes" },
  { level: 15, key: "extraSkip", label: "A second team re-spin in Unlimited" },
  { level: 20, key: "rank10", label: "Blind Rank 10 and animated result cards" },
  { level: 25, key: "legendSkins", label: "Legend skins for every board" },
  { level: 30, key: "hof", label: "Hall of Fame board and a gold name on leaderboards" },
];

export function unlockLevel(key: string): number {
  return GAMES_UNLOCKS.find((u) => u.key === key)?.level ?? 1;
}

export function unlocked(key: string, level: number): boolean {
  return level >= unlockLevel(key);
}

const MODE_UNLOCK: Record<PerfectMode, string> = {
  classic: "classic",
  daily: "classic",
  knower: "knower",
  cap: "cap",
  franchise: "franchise",
  season: "franchise",
  nomvp: "nomvp",
  role: "nomvp",
};

export function modeUnlocked(mode: PerfectMode, level: number): boolean {
  return unlocked(MODE_UNLOCK[mode], level);
}

/** Board skins by level: each game has a base look, then court/field skins and legend skins. */
export type BoardSkin = "base" | "night" | "legend" | "hof";
export function skinsFor(level: number): BoardSkin[] {
  const out: BoardSkin[] = ["base"];
  if (level >= 5) out.push("night");
  if (level >= 25) out.push("legend");
  if (level >= 30) out.push("hof");
  return out;
}

/**
 * Games streak: consecutive Eastern days with at least one finished daily.
 * Returns the new streak given the last day played and today.
 */
export function nextStreak(lastDay: string | null, today: string, streak: number): number {
  if (lastDay === today) return Math.max(1, streak);
  if (!lastDay) return 1;
  const d1 = Date.parse(`${lastDay}T12:00:00Z`);
  const d2 = Date.parse(`${today}T12:00:00Z`);
  const days = Math.round((d2 - d1) / 86_400_000);
  return days === 1 ? streak + 1 : 1;
}

/**
 * The streak as it stands today, for showing. The stored number only changes when a daily is
 * played, so a streak that was broken days ago still sits in the row: it counts only if the last
 * daily was today or yesterday. `atRisk`: alive, but today's daily hasn't been played yet.
 */
export function liveStreak(lastDay: string | null, today: string, streak: number): { streak: number; atRisk: boolean } {
  if (!lastDay || streak <= 0) return { streak: 0, atRisk: false };
  if (lastDay === today) return { streak, atRisk: false };
  const days = Math.round((Date.parse(`${today}T12:00:00Z`) - Date.parse(`${lastDay}T12:00:00Z`)) / 86_400_000);
  return days === 1 ? { streak, atRisk: true } : { streak: 0, atRisk: false };
}

/** Streak milestones paid when reached (7 and every 30). */
export function streakPayouts(prev: number, next: number): Array<{ ref: string; amount: number; id: string }> {
  const out: Array<{ ref: string; amount: number; id: string }> = [];
  if (prev < 7 && next >= 7) out.push({ ref: GAMES_REF.streak7, amount: GAMES_EARN.streak7, id: `7-${next}` });
  if (Math.floor(next / 30) > Math.floor(prev / 30)) out.push({ ref: GAMES_REF.streak30, amount: GAMES_EARN.streak30, id: `30-${next}` });
  return out;
}

/** What counts as "solving a daily well". `score` is the game's own score (see games.functions). */
export function dailyIsGood(game: GameKey, score: number, detail: Record<string, unknown>): boolean {
  switch (game) {
    case "mystery":
      return Boolean(detail["solved"]) && score >= 6; // 9 − guesses ≥ 6 → solved in 3 or fewer
    case "grid":
      return Number(detail["correct"] ?? 0) === 9;
    case "path":
      return score >= 4;
    case "chain":
      return Boolean(detail["solved"]) && Number(detail["links"] ?? 99) <= Number(detail["best"] ?? 0);
    case "higher":
      return score >= 8;
    case "match":
      return Number(detail["correct"] ?? 0) === 6;
    case "rank":
      return Number(detail["exact"] ?? 0) === Number(detail["size"] ?? 5);
    case "perfect":
      return score >= 0.85;
    default:
      return false;
  }
}

export const GAMES_BADGES: Array<{ key: string; label: string; blurb: string }> = [
  { key: "perfect-nba", label: "82-0", blurb: "Unbeaten NBA season" },
  { key: "perfect-nfl", label: "17-0", blurb: "Unbeaten NFL season" },
  { key: "perfect-wnba", label: "44-0", blurb: "Unbeaten WNBA season" },
  { key: "perfect-mlb", label: "162-0", blurb: "Unbeaten MLB season" },
  { key: "perfect-nhl", label: "82-0-0", blurb: "Unbeaten NHL season" },
  { key: "perfect-ncaaf", label: "12-0", blurb: "Unbeaten college football season" },
  { key: "perfect-ncaam", label: "32-0", blurb: "Unbeaten men's college hoops season" },
  { key: "perfect-ncaaw", label: "32-0 (W)", blurb: "Unbeaten women's college hoops season" },
  { key: "flawless-grid", label: "Flawless Grid", blurb: "Nine for nine" },
  { key: "rare-grid", label: "Deep Cut", blurb: "A flawless Grid with total rarity under 50" },
  { key: "first-guess", label: "Called It", blurb: "Mystery Player on the first guess" },
  { key: "streak-7", label: "Week Streak", blurb: "7 days of Games in a row" },
  { key: "streak-30", label: "Month Streak", blurb: "30 days in a row" },
  { key: "streak-100", label: "100 Club", blurb: "100 days in a row" },
  { key: "streak-365", label: "Every Day", blurb: "365 days in a row" },
  { key: "duel-10", label: "Duelist", blurb: "10 1v1 wins" },
  { key: "duel-50", label: "Gunslinger", blurb: "50 1v1 wins" },
];

export function streakBadges(streak: number): string[] {
  return [7, 30, 100, 365].filter((n) => streak >= n).map((n) => `streak-${n}`);
}

/** Daily games for a sport (Perfect Season Daily counts as one). */
export function dailyGamesFor(sport: GameSport): GameKey[] {
  void sport;
  return [...DAILY_GAMES];
}
