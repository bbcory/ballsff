/**
 * How strong each team is in Gameday (overall, by its place in the league file). The server reads
 * this to weigh ranked results, so a phone can't say its own team is worse than it is.
 * Made by scripts/gameday/power.ts from the league files; power.test.ts fails if they drift apart.
 */
import type { RankedSport } from "./ranked";

export const TEAM_POWER: Record<RankedSport, readonly number[]> = {
  nfl: [71, 79, 81, 86, 79, 85, 85, 83, 82, 84, 84, 83, 84, 76, 86, 86, 83, 78, 77, 73, 83, 82, 78, 80, 80, 78, 82, 83, 87, 81, 74, 82],
  nba: [82, 76, 76, 82, 77, 81, 83, 79, 83, 81, 81, 79, 80, 77, 80, 82, 76, 76, 81, 81, 80, 79, 77, 81, 78, 82, 79, 81, 77, 77],
};
export const powerOf = (sport: RankedSport, team: number) => TEAM_POWER[sport][team] ?? 80;
