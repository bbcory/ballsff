/**
 * Which shared fantasy copies a background prebuild run rebuilds
 * (fantasy-prebuild.server.ts). Pure, so it's tested on its own.
 */
import { isDailySport } from "./fantasy-sports";

/** "Opened within the day": copies not read for this long are left alone. */
export const OPENED_WITHIN_MS = 24 * 60 * 60_000;

/** A sweep leaves a copy alone if it was built this recently (unless it was built during games). */
const SWEEP_MIN_AGE_MS = 60_000;

export type Row = { key: string; league_id: string; kind: string; team_id: string | null; week: number | null; built_at: string; live: boolean };

/**
 * Which of the opened copies a run should rebuild. Pure (tested): `sports` and
 * `currentWeek` are the league's sport and week in progress, looked up by the caller.
 */
export function pickCopies(
  rows: Row[],
  opts: { group: "nfl" | "daily"; targeted: boolean; now: number; sportOf: (leagueId: string) => string | undefined; currentWeekOf: (leagueId: string) => number | undefined },
): Row[] {
  return rows.filter((r) => {
    const sport = opts.sportOf(r.league_id);
    if (!sport) return false;
    if (opts.group === "nfl" ? sport !== "nfl" : !isDailySport(sport)) return false;
    // Only the week in progress (or "this week" matchups); past weeks don't change during games.
    const current = opts.currentWeekOf(r.league_id);
    if (r.week !== null && current !== undefined && r.week < current) return false;
    if (opts.targeted) return true;
    return r.live || opts.now - Date.parse(r.built_at) > SWEEP_MIN_AGE_MS;
  });
}

