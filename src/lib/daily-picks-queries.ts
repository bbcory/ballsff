import { queryOptions } from "@tanstack/react-query";

import { getMyPickEntry, getPickBoard, getPickCandidates } from "./daily-picks.functions";
import type { SportKey } from "./sports-config";

/** Players available to pick on a slate (public). */
export const pickCandidatesQuery = (sport: SportKey, date: string) =>
  queryOptions({
    queryKey: ["pick-candidates", sport, date],
    queryFn: () => getPickCandidates({ data: { sport, date } }),
    staleTime: 5 * 60_000,
  });

/** The signed-in user's entry for a sport and day. */
export const myPickEntryQuery = (sport: SportKey, date: string, enabled: boolean) =>
  queryOptions({
    queryKey: ["my-pick-entry", sport, date],
    queryFn: () => getMyPickEntry({ data: { sport, date } }),
    staleTime: 30_000,
    enabled,
  });

/** Public Pick 5 leaderboard. */
export const pickBoardQuery = (
  sport: SportKey | null,
  range: "day" | "week" | "season",
  date: string,
) =>
  queryOptions({
    queryKey: ["pick-board", sport ?? "all", range, date],
    queryFn: () => getPickBoard({ data: { sport: sport ?? undefined, range, date } }),
    staleTime: 60_000,
  });
