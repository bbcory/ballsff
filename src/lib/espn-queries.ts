import { queryOptions } from "@tanstack/react-query";
import { getEspnBoxscore, getEspnLeague } from "./espn.functions";

export const espnLeagueQuery = queryOptions({
  queryKey: ["espn-league"],
  queryFn: () => getEspnLeague(),
  staleTime: 1000 * 60 * 5,
});

export const espnBoxscoreQuery = (week: number, homeTeamId: number) =>
  queryOptions({
    queryKey: ["espn-boxscore", week, homeTeamId],
    queryFn: () => getEspnBoxscore({ data: { week, homeTeamId } }),
    staleTime: 1000 * 60,
  });
