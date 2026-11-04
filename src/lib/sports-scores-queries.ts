import { queryOptions, type QueryClient, type QueryFunctionContext } from "@tanstack/react-query";

import {
  getScoreboard,
  getScoreGame,
  getGameDays,
  getStandings,
  getSportPrefs,
  getGameBoxScore,
  getLiveSituation,
  getLiveCounts,
} from "./sports-scores.functions";
import type { SportKey } from "./sports-config";

/** Live game count per sport for the sport picker. Cheap; refreshed once a minute. */
export const liveCountsQuery = queryOptions({
  queryKey: ["live-counts"],
  queryFn: () => getLiveCounts(),
  staleTime: 30_000,
  refetchInterval: 60_000,
  refetchIntervalInBackground: false,
});

/** One league's slate for one day. Empty date = let the server pick the best day. */
export const scoreboardQuery = (sport: SportKey, date: string, competition = "") =>
  queryOptions({
    queryKey: ["scoreboard", sport, competition, date],
    queryFn: () => getScoreboard({ data: { sport, date, competition } }),
    staleTime: 2_000,
    gcTime: 10 * 60_000,
    // Realtime pushes score changes into this cache; polling is the fallback and what nudges a fresh pull.
    refetchInterval: (query) => (query.state.data?.live ? 8_000 : 45_000),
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

type ScoreGameData = Awaited<ReturnType<typeof getScoreGame>>;

/** Live refreshes ask only for plays newer than the newest one on screen, then merge. */
async function fetchScoreGame(client: QueryClient, queryKey: readonly unknown[], sport: SportKey, gameId: string, competition: string): Promise<ScoreGameData> {
  const prev = client.getQueryData<ScoreGameData>(queryKey);
  const afterSequence =
    prev?.game?.status === "in" && prev.plays.length ? Math.max(...prev.plays.map((p) => p.sequence)) : undefined;
  const res = await getScoreGame({ data: { sport, gameId, competition, ...(afterSequence !== undefined ? { afterSequence } : {}) } });
  if (!res.incremental || !prev) return res;
  const bySeq = new Map(prev.plays.map((p) => [p.sequence, p]));
  for (const p of res.plays) bySeq.set(p.sequence, p);
  const plays = [...bySeq.values()].sort((a, b) => b.sequence - a.sequence).slice(0, 100);
  return { ...res, plays };
}

/** One game plus its running play feed. */
export const scoreGameQuery = (sport: SportKey, gameId: string, competition = "") =>
  queryOptions({
    queryKey: ["score-game", sport, competition, gameId],
    queryFn: (ctx: QueryFunctionContext) => fetchScoreGame(ctx.client, ctx.queryKey, sport, gameId, competition),
    staleTime: 1_000,
    refetchInterval: (query) => {
      const g = query.state.data?.game;
      // Live: a 1 s heartbeat drives the server pull and realtime pushes changes; this is the fallback.
      if (g?.status === "in") return 15_000;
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
    staleTime: live ? 8_000 : 60_000,
    refetchInterval: live ? 15_000 : false,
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
    refetchInterval: status === "in" ? 10_000 : false,
    refetchIntervalInBackground: false,
    placeholderData: (prev: Awaited<ReturnType<typeof getLiveSituation>> | undefined) => prev,
  });
