import { queryOptions } from "@tanstack/react-query";
import { breakingNews, playerNewsFeed, scoresNews } from "./news.functions";
import type { SportKey } from "./sports-config";

export const scoresNewsQuery = (sport: SportKey, competition = "") =>
  queryOptions({
    queryKey: ["news", "scores", sport, competition],
    queryFn: () => scoresNews({ data: { sport, competition } }),
    placeholderData: () => undefined,
    staleTime: 60_000,
    refetchInterval: 60_000,
    refetchIntervalInBackground: false,
  });

export const breakingNewsQuery = (limit = 15, sport: "nfl" | "nba" | "nhl" | "mlb" | "ncaaf" = "nfl") =>
  queryOptions({
    queryKey: ["news", "breaking", sport, limit],
    queryFn: () => breakingNews({ data: { limit, sport } }),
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
