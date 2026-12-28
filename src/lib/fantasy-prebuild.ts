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


/**
 * A new week has no copies (Dec 28, 2026). Copies are kept per week, so on Tuesday every screen of the new week had none,
 * and the first person to open each one waited for it to be made: 16 to 20 seconds, 27 times in the week measured.
 * Now a job makes them ahead: for every league somebody opened in the last week, the board, each team's home matchup
 * and each team's week, for the week in progress. This says which are still missing, most recently used league first,
 * and inside a league what the first screens need first.
 */
export type Wanted = { league_id: string; kind: "board" | "matchup" | "teamweek"; team_id: string | null; week: number | null };
export function missingCopies(
  rows: { league_id: string; kind: string; team_id: string | null; week: number | null }[],
  opts: { sportOf: (leagueId: string) => string | undefined; currentWeekOf: (leagueId: string) => number | undefined; teamsOf: (leagueId: string) => string[] },
): Wanted[] {
  const have = new Set(rows.map((r) => `${r.league_id}|${r.kind}|${r.team_id ?? "-"}|${r.week ?? "now"}`));
  const out: Wanted[] = [];
  // (Rows come most recently opened first: the leagues keep that order.)
  for (const league of [...new Set(rows.map((r) => r.league_id))]) {
    const sport = opts.sportOf(league), week = opts.currentWeekOf(league);
    if (!sport || week === undefined) continue;
    const teams = opts.teamsOf(league);
    // Football keys a home matchup by the week's number; the daily sports keep one "this week" copy, which carries over.
    const want: Wanted[] = [
      { league_id: league, kind: "board", team_id: null, week },
      ...(isDailySport(sport) ? [] : teams.map((t): Wanted => ({ league_id: league, kind: "matchup", team_id: t, week }))),
      ...teams.map((t): Wanted => ({ league_id: league, kind: "teamweek", team_id: t, week })),
    ];
    for (const w of want) if (!have.has(`${w.league_id}|${w.kind}|${w.team_id ?? "-"}|${w.week ?? "now"}`)) out.push(w);
  }
  return out;
}
