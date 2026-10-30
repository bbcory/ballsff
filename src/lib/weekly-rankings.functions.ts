import { createServerFn } from "@tanstack/react-start";
import { queryOptions } from "@tanstack/react-query";
import { z } from "zod";

export const getWeeklyRankings = createServerFn({ method: "GET" })
  .inputValidator((d) => z.object({ sport: z.enum(["nfl", "nba", "nhl", "mlb", "ncaaf"]).default("nfl"), leagueId: z.string().uuid().nullish() }).parse(d ?? {}))
  .handler(async ({ data }) => {
    const m = await import("./weekly-rankings.server");
    if (data.sport === "nba") return m.readNbaWeeklyRankings();
    if (data.sport === "nhl" || data.sport === "mlb" || data.sport === "ncaaf") return (await import("./hoops.server")).readDailyWeeklyRankings(data.sport);
    const r = await m.readWeeklyRankings(data.leagueId ?? null);
    return { ...r, startDay: null as string | null, endDay: null as string | null };
  });

export const weeklyRankingsFor = (sport: "nfl" | "nba" | "nhl" | "mlb" | "ncaaf", leagueId?: string | null) =>
  queryOptions({
    queryKey: ["weekly-player-rankings", sport, leagueId ?? null],
    queryFn: () => getWeeklyRankings({ data: { sport, leagueId: leagueId ?? null } }),
    staleTime: 1000 * 60 * 30,
  });

export const weeklyRankingsQuery = weeklyRankingsFor("nfl");

