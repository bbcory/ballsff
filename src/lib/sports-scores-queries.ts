import { queryOptions } from "@tanstack/react-query";

import {
  getScoreboard,
  getScoreGame,
  getGameDays,
  getStandings,
  getSportPrefs,
  getGameBoxScore,
  getLiveSituation,
} from "./sports-scores.functions";
import type { SportKey } from "./sports-config";

/** One league's slate for one day. Empty date = let the server pick the best day. */
export const scoreboardQuery = (sport: SportKey, date: string, competition = "") =>
  queryOptions({
    queryKey: ["scoreboard", sport, competition, date],
    queryFn: () => getScoreboard({ data: { sport, date, competition } }),
    staleTime: 2_000,
    gcTime: 10 * 60_000,
    refetchInterval: (query) => (query.state.data?.live ? 4_000 : 45_000),
    refetchIntervalInBackground: false,
    refetchOnWindowFocus: "always",
    refetchOnMount: "always",
    refetchOnReconnect: "always",
    placeholderData: (prev: Awaited<ReturnType<typeof getScoreboard>> | undefined) => prev,
  });

/** Days with games in one month, for the calendar picker. */
export const gameDaysQuery = (sport: SportKey, month: string, competition = "") =>
  queryOptions({
    queryKey: ["game-days", sport, competition, month],
    queryFn: () => getGameDays({ data: { sport, month, competition } }),
    staleTime: 10 * 60_000,
  });

/** One league's standings, rebuilt nightly on the server. */
export const standingsQuery = (sport: SportKey, competition = "") =>
  queryOptions({
    queryKey: ["standings", sport, competition],
    queryFn: () => getStandings({ data: { sport, competition } }),
    staleTime: 30 * 60_000,
    gcTime: 60 * 60_000,
  });

/** Favourite teams and league order for the signed-in user. */
export const sportPrefsQuery = queryOptions({
  queryKey: ["sport-prefs"],
  queryFn: () => getSportPrefs(),
  staleTime: 5 * 60_000,
});

/** One game plus its running play feed. */
export const scoreGameQuery = (sport: SportKey, gameId: string, competition = "") =>
  queryOptions({
    queryKey: ["score-game", sport, competition, gameId],
    queryFn: () => getScoreGame({ data: { sport, gameId, competition } }),
    staleTime: 1_000,
    refetchInterval: (query) => {
      const g = query.state.data?.game;
      // Live: a 1 s heartbeat drives the server pull and realtime pushes changes; this is the fallback.
      if (g?.status === "in") return 5_000;
      // Near the scheduled start, check often so the screen flips to live right away.
      if (g?.status === "pre" && g.startTime && new Date(g.startTime).getTime() - Date.now() < 20 * 60_000) return 8_000;
      return 45_000;
    },
    refetchIntervalInBackground: false,
    refetchOnWindowFocus: "always",
    refetchOnMount: "always",
    refetchOnReconnect: "always",
    placeholderData: (prev: Awaited<ReturnType<typeof getScoreGame>> | undefined) => prev,
  });

/** Live box score for one game. Refreshes quickly while the game is running. */
export const boxScoreQuery = (sport: SportKey, gameId: string, live: boolean, competition = "") =>
  queryOptions({
    queryKey: ["box-score", sport, competition, gameId],
    queryFn: () => getGameBoxScore({ data: { sport, competition, gameId } }),
    staleTime: live ? 4_000 : 60_000,
    refetchInterval: live ? 8_000 : false,
    refetchIntervalInBackground: false,
    placeholderData: (prev: Awaited<ReturnType<typeof getGameBoxScore>> | undefined) => prev,
  });

/** The live situation panel for one game. Polls while the game is running. */
export const liveSituationQuery = (sport: SportKey, gameId: string, status: "pre" | "in" | "post", competition = "") =>
  queryOptions({
    queryKey: ["live-situation", sport, competition, gameId, status],
    queryFn: () => getLiveSituation({ data: { sport, competition, gameId, status } }),
    enabled: status !== "pre" && gameId.length > 0,
    staleTime: status === "in" ? 2_000 : 5 * 60_000,
    refetchInterval: status === "in" ? 5_000 : false,
    refetchIntervalInBackground: false,
    placeholderData: (prev: Awaited<ReturnType<typeof getLiveSituation>> | undefined) => prev,
  });
