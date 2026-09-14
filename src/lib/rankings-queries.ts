import { queryOptions } from "@tanstack/react-query";

import { autoTeamPositionRanks, getProjectionBoard, getRankingBoard } from "./rankings.functions";

export const rankingBoardQuery = queryOptions({
  queryKey: ["ranking-board"],
  queryFn: () => getRankingBoard(),
  staleTime: 60_000,
});

export const projectionBoardQuery = queryOptions({
  queryKey: ["ranking-board", "projections"],
  queryFn: () => getProjectionBoard(),
  staleTime: 5 * 60_000,
});

export const autoTeamRanksQuery = (leagueId: string | null) =>
  queryOptions({
    queryKey: ["auto-team-ranks", leagueId],
    queryFn: () => autoTeamPositionRanks({ data: { leagueId: leagueId! } }),
    enabled: Boolean(leagueId),
    staleTime: 60_000,
  });
