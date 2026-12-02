import { createServerFn } from "@tanstack/react-start";
import { queryOptions } from "@tanstack/react-query";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

import { isEditionKey, isScoutSport, type ScoutSport } from "./scouting";

const sportOf = (s: unknown): ScoutSport => (isScoutSport(s) ? s : "nfl");

/** The weekly BB mock, the class rating and the prospect board. Public. */
export const getScoutingHub = createServerFn({ method: "GET" })
  .inputValidator((d: { sport?: string; month?: string }) => ({ sport: sportOf(d?.sport), month: isEditionKey(d?.month) ? d.month : undefined }))
  .handler(async ({ data }) => (await import("./scouting.server")).scoutingHub(data.sport, data.month));

/** A prospect's college numbers. Public. */
export const getProspectProfile = createServerFn({ method: "GET" })
  .inputValidator((d: { sport?: string; athleteId: string }) => ({ sport: sportOf(d?.sport), athleteId: String(d?.athleteId ?? "").slice(0, 12) }))
  .handler(async ({ data }) => (await import("./scouting.server")).prospectProfile(data.sport, data.athleteId));

/** One dynasty league's side: picks, needs, roster, tank read. Members only. */
export const getScoutingLeague = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { leagueId: string }) => ({ leagueId: String(d?.leagueId ?? "").slice(0, 40) }))
  .handler(async ({ data, context }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: member } = await supabaseAdmin.from("league_members").select("role").eq("league_id", data.leagueId).eq("user_id", context.userId).eq("status", "active").maybeSingle();
    if (!member) throw new Error("You are not in this league.");
    return (await import("./scouting.server")).scoutingLeague(data.leagueId, context.userId);
  });

/** The league's projected rookie draft (every next-class pick, holder and player). Members only. */
export const getLeagueRookieMock = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { leagueId: string }) => ({ leagueId: String(d?.leagueId ?? "").slice(0, 40) }))
  .handler(async ({ data, context }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: member } = await supabaseAdmin.from("league_members").select("role").eq("league_id", data.leagueId).eq("user_id", context.userId).eq("status", "active").maybeSingle();
    if (!member) throw new Error("You are not in this league.");
    return (await import("./scouting.server")).leagueRookieMock(data.leagueId, context.userId);
  });

export const leagueRookieMockQuery = (leagueId: string | null) =>
  queryOptions({ queryKey: ["scouting-league-mock", leagueId], queryFn: () => getLeagueRookieMock({ data: { leagueId: leagueId! } }), enabled: Boolean(leagueId), staleTime: 10 * 60_000, gcTime: 60 * 60_000 });

export const scoutingHubQuery = (sport: ScoutSport, month?: string) =>
  queryOptions({ queryKey: ["scouting", sport, month ?? "now"], queryFn: () => getScoutingHub({ data: month ? { sport, month } : { sport } }), staleTime: 30 * 60_000, gcTime: 60 * 60_000 });

export const prospectProfileQuery = (sport: ScoutSport, athleteId: string) =>
  queryOptions({ queryKey: ["scouting-prospect", sport, athleteId], queryFn: () => getProspectProfile({ data: { sport, athleteId } }), staleTime: 6 * 3_600_000 });

export const scoutingLeagueQuery = (leagueId: string) =>
  queryOptions({ queryKey: ["scouting-league", leagueId], queryFn: () => getScoutingLeague({ data: { leagueId } }), staleTime: 10 * 60_000 });

/** Site admin: build this week's mock now (force = replace the one that's out) and report what happened. */
export const retryScoutingMock = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { sport: ScoutSport; force?: boolean }) => ({ sport: d?.sport, force: d?.force === true }))
  .handler(async ({ data, context }) => {
    const { isSiteAdmin, admin } = await import("./baller.server");
    if (!(await isSiteAdmin(await admin(), context.userId))) throw new Error("Site admin only.");
    const { isScoutSport } = await import("./scouting");
    if (!isScoutSport(data.sport)) throw new Error("Unknown sport.");
    return (await import("./scouting.server")).retryMock(data.sport, data.force);
  });
