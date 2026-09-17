import { queryOptions } from "@tanstack/react-query";
import { breakingNews, playerNewsFeed } from "./news.functions";

export const breakingNewsQuery = (limit = 15) =>
  queryOptions({
    queryKey: ["news", "breaking", limit],
    queryFn: () => breakingNews({ data: { limit } }),
    staleTime: 10_000,
    refetchInterval: 30_000,
    refetchIntervalInBackground: false,
    refetchOnWindowFocus: true,
  });

export const playerNewsQuery = (playerId: string | null) =>
  queryOptions({
    queryKey: ["news", "player", playerId],
    queryFn: () => playerNewsFeed({ data: { playerId: playerId! } }),
    enabled: Boolean(playerId),
    staleTime: 15_000,
    refetchInterval: 45_000,
  });
