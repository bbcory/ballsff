import { queryOptions } from "@tanstack/react-query";
import {
  getLeagueData,
  getPlayerRankings,
  listCheckIns,
  listRankingSnapshots,
} from "./league.functions";

/** League data is cached per league so switching never shows another league's info. */
export const leagueDataQuery = (leagueId: string | null) =>
  queryOptions({
    queryKey: ["league", leagueId],
    queryFn: () => getLeagueData(),
  });

export const leagueQuery = leagueDataQuery(null);

export const playerRankingsQuery = queryOptions({
  queryKey: ["player-rankings"],
  queryFn: () => getPlayerRankings(),
});

export const checkInsQuery = queryOptions({
  queryKey: ["check-ins"],
  queryFn: () => listCheckIns(),
});

export const rankingSnapshotsQuery = queryOptions({
  queryKey: ["ranking-snapshots"],
  queryFn: () => listRankingSnapshots(),
});
