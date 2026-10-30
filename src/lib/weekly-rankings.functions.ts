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


/** MLB closers from ESPN team depth charts (matched by athlete ID). Cached 6 h. */
export const getMlbClosers = createServerFn({ method: "GET" }).handler(async () => {
  const { durableLab } = await import("./lab-cache.server");
  return durableLab("mlb-closers:v1", 6 * 3600_000, 24 * 3600_000, async () => {
    const base = "https://site.api.espn.com/apis/site/v2/sports/baseball/mlb";
    const out: { id: string; name: string; role: "closer" | "next" }[] = [];
    try {
      const t = await fetch(`${base}/teams`).then((r) => r.json());
      const teams: string[] = (t?.sports?.[0]?.leagues?.[0]?.teams ?? []).map((x: any) => String(x.team?.id)).filter(Boolean);
      await Promise.all(teams.map(async (id) => {
        const d = await fetch(`${base}/teams/${id}/depthcharts`).then((r) => (r.ok ? r.json() : null)).catch(() => null);
        for (const dc of d?.depthchart ?? []) {
          const cl = dc?.positions?.cl?.athletes ?? [];
          cl.slice(0, 2).forEach((a: any, i: number) => a?.id && out.push({ id: String(a.id), name: a.displayName ?? "", role: i === 0 ? "closer" : "next" }));
        }
      }));
    } catch (e) { console.error("mlb closers", e); }
    return { closers: out };
  });
});

export const mlbClosersQuery = () => queryOptions({ queryKey: ["mlb-closers"], queryFn: () => getMlbClosers(), staleTime: 1000 * 60 * 60 });
