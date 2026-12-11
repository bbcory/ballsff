import { createServerFn } from "@tanstack/react-start";
import { queryOptions } from "@tanstack/react-query";

import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

async function ownTeam(leagueId: string, teamId: string, userId: string) {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data: team } = await supabaseAdmin.from("teams_v2").select("owner_user_id").eq("id", teamId).eq("league_id", leagueId).maybeSingle();
  if (!team || !(await (await import("./team-access.server")).managesTeam(teamId, userId, team.owner_user_id))) throw new Error("You can only change this for your own team.");
}

/** Whether the league allows auto-sub and whether your team has it on (auto-sub.server). */
export const getAutoSub = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { leagueId: string; teamId: string }) => ({ leagueId: String(d.leagueId), teamId: String(d.teamId) }))
  .handler(async ({ data, context }) => {
    await ownTeam(data.leagueId, data.teamId, context.userId);
    return (await import("./auto-sub.server")).autoSubState(data.leagueId, data.teamId);
  });

export const saveAutoSub = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { leagueId: string; teamId: string; on: boolean }) => ({ leagueId: String(d.leagueId), teamId: String(d.teamId), on: Boolean(d.on) }))
  .handler(async ({ data, context }) => {
    await ownTeam(data.leagueId, data.teamId, context.userId);
    return (await import("./auto-sub.server")).setAutoSub(data.leagueId, data.teamId, data.on);
  });

export const autoSubQuery = (leagueId: string | null, teamId: string | null, enabled: boolean) =>
  queryOptions({
    queryKey: ["engine", "auto-sub", leagueId, teamId],
    queryFn: () => getAutoSub({ data: { leagueId: leagueId!, teamId: teamId! } }),
    enabled: Boolean(leagueId && teamId) && enabled,
    staleTime: 5 * 60_000,
  });
