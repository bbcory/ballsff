import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

async function assertMember(leagueId: string, userId: string) {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data } = await supabaseAdmin
    .from("league_members")
    .select("role")
    .eq("league_id", leagueId)
    .eq("user_id", userId)
    .eq("status", "active")
    .maybeSingle();
  if (!data) throw new Error("You are not in this league.");
  return data.role;
}

export const leagueRecap = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { leagueId: string; season?: number | undefined; week?: number | undefined }) => d)
  .handler(async ({ data, context }) => {
    await assertMember(data.leagueId, context.userId);
    const r = await import("./recap.server");
    return r.getRecap(data.leagueId, { season: data.season, week: data.week });
  });

export const leagueRecapList = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { leagueId: string }) => d)
  .handler(async ({ data, context }) => {
    await assertMember(data.leagueId, context.userId);
    const r = await import("./recap.server");
    return r.listRecaps(data.leagueId);
  });
