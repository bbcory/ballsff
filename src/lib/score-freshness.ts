/**
 * How fresh stored scores must be before a screen waits on the upstream feed.
 * Pure so it can be tested. Waiting on the feed is the slowest part of opening
 * Scores, so it only happens when the stored copy could actually be out of date.
 */
export interface SlateGame { status: string; startTime: string | null }

/**
 * Dec 21, 2026: was 5 s with the board asking every 8 s, so a watched slate pulled the feed about every 8 s
 * (Monday night: scores trailed ESPN's own feed by 5 s on average, up to 16 s). With the board asking every 4 s
 * (sports-scores-queries.ts) and this at 3 s, every ask pulls once a live slate is 3 s old: about every 4 s, shared
 * by every viewer (refresh-gate) and pushed to all of them by realtime.
 */
export const LIVE_MS = 3_000;
const MIXED_MS = 120_000;
const QUIET_MS = 10 * 60_000;
const PAST_FINAL_MS = 6 * 60 * 60_000;

/** Max age (ms) of a stored slate before a board read refreshes it first. 0 = always refresh. */
export function slateRefreshMs(games: SlateGame[], date: string, today: string, now = Date.now()): number {
  if (!games.length) return 0;
  const soon = (g: SlateGame) => g.status === "pre" && g.startTime !== null && Date.parse(g.startTime) - now < 20 * 60_000;
  if (games.some((g) => g.status === "in" || soon(g))) return LIVE_MS;
  const allFinal = games.every((g) => g.status === "post");
  // Finished days don't change; a stat correction can wait a few hours.
  if (allFinal && date < today) return PAST_FINAL_MS;
  // Today's finished slate, or games still hours away.
  if (allFinal || games.every((g) => g.status === "pre")) return QUIET_MS;
  return MIXED_MS;
}

/**
 * Whether opening a game page should wait on the upstream feed before answering.
 * A live game that was refreshed seconds ago (someone is watching — their
 * heartbeat keeps it current) and a game that ended long ago can be served
 * straight from storage; the page's heartbeat and realtime cover the rest.
 */
export function gameNeedsPull(game: { status: string; updatedAt: string }, hasPlays: boolean, now = Date.now()): boolean {
  const age = now - Date.parse(game.updatedAt);
  if (!Number.isFinite(age)) return true;
  // Live with plays stored: answer from storage right away. The open page's 1 s
  // heartbeat pulls the feed and realtime pushes what's new, so the first
  // viewer no longer waits on an upstream round trip to see the feed.
  if (game.status === "in") return !hasPlays && age > 6_000;
  if (game.status === "post") return !hasPlays || age < 30 * 60_000;
  return true;
}
