import { queryOptions } from "@tanstack/react-query";

import { getPlayerPageData } from "./sports-players.functions";
import { listSportsFollows } from "./sports-follows.functions";
import type { SportKey } from "./sports-config";

/** One player's profile, season line, game log and stories. */
export const playerPageQuery = (sport: SportKey, playerId: string) =>
  queryOptions({
    queryKey: ["player-page", sport, playerId],
    queryFn: () => getPlayerPageData({ data: { sport, playerId } }),
    staleTime: 5 * 60_000,
    gcTime: 30 * 60_000,
  });

/** Players and teams this user follows in Scores. */
export const sportsFollowsQuery = (enabled: boolean) =>
  queryOptions({
    queryKey: ["sports-follows"],
    queryFn: () => listSportsFollows(),
    enabled,
    staleTime: 60_000,
  });
