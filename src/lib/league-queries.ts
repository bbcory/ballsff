import { queryOptions } from "@tanstack/react-query";
import { getLeagueData, getPlayerRankings, listCheckIns } from "./league.functions";

export const leagueQuery = queryOptions({
  queryKey: ["league"],
  queryFn: () => getLeagueData(),
});

export const playerRankingsQuery = queryOptions({
  queryKey: ["player-rankings"],
  queryFn: () => getPlayerRankings(),
});

export const checkInsQuery = queryOptions({
  queryKey: ["check-ins"],
  queryFn: () => listCheckIns(),
});
