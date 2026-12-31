// New Year (Dec 31, 2026): nothing changes at midnight that isn't the sport's own season change.
// Dates are read on Eastern time; the server's clock is UTC, five hours ahead of it in winter.
import type { SportKey } from "./sports-config";
import type { FantasySport } from "./fantasy-sports";

function eastern(now: Date): { year: number; month: number } {
  const parts = new Intl.DateTimeFormat("en-US", { timeZone: "America/New_York", year: "numeric", month: "numeric" }).formatToParts(now);
  const read = (type: string) => Number(parts.find((p) => p.type === type)?.value);
  return { year: read("year"), month: read("month") };
}

/** The year a new fantasy league is for: football turns on March 1, basketball and hockey on July 1, baseball with the calendar. */
export function newLeagueYear(sport: FantasySport, now = new Date()): number {
  const { year, month } = eastern(now);
  const first = sport === "nfl" || sport === "ncaaf" ? 3 : sport === "nba" || sport === "nhl" ? 7 : 1;
  return month < first ? year - 1 : year;
}

/** The newest year an honor can be from: football's awards are named for the season, so January and February still belong to last year. */
export function honorYear(sport: SportKey, now = new Date()): number {
  const { year, month } = eastern(now);
  return (sport === "nfl" || sport === "ncaaf") && month < 3 ? year - 1 : year;
}

/** The calendar year on Eastern time: the year whose racing schedule is the newest one. */
export const easternYear = (now = new Date()): number => eastern(now).year;

/** January to March on Eastern time: the only months a finished racing season is shown again. Later, an empty answer from a source is just that. */
export const offSeason = (now = new Date()): boolean => eastern(now).month <= 3;

/** Should the finished season stay on show? Only in the off season, and only until one of the new starts has passed. */
export function keepFinished(starts: Array<string | undefined>, now = Date.now()): boolean {
  return offSeason(new Date(now)) && !starts.some((s) => !!s && Date.parse(s) <= now);
}
