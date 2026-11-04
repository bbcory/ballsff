/**
 * Off-season engagement (pure): when football is dark, point people to the
 * sports that are on and the off-season work that matters.
 */

export type OtherSport = "nba" | "nhl" | "mlb";

/** Football's quiet stretch: after the Super Bowl through the end of August (or a finished league). */
export function isFootballOffseason(now: Date, leagueStatus?: string | null): boolean {
  if (leagueStatus === "complete") return true;
  const m = now.getUTCMonth() + 1;
  const d = now.getUTCDate();
  return (m === 2 && d >= 15) || (m >= 3 && m <= 8);
}

/** Regular season and playoffs, roughly by month. */
const SEASON_MONTHS: Record<OtherSport, number[]> = {
  nba: [10, 11, 12, 1, 2, 3, 4, 5, 6],
  nhl: [10, 11, 12, 1, 2, 3, 4, 5, 6],
  mlb: [3, 4, 5, 6, 7, 8, 9, 10],
};

export const SPORT_NAME: Record<OtherSport, string> = { nba: "basketball", nhl: "hockey", mlb: "baseball" };

export function sportsInSeason(now: Date): OtherSport[] {
  const m = now.getUTCMonth() + 1;
  return (Object.keys(SEASON_MONTHS) as OtherSport[]).filter((s) => SEASON_MONTHS[s].includes(m));
}

/** Mock drafts are worth pushing from June, when rankings settle. */
export const isMockSeason = (now: Date) => now.getUTCMonth() + 1 >= 6 && now.getUTCMonth() + 1 <= 8;
