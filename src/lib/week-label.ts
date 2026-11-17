/**
 * Week names and ranges for week pickers. Regular leagues: "Week 7", weeks 1…N.
 * Playoff Leagues (playoff-league.ts) send `first: 19` and round names in
 * leagueWeekInfo, so their pickers show Wild Card … Super Bowl.
 */
import { PLAYOFF_WEEK_NAME, isPlayoffWeek } from "./playoff-league";

export interface WeekInfoLike { weeks?: number; first?: number | undefined; labels?: Record<number, string> | undefined }

export function weekName(week: number | null | undefined, info?: WeekInfoLike | null): string {
  if (week == null) return "Week";
  // Weeks 19–22 only exist in Playoff Leagues (regular seasons end by Week 18).
  return info?.labels?.[week] ?? (isPlayoffWeek(week) ? PLAYOFF_WEEK_NAME[week] : `Week ${week}`);
}

/** Every week a league plays, in order. */
export function weekList(info: WeekInfoLike | null | undefined, fallbackLast = 14): number[] {
  const first = info?.first ?? 1;
  const last = info?.weeks ?? fallbackLast;
  return Array.from({ length: Math.max(0, last - first + 1) }, (_, i) => first + i);
}
