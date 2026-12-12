import { createServerFn } from "@tanstack/react-start";
import { queryOptions } from "@tanstack/react-query";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

/** A league's Fantasy Stats. Members only. */
export const getLeagueFantasyStats = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ leagueId: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: member } = await supabaseAdmin.from("league_members").select("role").eq("league_id", data.leagueId).eq("user_id", context.userId).eq("status", "active").maybeSingle();
    if (!member) throw new Error("You are not in this league.");
    const { leagueFantasyStats } = await import("./fantasy-stats.server");
    return leagueFantasyStats(data.leagueId);
  });

/** Your own numbers across your football leagues this season. Only ever your own. */
export const getMyFantasyStats = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { careerFantasyStats } = await import("./fantasy-stats.server");
    return careerFantasyStats(context.userId);
  });

export const leagueFantasyStatsQuery = (leagueId: string | null) =>
  queryOptions({
    queryKey: ["engine", "fantasy-stats", leagueId],
    queryFn: () => getLeagueFantasyStats({ data: { leagueId: leagueId! } }),
    enabled: !!leagueId,
    staleTime: 10 * 60_000,
  });

export const myFantasyStatsQuery = () =>
  queryOptions({
    queryKey: ["fantasy-stats", "me"],
    queryFn: () => getMyFantasyStats(),
    staleTime: 10 * 60_000,
  });
