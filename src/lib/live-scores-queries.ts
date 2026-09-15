import { queryOptions } from "@tanstack/react-query";

import {
  getLiveGame,
  getLiveGames,
  getMyFollows,
  getMyPlayersInGame,
} from "./live-scores.functions";

/** The week's scoreboard. Refreshes quickly while games are being played. */
export const liveGamesQuery = (week?: number) =>
  queryOptions({
    queryKey: ["live-games", week ?? "current"],
    queryFn: () => getLiveGames({ data: week ? { week } : {} }),
    staleTime: 8_000,
    refetchInterval: (query) => (query.state.data?.live ? 12_000 : 90_000),
    placeholderData: (prev: Awaited<ReturnType<typeof getLiveGames>> | undefined) => prev,
  });

/** One game plus its play-by-play. */
export const liveGameQuery = (gameId: string) =>
  queryOptions({
    queryKey: ["live-game", gameId],
    queryFn: () => getLiveGame({ data: { gameId } }),
    staleTime: 5_000,
    refetchInterval: (query) => (query.state.data?.game?.status === "in" ? 10_000 : 60_000),
    placeholderData: (prev: Awaited<ReturnType<typeof getLiveGame>> | undefined) => prev,
  });

export const myFollowsQuery = queryOptions({
  queryKey: ["live-follows"],
  queryFn: () => getMyFollows(),
  staleTime: 60_000,
});

export const myPlayersInGameQuery = (gameId: string) =>
  queryOptions({
    queryKey: ["live-my-players", gameId],
    queryFn: () => getMyPlayersInGame({ data: { gameId } }),
    staleTime: 5 * 60_000,
  });
