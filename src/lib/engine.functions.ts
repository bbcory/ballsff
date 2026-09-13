import { createServerFn } from "@tanstack/react-start";
import type { SupabaseClient } from "@supabase/supabase-js";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import type { Database } from "@/integrations/supabase/types";

async function engine() {
  return await import("./engine.server");
}

/** True only when the caller holds the site-admin role. */
async function assertSiteAdmin(supabase: SupabaseClient<Database>, userId: string) {
  const { data: isAdmin } = await supabase.rpc("has_role", { _user_id: userId, _role: "admin" });
  if (!isAdmin) throw new Error("Site admin access required.");
}

export const listMyLeagues = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const e = await engine();
    return { leagues: await e.listUserLeagues(context.userId) };
  });

export const createLeague = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { name: string; teamCount: number }) => d)
  .handler(async ({ data, context }) => {
    const e = await engine();
    return e.createLeague(context.userId, data.name, data.teamCount);
  });

export const joinLeague = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { inviteCode: string }) => d)
  .handler(async ({ data, context }) => {
    const e = await engine();
    return e.joinLeagueByCode(context.userId, data.inviteCode);
  });

export const adminLeagues = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await assertSiteAdmin(context.supabase, context.userId);
    const e = await engine();
    return { leagues: await e.listAllLeaguesAdmin() };
  });

export const adminLeagueDetail = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { leagueId: string }) => d)
  .handler(async ({ data, context }) => {
    await assertSiteAdmin(context.supabase, context.userId);
    const e = await engine();
    return e.getAdminLeagueDetail(data.leagueId);
  });

export const adminUpdateLeague = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { leagueId: string; name?: string; status?: string; isTest?: boolean }) => d)
  .handler(async ({ data, context }) => {
    await assertSiteAdmin(context.supabase, context.userId);
    const e = await engine();
    return e.adminUpdateLeague(data.leagueId, {
      ...(data.name !== undefined ? { name: data.name } : {}),
      ...(data.status !== undefined ? { status: data.status } : {}),
      ...(data.isTest !== undefined ? { is_test_league: data.isTest } : {}),
    });
  });

export const leagueBundle = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { leagueId: string }) => d)
  .handler(async ({ data, context }) => {
    const e = await engine();
    return e.getLeagueBundle(data.leagueId, context.userId);
  });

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

export const playerPool = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { leagueId: string; position?: string; search?: string; limit?: number }) => d)
  .handler(async ({ data, context }) => {
    await assertMember(data.leagueId, context.userId);
    const e = await engine();
    return e.getPlayerPool(data.leagueId, {
      ...(data.position !== undefined ? { position: data.position } : {}),
      ...(data.search !== undefined ? { search: data.search } : {}),
      ...(data.limit !== undefined ? { limit: data.limit } : {}),
    });
  });

export const refreshPlayerFeed = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { leagueId: string }) => d)
  .handler(async ({ data, context }) => {
    const role = await assertMember(data.leagueId, context.userId);
    if (role !== "commissioner" && role !== "co_commissioner") throw new Error("Commissioner only.");
    const { syncNflPlayers, syncNflState } = await import("./sleeper.server");
    await syncNflState(0);
    return syncNflPlayers(true);
  });

export const draftState = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { leagueId: string }) => d)
  .handler(async ({ data, context }) => {
    await assertMember(data.leagueId, context.userId);
    const e = await engine();
    const [state, board] = await Promise.all([e.getDraftState(data.leagueId), e.getAvailableBoard(data.leagueId, 300)]);
    return { ...state, board, now: new Date().toISOString() };
  });

export const startLeagueDraft = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { leagueId: string; rounds: number; secondsPerPick: number }) => d)
  .handler(async ({ data, context }) => {
    const role = await assertMember(data.leagueId, context.userId);
    if (role !== "commissioner" && role !== "co_commissioner") throw new Error("Commissioner only.");
    const e = await engine();
    await e.startDraft(data.leagueId, data.rounds, data.secondsPerPick);
    return { ok: true };
  });

