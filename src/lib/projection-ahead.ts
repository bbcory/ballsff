/**
 * BB projections for the weeks after next (Nov 29, 2026, Cory: "make our source project
 * that far ahead… update at midnight… take context, target share, volume, not just he had
 * 40 so his projection goes up"). The model itself (projection.server rebuildCore) does the
 * work: the same usage, target share, role, opponent-by-style and team-context layers as
 * next week, only against that week's opponent and with today's data. This file holds the
 * small rules around it. Pure, tested in tests/projection-ahead.test.ts.
 */

/** How many weeks after next are projected (the rest of the regular season, capped). */
export const AHEAD_SPAN = 6;
export const LAST_REGULAR_WEEK = 18;

/** The weeks after `next` to project: next+1 … next+AHEAD_SPAN, never past Week 18. */
export function aheadWeeks(next: number, span = AHEAD_SPAN, last = LAST_REGULAR_WEEK): number[] {
  const out: number[] = [];
  for (let w = next + 1; w <= Math.min(last, next + span); w++) out.push(w);
  return out;
}

/**
 * Injury status to use for a week further out. Today's tag is about the next game, so it
 * fades with distance instead of zeroing a player for the rest of the season:
 * - questionable / doubtful: healthy;
 * - out: questionable the week after, healthy after that;
 * - injured reserve (and PUP / NFI): out until he has missed four games (the NFL minimum),
 *   counted from when he went on the report (`servedNow` weeks ago, unknown = 1), then
 *   questionable for his first week back, then healthy;
 * - suspended: out for the next game only (length unknown).
 * `weeksAhead` = target week − next week (1 = the week after next).
 */
export function futureStatus(status: string, weeksAhead: number, servedNow: number | null): string {
  const s = (status ?? "").toUpperCase().trim();
  if (!s || weeksAhead < 1) return status;
  if (["Q", "QUESTIONABLE", "D", "DOUBTFUL", "P", "PROBABLE", "COV", "DNR"].includes(s)) return "";
  if (["O", "OUT", "INACTIVE"].includes(s)) return weeksAhead === 1 ? "QUESTIONABLE" : "";
  if (["IR", "PUP", "NFI", "NA"].includes(s)) {
    // Games missed by the target week: those already missed + next week + the weeks after it.
    const missed = Math.max(0, servedNow ?? 1) + weeksAhead;
    if (missed < 4) return "IR";
    if (missed === 4) return "QUESTIONABLE";
    return "";
  }
  if (["SUS", "SUSP", "SUSPENDED"].includes(s)) return "";
  return status;
}

/** What a look-ahead week stores per player (league scoring is applied when it is read). */
export interface AheadRow { p: string; o: string; s: Record<string, number> }

/** Stored key for a player: prefixed so a numeric id is never read as an array index. */
export const aheadKey = (playerId: string) => `p${playerId}`;

/** Keep the stored copy small: round stats, drop zeros, skip players projected for nothing. */
export function packAhead(rows: Array<{ playerId: string; position: string; opponent: string; stats: Record<string, unknown> }>): Record<string, AheadRow> {
  const out: Record<string, AheadRow> = {};
  for (const r of rows) {
    const s: Record<string, number> = {};
    let any = false;
    for (const [k, v] of Object.entries(r.stats ?? {})) {
      const n = Number(v);
      if (!Number.isFinite(n) || Math.abs(n) < 0.005) continue;
      s[k] = Math.round(n * 100) / 100;
      any = true;
    }
    if (any) out[aheadKey(r.playerId)] = { p: r.position, o: r.opponent, s };
  }
  return out;
}

/** The next look-ahead week still to build for today's run (one a run), or null when done. */
export function nextAheadWeek(state: { day: string; next: number; built: number[] } | null, today: string, next: number): number | null {
  const want = aheadWeeks(next);
  if (!want.length) return null;
  const fresh = state && state.day === today && state.next === next ? state.built : [];
  return want.find((w) => !fresh.includes(w)) ?? null;
}
