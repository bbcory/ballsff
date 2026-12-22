/** Prints src/lib/gameday/power.ts from the league files the games are played with. Run after a league data refresh: bun scripts/gameday/power.ts > src/lib/gameday/power.ts */
import { nbaPowers, nflPowers } from "./powers";
console.log(`/**
 * How strong each team is in Gameday (overall, by its place in the league file). The server reads
 * this to weigh ranked results, so a phone can't say its own team is worse than it is.
 * Made by scripts/gameday/power.ts from the league files; power.test.ts fails if they drift apart.
 */
import type { RankedSport } from "./ranked";

export const TEAM_POWER: Record<RankedSport, readonly number[]> = {
  nfl: [${nflPowers().join(", ")}],
  nba: [${nbaPowers().join(", ")}],
};
export const powerOf = (sport: RankedSport, team: number) => TEAM_POWER[sport][team] ?? 80;`);
