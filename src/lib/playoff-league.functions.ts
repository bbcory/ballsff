/** Playoff Leagues: client → server bridge. Rules in playoff-league.ts, I/O in playoff-league.server.ts. */
import { createServerFn } from "@tanstack/react-start";
import { queryOptions } from "@tanstack/react-query";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

/* eslint-disable @typescript-eslint/no-explicit-any */

async function isAdmin(context: any): Promise<boolean> {
  const { data } = await (context.supabase as any).rpc("has_role", { _user_id: context.userId, _role: "admin" });
  return Boolean(data);
}

const leagueInput = (d: { leagueId: string }) => z.object({ leagueId: z.string().uuid() }).parse(d);

export const getPlayoffLeagueStatus = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator(leagueInput)
  .handler(async ({ data, context }) => {
    const m = await import("./playoff-league.server");
    return m.playoffLeagueStatus(context.userId, data.leagueId, await isAdmin(context));
  });

export const startPlayoffLeagueFn = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(leagueInput)
  .handler(async ({ data, context }) => {
    const m = await import("./playoff-league.server");
    return m.startPlayoffLeague(context.userId, data.leagueId, await isAdmin(context));
  });

export const joinPlayoffLeagueFn = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(leagueInput)
  .handler(async ({ data, context }) => {
    const m = await import("./playoff-league.server");
    return m.joinPlayoffLeague(context.userId, data.leagueId, await isAdmin(context));
  });

export const setPlayoffLeaguesOn = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { enabled: boolean }) => z.object({ enabled: z.boolean() }).parse(d))
  .handler(async ({ data, context }) => {
    if (!(await isAdmin(context))) throw new Error("Site admin only.");
    const m = await import("./playoff-league.server");
    return m.setPlayoffLeaguesEnabled(data.enabled);
  });

export const playoffLeagueStatusQuery = (leagueId: string | null) =>
  queryOptions({ queryKey: ["playoff-league", leagueId], queryFn: () => getPlayoffLeagueStatus({ data: { leagueId: leagueId! } }), enabled: Boolean(leagueId), staleTime: 60_000 });

/** The bracket for a Playoff League you're in. */
export const getPlayoffBracket = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator(leagueInput)
  .handler(async ({ data, context }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: member } = await (supabaseAdmin as any).from("league_members").select("user_id").eq("league_id", data.leagueId).eq("user_id", context.userId).eq("status", "active").maybeSingle();
    if (!member && !(await isAdmin(context))) throw new Error("You're not in this league.");
    const m = await import("./playoff-league.server");
    return m.playoffBracketView(context.userId, data.leagueId);
  });

export const playoffBracketQuery = (leagueId: string | null, enabled = true) =>
  queryOptions({ queryKey: ["playoff-league", "bracket", leagueId], queryFn: () => getPlayoffBracket({ data: { leagueId: leagueId! } }), enabled: Boolean(leagueId) && enabled, staleTime: 60_000, refetchInterval: 120_000 });
