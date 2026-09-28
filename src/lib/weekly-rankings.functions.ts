import { createServerFn } from "@tanstack/react-start";
import { queryOptions } from "@tanstack/react-query";

export const getWeeklyRankings = createServerFn({ method: "GET" }).handler(async () => {
  const { readWeeklyRankings } = await import("./weekly-rankings.server");
  return readWeeklyRankings();
});

export const weeklyRankingsQuery = queryOptions({
  queryKey: ["weekly-player-rankings"],
  queryFn: () => getWeeklyRankings(),
  staleTime: 1000 * 60 * 30,
});
