import { queryOptions } from "@tanstack/react-query";

import { getScoreboard, getScoreGame, getGameDays } from "./sports-scores.functions";
import type { SportKey } from "./sports-config";

/** One league's slate for one day. Empty date = let the server pick the best day. */
export const scoreboardQuery = (sport: SportKey, date: string) =>
  queryOptions({
    queryKey: ["scoreboard", sport, date],
    queryFn: () => getScoreboard({ data: { sport, date } }),
    staleTime: 6_000,
    refetchInterval: (query) => (query.state.data?.live ? 10_000 : 60_000),
    placeholderData: (prev: Awaited<ReturnType<typeof getScoreboard>> | undefined) => prev,
  });

/** Days with games in one month, for the calendar picker. */
export const gameDaysQuery = (sport: SportKey, month: string) =>
  queryOptions({
    queryKey: ["game-days", sport, month],
    queryFn: () => getGameDays({ data: { sport, month } }),
    staleTime: 10 * 60_000,
  });


/** One game plus its running play feed. */
export const scoreGameQuery = (sport: SportKey, gameId: string) =>
  queryOptions({
    queryKey: ["score-game", sport, gameId],
    queryFn: () => getScoreGame({ data: { sport, gameId } }),
    staleTime: 3_000,
    refetchInterval: (query) => (query.state.data?.game?.status === "in" ? 6_000 : 60_000),
    placeholderData: (prev: Awaited<ReturnType<typeof getScoreGame>> | undefined) => prev,
  });
