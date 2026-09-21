import { queryOptions } from "@tanstack/react-query";
import { getDynastyOverview, getRookieBoard } from "./dynasty.functions";

export const dynastyOverviewQuery = (leagueId: string | null) =>
  queryOptions({
    queryKey: ["engine", "dynasty", leagueId],
    queryFn: () => getDynastyOverview({ data: { leagueId: leagueId! } }),
    enabled: Boolean(leagueId),
    staleTime: 60_000,
  });

export const rookieBoardQuery = (season: number) =>
  queryOptions({
    queryKey: ["engine", "rookie-class", season],
    queryFn: () => getRookieBoard({ data: { season } }),
    staleTime: 10 * 60_000,
  });
