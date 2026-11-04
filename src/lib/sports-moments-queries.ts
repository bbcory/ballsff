import { queryOptions } from "@tanstack/react-query";
import type { SportKey } from "./sports-config";
import { getDayMoments, getGameMoments, getPlayerMoments } from "./sports-moments.functions";

export const gameMomentsQuery = (sport: SportKey, gameId: string, live: boolean, competition = "") => queryOptions({
  queryKey: ["sport-moments", "game", sport, competition, gameId], queryFn: () => getGameMoments({ data: { sport, competition, gameId } }),
  staleTime: live ? 8_000 : 60_000, refetchInterval: live ? 15_000 : false,
});
export const playerMomentsQuery = (sport: SportKey, athleteId: string) => queryOptions({
  queryKey: ["sport-moments", "player", sport, athleteId], queryFn: () => getPlayerMoments({ data: { sport, athleteId } }), staleTime: 60_000,
});
export const dayMomentsQuery = (sport: SportKey, date: string, live: boolean, competition = "") => queryOptions({
  queryKey: ["sport-moments", "day", sport, competition, date], queryFn: () => getDayMoments({ data: { sport, competition, date } }),
  enabled: Boolean(date), staleTime: live ? 4_000 : 60_000, refetchInterval: live ? 8_000 : false,
});