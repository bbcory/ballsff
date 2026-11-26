import { queryOptions } from "@tanstack/react-query";

import {
  getTeamPage,
  getTeamRosterList,
  getPlayerStatTable,
  getTeamStatTable,
} from "./sports-teams.functions";
import type { SportKey } from "./sports-config";

/** Team profile: record, schedule, injuries and news. */
export const teamPageQuery = (sport: SportKey, teamId: string, competition = "", season?: number) =>
  queryOptions({
    queryKey: ["team-page", sport, competition, teamId, season ?? "current"],
    queryFn: async () => {
      const res = await getTeamPage({ data: { sport, teamId, competition, ...(season ? { season } : {}) } });
      // A missing profile is usually a brief feed hiccup — throw so it retries.
      if (!res.profile && sport !== "ufc") throw new Error("Team profile unavailable");
      return res;
    },
    retry: 3,
    retryDelay: (n) => Math.min(1000 * 2 ** n, 6000),
    staleTime: 5 * 60_000,
    gcTime: 30 * 60_000,
  });

/** The team's current roster. */
export const teamRosterQuery = (sport: SportKey, teamId: string, enabled: boolean) =>
  queryOptions({
    queryKey: ["team-roster", sport, teamId],
    queryFn: () => getTeamRosterList({ data: { sport, teamId } }),
    staleTime: 60 * 60_000,
    gcTime: 2 * 60 * 60_000,
    enabled,
  });

/** Player statistics, league-wide or for one team. */
export const playerStatsQuery = (
  sport: SportKey,
  opts: { teamId?: string; season?: number; page?: number; enabled?: boolean; playerId?: string } = {},
) =>
  queryOptions({
    queryKey: ["player-stats", sport, opts.teamId ?? "league", opts.season ?? 0, opts.page ?? 1, opts.playerId ?? ""],
    queryFn: () =>
      getPlayerStatTable({
        data: {
          sport,
          ...(opts.teamId ? { teamId: opts.teamId } : {}),
          ...(opts.season ? { season: opts.season } : {}),
          page: opts.page ?? 1,
          limit: opts.teamId ? 100 : 50,
          ...(opts.playerId ? { playerId: opts.playerId } : {}),
        },
      }),
    staleTime: 5 * 60_000,
    gcTime: 30 * 60_000,
    enabled: opts.enabled ?? true,
    placeholderData: (prev: Awaited<ReturnType<typeof getPlayerStatTable>> | undefined) => prev,
  });

/** League-wide team statistics. */
export const teamStatsQuery = (sport: SportKey, season?: number, enabled = true) =>
  queryOptions({
    queryKey: ["team-stats", sport, season ?? 0],
    queryFn: () => getTeamStatTable({ data: { sport, ...(season ? { season } : {}) } }),
    staleTime: 10 * 60_000,
    gcTime: 60 * 60_000,
    enabled,
    placeholderData: (prev: Awaited<ReturnType<typeof getTeamStatTable>> | undefined) => prev,
  });
