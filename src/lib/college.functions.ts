import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

export const collegePlayerPool = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data) => z.object({ leagueId: z.string().uuid(), conference: z.string().max(60).optional(), schoolId: z.string().max(20).optional(), position: z.enum(["ALL", "QB", "RB", "WR", "TE", "TEAM_OFFENSE"]).optional(), search: z.string().max(80).optional(), limit: z.number().int().min(1).max(500).optional() }).parse(data))
  .handler(async ({ data, context }) => {
    const { data: member } = await context.supabase.from("league_members").select("role").eq("league_id", data.leagueId).eq("user_id", context.userId).eq("status", "active").maybeSingle();
    if (!member) throw new Error("League membership required.");
    const { loadCollegePool } = await import("./college-pool.server");
    return loadCollegePool(context.supabase, data.leagueId, data);
  });

export const correctCollegePlayer = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data) => z.object({ leagueId: z.string().uuid(), assetId: z.string().uuid(), schoolId: z.string().max(20).nullable(), position: z.enum(["QB", "RB", "WR", "TE"]).nullable() }).parse(data))
  .handler(async ({ data, context }) => {
    const [{ data: member }, { data: league }, { data: asset }] = await Promise.all([
      context.supabase.from("league_members").select("role").eq("league_id", data.leagueId).eq("user_id", context.userId).eq("status", "active").maybeSingle(),
      context.supabase.from("leagues").select("sport").eq("id", data.leagueId).single(),
      context.supabase.from("weekly_fantasy_assets").select("sport,kind").eq("id", data.assetId).single(),
    ]);
    if (member?.role !== "commissioner" || league?.sport !== "ncaaf" || asset?.sport !== "ncaaf" || asset.kind !== "player") throw new Error("College commissioner access required.");
    const { error } = await context.supabase.from("weekly_asset_overrides").upsert({ league_id: data.leagueId, asset_id: data.assetId, school_id: data.schoolId, position: data.position, updated_by: context.userId, updated_at: new Date().toISOString() });
    if (error) throw error;
    return { ok: true };
  });

/** Explicit admin-only bounded imports; no public page-load seeding. */
export const refreshCollegeData = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data) => z.object({ offset: z.number().int().min(0).max(2000).default(0), schoolId: z.string().regex(/^\d+$/).optional(), gameId: z.string().regex(/^\d+$/).optional(), season: z.number().int().min(2018).max(2100).optional() }).parse(data))
  .handler(async ({ data, context }) => {
    const { data: allowed } = await context.supabase.rpc("has_role", { _user_id: context.userId, _role: "admin" });
    if (!allowed) throw new Error("Site admin access required.");
    const [{ supabaseAdmin }, feed] = await Promise.all([
      import("@/integrations/supabase/client.server"), import("./college-feeds.server"),
    ]);
    if (data.gameId) {
      const { refreshCollegeGameStats } = await import("./college-stats.server");
      return refreshCollegeGameStats(supabaseAdmin, data.gameId);
    }
    if (data.schoolId && data.season) return feed.refreshCollegeSchoolCalendar(supabaseAdmin, data.schoolId, data.season);
    return data.schoolId ? feed.refreshCollegeRoster(supabaseAdmin, data.schoolId) : feed.refreshCollegeSchoolBatch(supabaseAdmin, data.offset);
  });