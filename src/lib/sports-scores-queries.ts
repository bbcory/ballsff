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
  getGameScoreSeries,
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
/**
 * Keep the previous data on screen only while refreshing the SAME game (a new
 * status for the live panel is fine). Never show one game's data on another's page.
 */
function sameGame<T>(gameIndex: number) {
  return (prev: T | undefined, prevQuery?: { queryKey: readonly unknown[] }, current?: readonly unknown[]) =>
    prevQuery && current && prevQuery.queryKey[1] === current[1] && prevQuery.queryKey[2] === current[2] && prevQuery.queryKey[gameIndex] === current[gameIndex]
      ? prev
      : undefined;
}

export const scoreboardQuery = (sport: SportKey, date: string, competition = "") =>
  queryOptions({
    queryKey: ["scoreboard", sport, competition, date],
    queryFn: (ctx: QueryFunctionContext) => fetchScoreboard(ctx.client, ctx.queryKey, sport, date, competition),
    staleTime: 2_000,
    gcTime: 10 * 60_000,
    // Realtime pushes score changes into this cache; polling is the fallback and what nudges a fresh pull.
    refetchInterval: (query) => (query.state.data?.live ? 4_000 : 45_000),
    refetchIntervalInBackground: false,
    refetchOnWindowFocus: "always",
    refetchOnMount: "always",
    refetchOnReconnect: "always",
    // No placeholder: showing the last screen's games while another sport or date loads put
    // NFL games on the NBA screen. Each slate shows its own loading state instead. Set
    // explicitly so the app-wide default can never apply here.
    placeholderData: () => undefined,
  });

type Slate = Awaited<ReturnType<typeof getScoreboard>>;

/**
 * A live slate normally waits on ESPN before answering, which is what made
 * switching sports slow. The first time a slate opens, ask for the stored copy
 * (answers right away) alongside the fresh one, show the stored copy first,
 * and swap in the fresh one when it lands.
 */
async function fetchScoreboard(client: QueryClient, queryKey: readonly unknown[], sport: SportKey, date: string, competition: string): Promise<Slate> {
  const full = getScoreboard({ data: { sport, date, competition } });
  if (client.getQueryData(queryKey) === undefined) {
    let done = false;
    void full.then(() => { done = true; }, () => { done = true; });
    void getScoreboard({ data: { sport, date, competition, quick: true } })
      .then((stored) => {
        if (!done && stored.games.length > 0 && client.getQueryData(queryKey) === undefined) {
          client.setQueryData(queryKey, stored, { updatedAt: 0 });
        }
      })
      .catch(() => null);
  }
  return full;
}

/** Days with games in one month, for the calendar picker. */
export const gameDaysQuery = (sport: SportKey, month: string, competition = "") =>
  queryOptions({
    queryKey: ["game-days", sport, competition, month],
    queryFn: () => getGameDays({ data: { sport, month, competition } }),
    staleTime: 10 * 60_000,
    placeholderData: () => undefined,
  });

/** One league's standings, rebuilt nightly on the server. */
export const standingsQuery = (sport: SportKey, competition = "", season?: number) =>
  queryOptions({
    queryKey: ["standings", sport, competition, season ?? "current"],
    queryFn: () => getStandings({ data: { sport, competition, ...(season ? { season } : {}) } }),
    staleTime: 30 * 60_000,
    gcTime: 60 * 60_000,
    placeholderData: () => undefined,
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
export const scoreGameQuery = (sport: SportKey, gameId: string, competition = "") => {
  const key = ["score-game", sport, competition, gameId] as const;
  return queryOptions({
    queryKey: key,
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
    placeholderData: (prev: Awaited<ReturnType<typeof getScoreGame>> | undefined, prevQuery?: { queryKey: readonly unknown[] }) =>
      sameGame<Awaited<ReturnType<typeof getScoreGame>>>(3)(prev, prevQuery, key),
  });
};

/**
 * Opening a game from Scores used to wait on the full game read (plays, preview,
 * sometimes a fresh ESPN pull) before the screen could switch, so the old screen
 * sat frozen. The slate already holds this game's header (teams, score, clock),
 * so put that in place, marked stale, and let the full read fill in behind it.
 * Returns true when the game page has something to show right away.
 */
export function seedScoreGameFromSlate(client: QueryClient, sport: SportKey, gameId: string, competition = ""): boolean {
  const key = scoreGameQuery(sport, gameId, competition).queryKey;
  if (client.getQueryData(key)) return true;
  type Slate = Awaited<ReturnType<typeof getScoreboard>>;
  for (const [, slate] of client.getQueriesData<Slate>({ queryKey: ["scoreboard", sport, competition] })) {
    const game = slate?.games?.find((g) => g.externalId === gameId);
    if (!game) continue;
    const shell: ScoreGameData = { game, plays: [], preview: null, incremental: false };
    client.setQueryData(key, shell, { updatedAt: 0 });
    return true;
  }
  return false;
}

/** Live box score for one game. Refreshes quickly while the game is running. */
export const boxScoreQuery = (sport: SportKey, gameId: string, live: boolean, competition = "") => {
  const key = ["box-score", sport, competition, gameId] as const;
  return queryOptions({
    queryKey: key,
    queryFn: () => getGameBoxScore({ data: { sport, competition, gameId } }),
    staleTime: live ? 8_000 : 60_000,
    // The game page refreshes this the moment a new play lands; the timer is only a fallback.
    refetchInterval: live ? 30_000 : false,
    refetchIntervalInBackground: false,
    placeholderData: (prev: Awaited<ReturnType<typeof getGameBoxScore>> | undefined, prevQuery?: { queryKey: readonly unknown[] }) =>
      sameGame<Awaited<ReturnType<typeof getGameBoxScore>>>(3)(prev, prevQuery, key),
  });
};

/** The live situation panel for one game. Polls while the game is running. */
export const liveSituationQuery = (sport: SportKey, gameId: string, status: "pre" | "in" | "post", competition = "") => {
  const key = ["live-situation", sport, competition, gameId, status] as const;
  return queryOptions({
    queryKey: key,
    queryFn: () => getLiveSituation({ data: { sport, competition, gameId, status } }),
    enabled: status !== "pre" && gameId.length > 0,
    staleTime: status === "in" ? 2_000 : 5 * 60_000,
    // Refreshed by the game page when a new play lands; the timer is a fallback.
    refetchInterval: status === "in" ? 20_000 : false,
    refetchIntervalInBackground: false,
    placeholderData: (prev: Awaited<ReturnType<typeof getLiveSituation>> | undefined, prevQuery?: { queryKey: readonly unknown[] }) =>
      sameGame<Awaited<ReturnType<typeof getLiveSituation>>>(3)(prev, prevQuery, key),
  });
};

/** Every play's score for one game, for the Game tab's flow. Refreshed every 30 s while live. */
export const gameScoreSeriesQuery = (sport: SportKey, gameId: string, live: boolean, competition = "") =>
  queryOptions({
    queryKey: ["score-series", sport, competition, gameId],
    queryFn: () => getGameScoreSeries({ data: { sport, competition, gameId } }),
    staleTime: live ? 15_000 : 10 * 60_000,
    refetchInterval: live ? 30_000 : false,
    refetchIntervalInBackground: false,
  });

