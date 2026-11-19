import { queryOptions } from "@tanstack/react-query";
import { getDailyDynastyOverview, getDailyRookieBoard, getDynastyOverview, getDynastyRankings, getDynastyReport, getRookieBoard, getRookieScouting } from "./dynasty.functions";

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

export const rookieScoutingQuery = (leagueId: string | null, season: number) =>
  queryOptions({
    queryKey: ["engine", "rookie-scouting", leagueId, season],
    queryFn: () => getRookieScouting({ data: { leagueId: leagueId!, season } }),
    enabled: Boolean(leagueId),
    staleTime: 5 * 60_000,
  });

export const dynastyRankingsQuery = (leagueId: string | null) =>
  queryOptions({
    queryKey: ["engine", "dynasty-rankings", leagueId],
    queryFn: () => getDynastyRankings({ data: { leagueId: leagueId! } }),
    enabled: Boolean(leagueId),
    staleTime: 5 * 60_000,
  });

export const dynastyReportQuery = (leagueId: string | null) =>
  queryOptions({
    queryKey: ["engine", "dynasty-report", leagueId],
    queryFn: () => getDynastyReport({ data: { leagueId: leagueId! } }),
    enabled: Boolean(leagueId),
    staleTime: 10 * 60_000,
  });

export const dailyDynastyOverviewQuery = (leagueId: string | null) =>
  queryOptions({
    queryKey: ["engine", "dynasty-daily", leagueId],
    queryFn: () => getDailyDynastyOverview({ data: { leagueId: leagueId! } }),
    enabled: Boolean(leagueId),
    staleTime: 60_000,
  });

export const dailyRookieBoardQuery = (leagueId: string | null) =>
  queryOptions({
    queryKey: ["engine", "dynasty-daily-rookies", leagueId],
    queryFn: () => getDailyRookieBoard({ data: { leagueId: leagueId! } }),
    enabled: Boolean(leagueId),
    staleTime: 5 * 60_000,
  });
