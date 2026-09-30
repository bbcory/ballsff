import { createServerFn } from "@tanstack/react-start";
import { queryOptions } from "@tanstack/react-query";
import { z } from "zod";

export const getWeeklyRankings = createServerFn({ method: "GET" })
  .inputValidator((d) => z.object({ sport: z.enum(["nfl", "nba"]).default("nfl") }).parse(d ?? {}))
  .handler(async ({ data }) => {
    const m = await import("./weekly-rankings.server");
    if (data.sport === "nba") return m.readNbaWeeklyRankings();
    const r = await m.readWeeklyRankings();
    return { ...r, startDay: null as string | null, endDay: null as string | null };
  });

export const weeklyRankingsFor = (sport: "nfl" | "nba") =>
  queryOptions({
    queryKey: ["weekly-player-rankings", sport],
    queryFn: () => getWeeklyRankings({ data: { sport } }),
    staleTime: 1000 * 60 * 30,
  });

export const weeklyRankingsQuery = weeklyRankingsFor("nfl");
