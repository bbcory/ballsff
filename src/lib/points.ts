/**
 * BB Points: plain labels for ledger entries and the weekly goals checklist.
 * Pure and client-safe. Points are free, have no cash value and never change
 * fantasy or live results.
 */

export interface PointsEntry { amount: number; reason: string; at: string }

/** Daily earning cap enforced by predict_award (bank shows the same number). */
export const DAILY_CAP = 400;

const LABELS: Record<string, string> = {
  fantasy_checkin: "Weekly league check-in",
  fantasy_moves: "Active manager",
  fantasy_trade: "Trade completed",
  fantasy_win: "Matchup win",
  fantasy_top: "Top score of the week",
  stub_log: "Logged a game in Stubs",
  stub_removed: "Stub removed",
  scores_checkin: "Daily Scores check-in",
  first_play_of_day: "First pick of the day",
  free_pick_win: "Correct pick",
  free_streak_milestone: "Pick streak",
  play_void_return: "Pick returned",
  mini_game_win: "Mini game win",
  mini_play_streak: "Mini game streak",
  mini_refund: "Mini game refund",
  shop: "Shop purchase",
  card_buy: "Player Card",
  moment_claim: "Moment claimed",
};

/** Friendly wording for a ledger reason; unknown codes are tidied, never hidden. */
export function pointsReasonLabel(reason: string): string {
  const r = reason.trim();
  if (LABELS[r]) return LABELS[r]!;
  if (/^mini_/.test(r)) return "Mini game";
  // Already human ("Superlative: Top Dog", "Admin: bonus").
  if (/[A-Z ]/.test(r)) return r;
  const words = r.replace(/_/g, " ");
  return words.charAt(0).toUpperCase() + words.slice(1);
}

export interface Goal {
  key: string;
  label: string;
  how: string;
  amount: number;
  /** Ledger reasons that complete this goal. */
  reasons: string[];
  /** "day" goals reset daily, "week" goals every fantasy week (Tuesday). */
  every: "day" | "week";
  /** Where to go to do it. */
  to: string;
}

export const GOALS: Goal[] = [
  { key: "scores", label: "Check in on Scores", how: "Open Scores once a day", amount: 5, reasons: ["scores_checkin"], every: "day", to: "/live" },
  { key: "checkin", label: "Visit your league", how: "Open your league home", amount: 15, reasons: ["fantasy_checkin"], every: "week", to: "/" },
  { key: "moves", label: "Make a roster move", how: "Add, drop or claim a player", amount: 10, reasons: ["fantasy_moves"], every: "week", to: "/players" },
  { key: "stub", label: "Log a game you went to", how: "Add it in Stubs (recent games)", amount: 15, reasons: ["stub_log"], every: "week", to: "/stubs" },
  { key: "trade", label: "Complete a trade", how: "Any accepted trade", amount: 20, reasons: ["fantasy_trade"], every: "week", to: "/trades" },
  { key: "win", label: "Win your matchup", how: "Paid the week after", amount: 40, reasons: ["fantasy_win"], every: "week", to: "/matchups" },
];

/** Start of today and of the current fantasy week (Tuesday), in Eastern time, as epoch ms. */
export function periodStarts(now = Date.now()): { day: number; week: number } {
  // Eastern offset for this instant (handles daylight time).
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: "America/New_York", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", second: "2-digit", hourCycle: "h23",
  }).formatToParts(new Date(now));
  const get = (t: string) => Number(parts.find((p) => p.type === t)?.value ?? 0);
  const asUtc = Date.UTC(get("year"), get("month") - 1, get("day"), get("hour"), get("minute"), get("second"));
  const offset = asUtc - Math.floor(now / 1000) * 1000; // ET wall clock minus UTC
  const day = Date.UTC(get("year"), get("month") - 1, get("day")) - offset;
  const weekday = new Date(Date.UTC(get("year"), get("month") - 1, get("day"))).getUTCDay(); // 0 Sun … 2 Tue
  const sinceTuesday = (weekday - 2 + 7) % 7;
  return { day, week: day - sinceTuesday * 86_400_000 };
}

export interface GoalStatus extends Goal { done: boolean }

/** Which goals are already done this day/week, from recent ledger entries. */
export function goalStatus(history: PointsEntry[], now = Date.now()): GoalStatus[] {
  const { day, week } = periodStarts(now);
  return GOALS.map((g) => {
    const since = g.every === "day" ? day : week;
    const done = history.some((h) => h.amount > 0 && g.reasons.includes(h.reason) && Date.parse(h.at) >= since);
    return { ...g, done };
  });
}

/** Points earned since a moment, counting only positive entries. */
export function earnedSince(history: PointsEntry[], since: number): number {
  return history.reduce((n, h) => (h.amount > 0 && Date.parse(h.at) >= since ? n + h.amount : n), 0);
}
