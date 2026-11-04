import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import type { OffseasonStage } from "./dynasty";

async function requireMember(leagueId: string, userId: string) {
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

async function requireCommish(leagueId: string, userId: string) {
  const role = await requireMember(leagueId, userId);
  if (role !== "commissioner" && role !== "co_commissioner") throw new Error("Commissioner only.");
}

export const getDynastyOverview = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { leagueId: string }) => d)
  .handler(async ({ data, context }) => {
    await requireMember(data.leagueId, context.userId);
    const { dynastyOverview } = await import("./dynasty.server");
    return dynastyOverview(data.leagueId, context.userId);
  });

export const getRookieBoard = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { season: number }) => d)
  .handler(async ({ data }) => {
    const { getRookieClass } = await import("./dynasty.server");
    return getRookieClass(data.season);
  });

export const syncRookieClass = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { leagueId: string; season?: number }) => d)
  .handler(async ({ data, context }) => {
    await requireCommish(data.leagueId, context.userId);
    const { refreshRookieClass } = await import("./dynasty.server");
    return refreshRookieClass(data.season);
  });

export const syncDynastyValues = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { leagueId: string }) => d)
  .handler(async ({ data, context }) => {
    await requireCommish(data.leagueId, context.userId);
    const { refreshDynastyValues } = await import("./dynasty.server");
    return refreshDynastyValues();
  });

export const buildPickAssets = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { leagueId: string }) => d)
  .handler(async ({ data, context }) => {
    await requireCommish(data.leagueId, context.userId);
    const { ensurePickAssets } = await import("./dynasty.server");
    return ensurePickAssets(data.leagueId);
  });

export const runRookieOrder = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { leagueId: string; manualOrder?: string[] }) => d)
  .handler(async ({ data, context }) => {
    await requireCommish(data.leagueId, context.userId);
    const { setRookieOrder } = await import("./dynasty.server");
    const result = await setRookieOrder(data.leagueId, data.manualOrder ? { manualOrder: data.manualOrder } : undefined);
    try {
      const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
      const { topOdds } = await import("./draft-reveal");
      const { saveReveal } = await import("./draft-reveal.functions");
      const { data: teams } = await supabaseAdmin.from("teams_v2").select("id, name, logo_url").eq("league_id", data.leagueId);
      const byId = new Map((teams ?? []).map((t) => [t.id, t]));
      const lot = result.lottery as { entered: { teamId: string; weight: number }[] } | null;
      const entered = lot?.entered ?? [];
      const odds = topOdds(entered.map((e) => e.weight));
      const oddsBy = new Map(entered.map((e, i) => [e.teamId, odds[i] ?? 0]));
      const projBy = new Map(entered.map((e, i) => [e.teamId, i + 1]));
      const entries = result.order.map((id: string, i: number) => ({
        pick: i + 1,
        teamId: id,
        teamName: byId.get(id)?.name ?? "Team",
        logoUrl: byId.get(id)?.logo_url ?? null,
        oddsTop: oddsBy.get(id) ?? 0,
        projected: lot ? (projBy.get(id) ?? i + 1) : null,
      }));
      await saveReveal(data.leagueId, context.userId, "rookie", lot ? "weighted" : data.manualOrder ? "manual" : "reverse", entries);
    } catch {
      /* reveal is best-effort */
    }
    return { order: result.order, lotteryRan: Boolean(result.lottery) };
  });

export const advanceDynastyStage = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { leagueId: string; direction?: "next" | "back"; stage?: OffseasonStage }) => d)
  .handler(async ({ data, context }) => {
    await requireCommish(data.leagueId, context.userId);
    const { advanceOffseason, rewindOffseason, setSeasonStage } = await import("./dynasty.server");
    if (data.stage) return setSeasonStage(data.leagueId, data.stage);
    if (data.direction === "back") return rewindOffseason(data.leagueId);
    return advanceOffseason(data.leagueId);
  });

export const movePickAsset = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { leagueId: string; pickId: string; toTeamId: string }) => d)
  .handler(async ({ data, context }) => {
    await requireCommish(data.leagueId, context.userId);
    const { assignPick } = await import("./dynasty.server");
    return assignPick(data.leagueId, data.pickId, data.toTeamId);
  });

export const toggleTaxiSpot = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { leagueId: string; teamId: string; playerId: string; on: boolean }) => d)
  .handler(async ({ data, context }) => {
    await requireMember(data.leagueId, context.userId);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: team } = await supabaseAdmin.from("teams_v2").select("owner_user_id").eq("id", data.teamId).eq("league_id", data.leagueId).maybeSingle();
    if (!team || !(await (await import("./team-access.server")).managesTeam(data.teamId, context.userId, team.owner_user_id))) throw new Error("You can only manage your own taxi squad.");
    const { setTaxi } = await import("./dynasty.server");
    return setTaxi(data.leagueId, data.teamId, data.playerId, data.on);
  });

export const savePlayerContract = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { leagueId: string; teamId: string; playerId: string; years: number; salary: number }) => d)
  .handler(async ({ data, context }) => {
    await requireMember(data.leagueId, context.userId);
    const { saveContract } = await import("./dynasty.server");
    return saveContract(data);
  });

export const releasePlayerContract = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { leagueId: string; playerId: string }) => d)
  .handler(async ({ data, context }) => {
    await requireMember(data.leagueId, context.userId);
    const { releaseContract } = await import("./dynasty.server");
    return releaseContract(data.leagueId, data.playerId);
  });

export const startRookieDraftFn = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { leagueId: string; secondsPerPick?: number }) => d)
  .handler(async ({ data, context }) => {
    await requireCommish(data.leagueId, context.userId);
    const { startRookieDraft } = await import("./dynasty.server");
    const draft = await startRookieDraft(data.leagueId, data.secondsPerPick);
    return { id: draft.id as string };
  });
