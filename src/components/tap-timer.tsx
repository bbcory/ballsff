import { useQuery, type UseQueryOptions } from "@tanstack/react-query";

import { useTapTiming } from "@/lib/perf-client";

/**
 * Phone stopwatch for a screen whose main query is observed without re-renders
 * (perf-client.ts). Shares the screen's query; never fetches on its own.
 */
export function TapTimer({ screen, options, leagueId }: { screen: string; options: UseQueryOptions<any, any, any, any>; leagueId: string | null | undefined }) {
  const q = useQuery({ ...options, notifyOnChangeProps: ["dataUpdatedAt", "isPlaceholderData"] });
  useTapTiming(screen, q.isPlaceholderData ? undefined : q.dataUpdatedAt, leagueId);
  return null;
}
