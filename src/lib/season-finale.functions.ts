import { createServerFn } from "@tanstack/react-start";
import { queryOptions } from "@tanstack/react-query";
import { z } from "zod";

import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

/**
 * Awards Night + Season Wrapped. Members read their league's frozen finale;
 * the site admin can preview a season that's still going.
 */

async function db() {
  return (await import("@/integrations/supabase/client.server")).supabaseAdmin;
}

async function assertMember(leagueId: string, userId: string) {
  const { data } = await (await db())
    .from("league_members")
    .select("role")
    .eq("league_id", leagueId)
    .eq("user_id", userId)
    .eq("status", "active")
    .maybeSingle();
  if (!data && !(await isSiteAdmin(userId))) throw new Error("You are not in this league.");
}

async function isSiteAdmin(userId: string) {
  const { data } = await (await db()).rpc("has_role", { _user_id: userId, _role: "admin" });
  return data === true;
}

const LeagueInput = z.object({ leagueId: z.string().uuid() });

export const getSeasonFinale = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => LeagueInput.parse(d))
  .handler(async ({ data, context }) => {
    await assertMember(data.leagueId, context.userId);
    const preview = await isSiteAdmin(context.userId);
    return (await import("./season-finale.server")).getFinaleView(data.leagueId, context.userId, { preview });
  });

export const seasonFinaleQuery = (leagueId: string | null) =>
  queryOptions({
    queryKey: ["season-finale", leagueId],
    queryFn: () => getSeasonFinale({ data: { leagueId: leagueId! } }),
    enabled: !!leagueId,
    staleTime: 10 * 60_000,
  });

export const listMySeasonFinales = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => (await import("./season-finale.server")).listMyFinales(context.userId));

export const myFinalesQuery = (enabled = true) =>
  queryOptions({ queryKey: ["season-finale", "mine"], queryFn: () => listMySeasonFinales(), enabled, staleTime: 10 * 60_000 });

export const markSeasonFinaleSeen = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => LeagueInput.extend({ season: z.number().int().min(2000).max(2100), what: z.enum(["awards", "wrapped"]) }).parse(d))
  .handler(async ({ data, context }) => {
    await assertMember(data.leagueId, context.userId);
    await (await import("./season-finale.server")).markFinaleSeen(context.userId, data.leagueId, data.season, data.what);
    return { ok: true };
  });

/** Site admin: freeze a league's season now (re-runs it if it was already frozen). */
export const adminFinalizeSeason = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => LeagueInput.parse(d))
  .handler(async ({ data, context }) => {
    if (!(await isSiteAdmin(context.userId))) throw new Error("Admins only.");
    return (await import("./season-finale.server")).finalizeSeasonIfDone(data.leagueId, { force: true });
  });

/** "Your year on BB Sports": open to everyone Dec 1 – Jan 31, any time for the site admin. */
export const getMyBbYear = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const y = await import("./bb-year.server");
    const admin = await isSiteAdmin(context.userId);
    const open = y.recapOpen();
    const year = y.recapYear();
    if (!open && !admin) return { open: false as const, year, preview: false, data: null };
    return { open: true as const, year, preview: !open, data: await y.getBbYear(context.userId, year) };
  });

export const bbYearQuery = (enabled = true) =>
  queryOptions({ queryKey: ["bb-year"], queryFn: () => getMyBbYear(), enabled, staleTime: 30 * 60_000 });
