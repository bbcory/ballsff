/**
 * App-owned NFL week clock.
 *
 * The league rolls over to the next week at 12:00 AM Eastern every Tuesday,
 * regardless of when an outside feed decides to flip. Week 1 starts on the
 * Tuesday right after Labor Day (the Tuesday before the season opener).
 */

const WEEK_MS = 7 * 24 * 60 * 60 * 1000;
export const MAX_WEEK = 18;

/** Milliseconds to add to an Eastern wall-clock time to get UTC. */
function etOffsetMs(utc: Date) {
  const fmt = new Intl.DateTimeFormat("en-US", {
    timeZone: "America/New_York",
    hour12: false,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  });
  const p = Object.fromEntries(fmt.formatToParts(utc).map((x) => [x.type, x.value])) as Record<string, string>;
  const asUtc = Date.UTC(
    Number(p['year']),
    Number(p['month']) - 1,
    Number(p['day']),
    Number(p['hour']) === 24 ? 0 : Number(p['hour']),
    Number(p['minute']),
    Number(p['second']),
  );
  return utc.getTime() - asUtc;
}

/** The UTC instant of a given Eastern wall-clock midnight. */
function etMidnightUtc(year: number, month: number, day: number) {
  const guess = Date.UTC(year, month - 1, day, 5, 0, 0);
  const offset = etOffsetMs(new Date(guess));
  return new Date(Date.UTC(year, month - 1, day, 0, 0, 0) + offset);
}

/** Labor Day: the first Monday in September. */
function laborDay(season: number) {
  for (let day = 1; day <= 7; day += 1) {
    if (new Date(Date.UTC(season, 8, day)).getUTCDay() === 1) return day;
  }
  return 1;
}

/**
 * The moment Week 1 begins: Tuesday 12:00 AM ET of opening week.
 * Callers may pass an explicit league anchor date (YYYY-MM-DD, Eastern).
 */
export function seasonAnchor(season: number, explicit?: string | null) {
  if (explicit && /^\d{4}-\d{2}-\d{2}$/.test(explicit)) {
    const [y, m, d] = explicit.split("-").map(Number);
    return etMidnightUtc(y!, m!, d!);
  }
  return etMidnightUtc(season, 9, laborDay(season) + 1);
}

/** Which week the league is on at `now`, counting Tuesday-midnight-ET boundaries. */
/** Start of week `n` (1-based): Tuesday 12:00 AM Eastern, DST-correct. */
export function weekStart(season: number, n: number, explicitAnchor?: string | null) {
  const anchor = seasonAnchor(season, explicitAnchor);
  // Eastern calendar date of the anchor, then step whole days in the calendar.
  const p = new Intl.DateTimeFormat("en-CA", { timeZone: "America/New_York", year: "numeric", month: "2-digit", day: "2-digit" }).format(anchor).split("-").map(Number);
  const d = new Date(Date.UTC(p[0]!, p[1]! - 1, p[2]! + (n - 1) * 7));
  return etMidnightUtc(d.getUTCFullYear(), d.getUTCMonth() + 1, d.getUTCDate());
}

export function weekForDate(season: number, now: Date = new Date(), explicitAnchor?: string | null) {
  const anchor = seasonAnchor(season, explicitAnchor);
  if (now.getTime() < anchor.getTime()) return 1;
  let w = Math.min(MAX_WEEK, Math.floor((now.getTime() - anchor.getTime()) / WEEK_MS) + 1);
  // DST shifts boundaries by an hour; nudge to the true Eastern-midnight week.
  if (w < MAX_WEEK && now.getTime() >= weekStart(season, w + 1, explicitAnchor).getTime()) w += 1;
  if (w > 1 && now.getTime() < weekStart(season, w, explicitAnchor).getTime()) w -= 1;
  return w;
}

/** When the current week ends and the next one begins. */
export function nextRolloverAt(season: number, now: Date = new Date(), explicitAnchor?: string | null) {
  const week = weekForDate(season, now, explicitAnchor);
  return weekStart(season, week + 1, explicitAnchor);
}

/** Which season we are in — a new season only starts once its Week 1 does. */
export function seasonForDate(now: Date = new Date()) {
  const year = now.getUTCFullYear();
  return now.getTime() >= seasonAnchor(year).getTime() ? year : year - 1;
}

/**
 * The fantasy-football week: the Tuesday-midnight clock, held on the prior
 * week while any of its games is still unfinished (late MNF / overtime), and
 * never behind the outside feed.
 */
export function resolveFantasyWeek(input: { clockWeek: number; feedWeek?: number | null; priorWeekPending: boolean }) {
  const held = input.priorWeekPending && input.clockWeek > 1 ? input.clockWeek - 1 : input.clockWeek;
  return Math.min(MAX_WEEK, Math.max(1, held, input.feedWeek ?? 1));
}

/** A game still counts as unfinished if it isn't final and kicked off within the last 8 hours. */
export function gameStillPending(g: { status: string | null; kickoff: string | null }, now: Date = new Date()) {
  if (g.status === "post") return false;
  if (!g.kickoff) return false;
  const k = new Date(g.kickoff).getTime();
  return k <= now.getTime() && now.getTime() - k < 8 * 3600_000;
}
