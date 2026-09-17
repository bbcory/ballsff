import { queryOptions } from "@tanstack/react-query";

import { getAthleteGrades, getDailyGrades, getGameGrades, getTopGrades } from "./bb-score.functions";
import type { SportKey } from "./sports-config";

/** BB Scores for one game. Refreshes while the game is live. */
export const gameGradesQuery = (sport: SportKey, gameId: string, live: boolean) =>
  queryOptions({
    queryKey: ["game-grades", sport, gameId],
    queryFn: () => getGameGrades({ data: { sport, gameId } }),
    staleTime: live ? 15_000 : 5 * 60_000,
    refetchInterval: live ? 30_000 : false,
  });

/** Top graded performances on a slate. */
export const topGradesQuery = (sport: SportKey, date: string) =>
  queryOptions({
    queryKey: ["top-grades", sport, date],
    queryFn: () => getTopGrades({ data: { sport, date } }),
    staleTime: 60_000,
  });

/** Every graded performance on a slate. */
export const dailyGradesQuery = (sport: SportKey, date: string) =>
  queryOptions({
    queryKey: ["daily-grades", sport, date],
    queryFn: () => getDailyGrades({ data: { sport, date } }),
    staleTime: 30_000,
    refetchInterval: 60_000,
  });

/** A player's recent grades. */
export const athleteGradesQuery = (athleteId: string, enabled = true) =>
  queryOptions({
    queryKey: ["athlete-grades", athleteId],
    queryFn: () => getAthleteGrades({ data: { athleteId } }),
    staleTime: 5 * 60_000,
    enabled,
  });
