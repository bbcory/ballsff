import { createServerFn } from "@tanstack/react-start";
import { queryOptions } from "@tanstack/react-query";

import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

/** A player's value week by week this season: redraft and dynasty lines on the 1-99 scale. */
export const getValueTimeline = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { playerId: string; leagueId?: string | null; position?: string }) => ({ playerId: String(d?.playerId ?? "").slice(0, 64), leagueId: d?.leagueId ? String(d.leagueId).slice(0, 40) : null, position: String(d?.position ?? "").split("/")[0]!.toUpperCase().slice(0, 3) }))
  .handler(async ({ data }) => (await import("./value-timeline.server")).valueTimeline(data.playerId, data.leagueId, data.position));

export const valueTimelineQuery = (playerId: string | null, leagueId: string | null, position: string) =>
  queryOptions({
    queryKey: ["engine", "value-timeline", playerId, leagueId],
    queryFn: () => getValueTimeline({ data: { playerId: playerId!, leagueId, position } }),
    enabled: Boolean(playerId),
    staleTime: 30 * 60_000,
  });

/** Every team's roster value by week, for the Dynasty > Teams chart. Members only. */
export const getTeamValues = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { leagueId: string }) => ({ leagueId: String(d?.leagueId ?? "").slice(0, 40) }))
  .handler(async ({ data, context }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: m } = await supabaseAdmin.from("league_members").select("status").eq("league_id", data.leagueId).eq("user_id", context.userId).maybeSingle();
    if (!m || m.status !== "active") throw new Error("You're not in this league.");
    return (await import("./value-timeline.server")).teamValueTimeline(data.leagueId);
  });

export const teamValuesQuery = (leagueId: string | null) =>
  queryOptions({ queryKey: ["engine", "team-values", leagueId], queryFn: () => getTeamValues({ data: { leagueId: leagueId! } }), enabled: Boolean(leagueId), staleTime: 30 * 60_000 });
