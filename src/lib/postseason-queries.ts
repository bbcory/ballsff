import { queryOptions } from "@tanstack/react-query";

import { getPostseasonBracket } from "./postseason.functions";
import type { SportKey } from "./sports-config";

/** One league's playoff bracket, cached server-side and refreshed while live. */
export const postseasonQuery = (sport: SportKey, season?: number) =>
  queryOptions({
    queryKey: ["postseason", sport, season ?? 0],
    queryFn: () => getPostseasonBracket({ data: season == null ? { sport } : { sport, season } }),
    staleTime: 60_000,
    gcTime: 30 * 60_000,
    refetchInterval: 90_000,
  });
