import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import type { RookieEntry } from "./expansion";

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
  return { isCommish: data.role === "commissioner" || data.role === "co_commissioner" };
}

async function requireCommish(leagueId: string, userId: string) {
  const { isCommish } = await memberRole(leagueId, userId);
  if (!isCommish) throw new Error("Commissioner only.");
}

export const getExpansion = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { leagueId: string }) => d)
  .handler(async ({ data, context }) => {
    await memberRole(data.leagueId, context.userId);
    const { expansionState } = await import("./expansion.server");
    return expansionState(data.leagueId, context.userId);
  });

export const getExpansionDefaults = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { leagueId: string; addTeams: number }) => d)
  .handler(async ({ data, context }) => {
    await requireCommish(data.leagueId, context.userId);
    const { expansionDefaults } = await import("./expansion.server");
    return expansionDefaults(data.leagueId, data.addTeams);
  });

export const startExpansionFn = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { leagueId: string; addTeams: number; protectCount?: number | undefined; rounds?: number | undefined; rookieEntry: RookieEntry }) => ({
    ...d,
    rookieEntry: d.rookieEntry === "reverse" ? ("reverse" as const) : ("lottery" as const),
  }))
  .handler(async ({ data, context }) => {
    await requireCommish(data.leagueId, context.userId);
    const { startExpansion } = await import("./expansion.server");
    return startExpansion({ ...data, userId: context.userId });
  });

export const saveProtectionsFn = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { leagueId: string; teamId: string; playerIds: string[] }) => d)
  .handler(async ({ data, context }) => {
    await memberRole(data.leagueId, context.userId);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: team } = await supabaseAdmin.from("teams_v2").select("owner_user_id").eq("id", data.teamId).eq("league_id", data.leagueId).maybeSingle();
    if (!team || !(await (await import("./team-access.server")).managesTeam(data.teamId, context.userId, team.owner_user_id))) throw new Error("You can only protect your own players.");
    const { saveProtections } = await import("./expansion.server");
    return saveProtections(data);
  });

export const startExpansionDraftFn = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { leagueId: string }) => d)
  .handler(async ({ data, context }) => {
    await requireCommish(data.leagueId, context.userId);
    const { startExpansionDraft } = await import("./expansion.server");
    return startExpansionDraft(data.leagueId, context.userId);
  });

export const makeExpansionPickFn = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { leagueId: string; playerId: string }) => d)
  .handler(async ({ data, context }) => {
    const { isCommish } = await memberRole(data.leagueId, context.userId);
    const { makeExpansionPick } = await import("./expansion.server");
    return makeExpansionPick({ ...data, userId: context.userId, isCommish });
  });

export const cancelExpansionFn = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { leagueId: string }) => d)
  .handler(async ({ data, context }) => {
    await requireCommish(data.leagueId, context.userId);
    const { cancelExpansion } = await import("./expansion.server");
    return cancelExpansion(data.leagueId);
  });
