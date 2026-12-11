import { createServerFn } from "@tanstack/react-start";
import { queryOptions } from "@tanstack/react-query";

import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

/** The public league page. No sign-in: returns null unless the commissioner turned the page on. */
export const getPublicLeague = createServerFn({ method: "POST" })
  .inputValidator((d: { leagueId: string }) => ({ leagueId: String(d?.leagueId ?? "").slice(0, 40) }))
  .handler(async ({ data }) => (await import("./public-league.server")).publicLeaguePage(data.leagueId));

export const publicLeagueQuery = (leagueId: string) =>
  queryOptions({ queryKey: ["public-league", leagueId], queryFn: () => getPublicLeague({ data: { leagueId } }), staleTime: 5 * 60_000 });

async function commish(leagueId: string, userId: string) {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data } = await supabaseAdmin.from("league_members").select("role").eq("league_id", leagueId).eq("user_id", userId).eq("status", "active").maybeSingle();
  if (data?.role !== "commissioner" && data?.role !== "co_commissioner") throw new Error("Commissioner only.");
}

export const getPublicPageSwitch = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { leagueId: string }) => ({ leagueId: String(d?.leagueId ?? "").slice(0, 40) }))
  .handler(async ({ data, context }) => {
    await commish(data.leagueId, context.userId);
    return { on: await (await import("./public-league.server")).publicPageOn(data.leagueId) };
  });

export const savePublicPageSwitch = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { leagueId: string; on: boolean }) => ({ leagueId: String(d?.leagueId ?? "").slice(0, 40), on: Boolean(d?.on) }))
  .handler(async ({ data, context }) => {
    await commish(data.leagueId, context.userId);
    return (await import("./public-league.server")).setPublicPage(data.leagueId, data.on);
  });
