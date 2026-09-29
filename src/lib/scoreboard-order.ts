import { useMemo } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";

import { scoreboardQuery } from "./sports-scores-queries";
import type { SportKey } from "./sports-config";

interface OrderableGame {
  externalId: string;
  status: string;
  startTime: string | null;
  statusDetail: string;
  period: number;
  periodLabel: string;
  clock: string;
  home: { code: string; score: number; logo?: string };
  away: { code: string; score: number; logo?: string };
}

/** Favorites first, then live games, then upcoming by start time, finals last. */
export function orderGames<T extends OrderableGame>(games: T[], favorites: string[]): T[] {
  const isFav = (g: T) => favorites.includes(g.home.code) || favorites.includes(g.away.code);
  const statusOrder = (s: string) => (s === "in" ? 0 : s === "pre" ? 1 : 2);
  return [...games].sort((a, b) => {
    const favoriteOrder = Number(isFav(b)) - Number(isFav(a));
    if (favoriteOrder !== 0) return favoriteOrder;
    const so = statusOrder(a.status) - statusOrder(b.status);
    if (so !== 0) return so;
    return (a.startTime ?? "").localeCompare(b.startTime ?? "");
  });
}

/**
 * The games either side of the one being viewed, in the same order the
 * scoreboard shows them. Everything is inert until the slate is loaded.
 */
export function useGameNeighbors(sport: SportKey, date: string | undefined, gameId: string, competition = "") {
  const queryClient = useQueryClient();
  const { data } = useQuery(scoreboardQuery(sport, date ?? "", competition));

  const prefs = queryClient.getQueryData<{ favorites?: Record<string, string[]> }>(["sport-prefs"]);
  const favorites = prefs?.favorites?.[sport] ?? [];

  return useMemo(() => {
    const ordered = orderGames(data?.games ?? [], favorites);
    const ids = ordered.map((g) => g.externalId);
    const index = ids.indexOf(gameId);
    return {
      games: ordered,
      ids,
      index,
      total: ids.length,
      prevId: index > 0 ? (ids[index - 1] as string) : null,
      nextId: index >= 0 && index < ids.length - 1 ? (ids[index + 1] as string) : null,
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [data, gameId, favorites.join(",")]);
}
