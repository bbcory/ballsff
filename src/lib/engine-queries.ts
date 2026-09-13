import { queryOptions } from "@tanstack/react-query";
import { draftState, leagueBundle, listMyLeagues, playerPool, teamRoster } from "./engine.functions";

export const myLeaguesQuery = queryOptions({
  queryKey: ["engine", "leagues"],
  queryFn: () => listMyLeagues(),
  staleTime: 60_000,
});

export const leagueBundleQuery = (leagueId: string | null) =>
  queryOptions({
    queryKey: ["engine", "league", leagueId],
    queryFn: () => leagueBundle({ data: { leagueId: leagueId! } }),
    enabled: Boolean(leagueId),
    staleTime: 30_000,
  });

export const playerPoolQuery = (leagueId: string | null, position: string, search: string) =>
  queryOptions({
    queryKey: ["engine", "pool", leagueId, position, search],
    queryFn: () => playerPool({ data: { leagueId: leagueId!, position, search, limit: 300 } }),
    enabled: Boolean(leagueId),
    staleTime: 60_000,
  });

export const draftStateQuery = (leagueId: string | null) =>
  queryOptions({
    queryKey: ["engine", "draft", leagueId],
    queryFn: () => draftState({ data: { leagueId: leagueId! } }),
    enabled: Boolean(leagueId),
    refetchInterval: 3000,
    staleTime: 0,
  });

export const leagueRostersQuery = (leagueId: string | null) =>
  queryOptions({
    queryKey: ["engine", "rosters", leagueId],
    queryFn: () => teamRoster({ data: { leagueId: leagueId! } }),
    enabled: Boolean(leagueId),
    staleTime: 30_000,
  });
