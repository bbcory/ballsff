import { queryOptions } from "@tanstack/react-query";
import {
  getLeagueData,
  getPlayerRankings,
  listCheckIns,
  listRankingSnapshots,
} from "./league.functions";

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

export const rankingSnapshotsQuery = queryOptions({
  queryKey: ["ranking-snapshots"],
  queryFn: () => listRankingSnapshots(),
});
