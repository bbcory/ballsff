import { queryOptions } from "@tanstack/react-query";
import { getEspnBoxscore, getEspnLeague } from "./espn.functions";
import { getEspnPlayerCatalog, getEspnPlayerDetail, getPlayerRankMovement, getWeekMatchupGrades } from "./espn-players.functions";

export const espnWeekGradesQuery = (week: number) =>
  queryOptions({
    queryKey: ["espn-week-grades", week],
    queryFn: () => getWeekMatchupGrades({ data: { week } }),
    staleTime: 1000 * 60 * 60,
  });

export const espnPlayerCatalogQuery = (week: number) =>
  queryOptions({
    queryKey: ["espn-player-catalog", week],
    queryFn: () => getEspnPlayerCatalog({ data: { week } }),
    staleTime: 1000 * 60 * 15,
  });

export const espnRankMovementQuery = (week: number) =>
  queryOptions({
    queryKey: ["espn-rank-movement", week],
    queryFn: () => getPlayerRankMovement({ data: { week } }),
    staleTime: 1000 * 60 * 60,
  });

export const espnPlayerDetailQuery = (playerId: number, week: number) =>
  queryOptions({
    queryKey: ["espn-player-detail", playerId, week],
    queryFn: () => getEspnPlayerDetail({ data: { playerId, week } }),
    staleTime: 1000 * 60 * 15,
  });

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
