import { createServerFn } from "@tanstack/react-start";
import { queryOptions } from "@tanstack/react-query";

import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

/** War Room card: league-wide record chases plus the ones involving the caller's team. */
export const getRecordWatch = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { leagueId: string }) => ({ leagueId: String(d.leagueId).slice(0, 40) }))
  .handler(async ({ data, context }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: member } = await supabaseAdmin.from("league_members").select("role").eq("league_id", data.leagueId).eq("user_id", context.userId).eq("status", "active").maybeSingle();
    if (!member) throw new Error("You are not in this league.");
    const { data: mine } = await supabaseAdmin.from("teams_v2").select("id").eq("league_id", data.leagueId).eq("owner_user_id", context.userId);
    const myTeams = new Set((mine ?? []).map((t) => t.id));
    const { liveRecordWatch } = await import("./record-watch.server");
    const res = await liveRecordWatch(data.leagueId);
    return res.items
      .filter((i) => i.notify.length === 0 || i.notify.some((t) => myTeams.has(t)))
      .map((i) => ({ key: i.key, kind: i.kind, title: i.title, body: i.body }));
  });

export const recordWatchQuery = (leagueId: string | null, live: boolean) =>
  queryOptions({
    queryKey: ["record-watch", leagueId],
    queryFn: () => getRecordWatch({ data: { leagueId: leagueId! } }),
    enabled: Boolean(leagueId) && live,
    staleTime: 2 * 60_000,
    refetchInterval: live ? 3 * 60_000 : false,
  });
