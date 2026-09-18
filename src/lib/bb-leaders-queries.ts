import { queryOptions } from "@tanstack/react-query";

import { getBBLeaders, getGradeBackfillStatus } from "./bb-leaders.functions";
import type { LeaderMode, LeaderRange } from "./bb-leaders";
import type { SportKey } from "./sports-config";

export const bbLeadersQuery = (
  sport: SportKey,
  range: LeaderRange,
  mode: LeaderMode,
  position: string,
  term: string,
  offset: number,
) =>
  queryOptions({
    queryKey: ["bb-leaders", sport, range, mode, position, term, offset],
    queryFn: () => getBBLeaders({ data: { sport, range, mode, position, term, offset } }),
    staleTime: 2 * 60_000,
  });

export const gradeBackfillQuery = (enabled: boolean) =>
  queryOptions({
    queryKey: ["grade-backfill"],
    queryFn: () => getGradeBackfillStatus(),
    enabled,
    refetchInterval: 15_000,
  });
