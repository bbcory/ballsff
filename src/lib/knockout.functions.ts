import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

async function memberRole(leagueId: string, userId: string) {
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

export const getKnockoutBoard = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { leagueId: string; week?: number | undefined }) => ({ leagueId: String(d.leagueId), week: d.week ? Math.max(1, Math.min(18, Math.floor(d.week))) : undefined }))
  .handler(async ({ data, context }) => {
    await memberRole(data.leagueId, context.userId);
    const { knockoutBoard } = await import("./knockout.server");
    return knockoutBoard(data.leagueId, context.userId, data.week);
  });

/** Commissioner: settle a finished week now instead of waiting for Tuesday. */
export const runKnockoutChopNow = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { leagueId: string; week: number }) => ({ leagueId: String(d.leagueId), week: Math.max(1, Math.min(18, Math.floor(Number(d.week) || 0))) }))
  .handler(async ({ data, context }) => {
    const role = await memberRole(data.leagueId, context.userId);
    if (role !== "commissioner" && role !== "co_commissioner") throw new Error("Commissioner only.");
    const { currentWeek } = await import("./lineup.server");
    const { week } = await currentWeek();
    if (data.week >= week) throw new Error("That week isn't finished yet.");
    const { runKnockoutChop } = await import("./knockout.server");
    return runKnockoutChop(data.leagueId, data.week, { byCommish: true });
  });
