import { queryOptions } from "@tanstack/react-query";

import {
  getMyAccuracy,
  getMyPickHistory,
  getMyPicks,
  getPredictionLeaderboard,
  getPredictionMarkets,
} from "./predictions.functions";
import type { SportKey } from "./sports-config";

/** Markets offered on one game (public). */
export const predictionMarketsQuery = (sport: SportKey, gameId: string) =>
  queryOptions({
    queryKey: ["prediction-markets", sport, gameId],
    queryFn: () => getPredictionMarkets({ data: { sport, gameId } }),
    staleTime: 5 * 60_000,
  });

/** The signed-in user's picks on one game. */
export const myPicksQuery = (sport: SportKey, gameId: string, enabled: boolean) =>
  queryOptions({
    queryKey: ["my-picks", sport, gameId],
    queryFn: () => getMyPicks({ data: { sport, gameId } }),
    staleTime: 30_000,
    enabled,
  });

/** Per-sport and overall prediction accuracy. */
export const myAccuracyQuery = (enabled: boolean) =>
  queryOptions({
    queryKey: ["my-accuracy"],
    queryFn: () => getMyAccuracy(),
    staleTime: 60_000,
    enabled,
  });

/** The signed-in user's picks grouped under their games. */
export const myPickHistoryQuery = (sport: SportKey | null, enabled: boolean) =>
  queryOptions({
    queryKey: ["my-pick-history", sport ?? "all"],
    queryFn: () => getMyPickHistory({ data: { sport: sport ?? undefined } }),
    staleTime: 60_000,
    enabled,
  });

/** Public accuracy leaderboard. */
export const predictionLeaderboardQuery = (sport: SportKey | null) =>
  queryOptions({
    queryKey: ["prediction-leaderboard", sport ?? "all"],
    queryFn: () => getPredictionLeaderboard({ data: { sport: sport ?? undefined } }),
    staleTime: 60_000,
  });