export const setDraftStatus = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { leagueId: string; status: "live" | "paused" }) => d)
  .handler(async ({ data, context }) => {
    const role = await assertMember(data.leagueId, context.userId);
    if (role !== "commissioner" && role !== "co_commissioner") throw new Error("Commissioner only.");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: draft } = await supabaseAdmin.from("drafts").select("seconds_per_pick").eq("league_id", data.leagueId).maybeSingle();
    await supabaseAdmin
      .from("drafts")
      .update({
        status: data.status,
        pick_expires_at:
          data.status === "live" ? new Date(Date.now() + (draft?.seconds_per_pick ?? 90) * 1000).toISOString() : null,
      })
      .eq("league_id", data.leagueId);
    return { ok: true };
  });

export const makeDraftPick = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { leagueId: string; teamId: string; playerId: string }) => d)
  .handler(async ({ data, context }) => {
    const role = await assertMember(data.leagueId, context.userId);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: team } = await supabaseAdmin.from("teams_v2").select("owner_user_id").eq("id", data.teamId).maybeSingle();
    const isCommish = role === "commissioner" || role === "co_commissioner";
    if (team?.owner_user_id !== context.userId && !isCommish) throw new Error("That is not your team.");
    const e = await engine();
    await e.makePick({ leagueId: data.leagueId, teamId: data.teamId, playerId: data.playerId, byCommissioner: team?.owner_user_id !== context.userId });
    return { ok: true };
  });

export const autopickNow = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { leagueId: string; teamId: string }) => d)
  .handler(async ({ data, context }) => {
    await assertMember(data.leagueId, context.userId);
    const e = await engine();
    await e.autopickFor(data.leagueId, data.teamId);
    return { ok: true };
  });

export const tickDraftClock = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { leagueId: string }) => d)
  .handler(async ({ data, context }) => {
    await assertMember(data.leagueId, context.userId);
    const e = await engine();
    return e.sweepExpiredPick(data.leagueId);
  });

export const claimTeam = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { leagueId: string; teamId: string }) => d)
  .handler(async ({ data, context }) => {
    await assertMember(data.leagueId, context.userId);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: team } = await supabaseAdmin.from("teams_v2").select("owner_user_id").eq("id", data.teamId).maybeSingle();
    if (team?.owner_user_id && team.owner_user_id !== context.userId) throw new Error("That team is already claimed.");
    await supabaseAdmin.from("teams_v2").update({ owner_user_id: context.userId }).eq("id", data.teamId);
    return { ok: true };
  });

export const setActiveLeague = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { leagueId: string }) => d)
  .handler(async ({ data, context }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    await supabaseAdmin
      .from("user_preferences")
      .upsert({ user_id: context.userId, last_active_league_id: data.leagueId, updated_at: new Date().toISOString() }, { onConflict: "user_id" });
    return { ok: true };
  });

export const teamRoster = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { leagueId: string }) => d)
  .handler(async ({ data, context }) => {
    await assertMember(data.leagueId, context.userId);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: rows } = await supabaseAdmin
      .from("roster_spots")
      .select("team_id, acquisition, nfl_players(id, full_name, position, nfl_team, injury_status, headshot_url, search_rank)")
      .eq("league_id", data.leagueId);
    return {
      rows: (rows ?? []).map((r) => ({
        teamId: r.team_id,
        playerId: r.nfl_players?.id ?? "",
        name: r.nfl_players?.full_name ?? "",
        position: r.nfl_players?.position ?? "",
        nflTeam: r.nfl_players?.nfl_team ?? "",
        injury: r.nfl_players?.injury_status ?? "",
        headshot: r.nfl_players?.headshot_url ?? null,
        rank: r.nfl_players?.search_rank ?? 9999,
      })),
    };
  });
