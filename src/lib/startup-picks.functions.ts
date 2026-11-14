/**
 * Pick swaps before (and during) a league's first draft: everything the Trade
 * picks sheet needs in one call. Trades themselves go through the normal
 * proposeLeagueTrade path, which checks ownership and the equal-count rule.
 */
import { createServerFn } from "@tanstack/react-start";
import { queryOptions } from "@tanstack/react-query";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

export interface PickSwapState {
  open: boolean;
  /** Why picks can't be traded right now, in plain words (null when they can). */
  closedReason: string | null;
  myTeamId: string | null;
  teams: { id: string; name: string; ownerName: string | null; logoUrl: string | null }[];
  picks: { id: string; round: number; inRound: number; overall: number; originalTeamId: string; currentTeamId: string; used: boolean; label: string }[];
  /** Picks already in an offer that's waiting on an answer. */
  pendingPickIds: string[];
}

export const getPickSwap = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { leagueId: string }) => ({ leagueId: String(d.leagueId).slice(0, 40) }))
  .handler(async ({ data, context }): Promise<PickSwapState> => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const db = supabaseAdmin as unknown as import("@supabase/supabase-js").SupabaseClient;
    const { data: member } = await db.from("league_members").select("role").eq("league_id", data.leagueId).eq("user_id", context.userId).eq("status", "active").maybeSingle();
    if (!member) throw new Error("You are not in this league.");
    const sp = await import("./startup-picks.server");
    const [w, mine, teamsRes] = await Promise.all([
      sp.startupWindow(data.leagueId),
      (await import("./team-access.server")).managedTeamIds(context.userId, data.leagueId),
      db.from("teams_v2").select("id, name, logo_url, owner_user_id, draft_slot").eq("league_id", data.leagueId).order("draft_slot"),
    ]);
    const teamRows = (teamsRes.data ?? []) as { id: string; name: string; logo_url: string | null; owner_user_id: string | null; draft_slot: number | null }[];
    const ownerIds = [...new Set(teamRows.map((t) => t.owner_user_id).filter(Boolean) as string[])];
    const { data: profs } = ownerIds.length ? await db.from("profiles").select("user_id, display_name, username").in("user_id", ownerIds) : { data: [] };
    const nameOf = new Map(((profs ?? []) as { user_id: string; display_name: string | null; username: string | null }[]).map((p) => [p.user_id, p.display_name || p.username || null]));
    const teams = teamRows.map((t) => ({ id: t.id, name: t.name, ownerName: t.owner_user_id ? nameOf.get(t.owner_user_id) ?? null : null, logoUrl: t.logo_url }));
    const myTeamId = mine[0] ?? null;

    let closedReason: string | null = null;
    if (!w.open) closedReason = "Pick trading closes once the league's first draft is finished.";
    else if (w.draft?.type === "auction") closedReason = "Auction drafts don't have picks to trade.";
    const picks = closedReason ? [] : await sp.listStartupPicks(data.leagueId).catch(() => []);
    if (!closedReason && !picks.length) closedReason = teamRows.some((t) => !t.draft_slot) ? "Picks can be traded once the draft order is set (run the lottery or set the order)." : "No picks to trade yet.";

    // Picks sitting in an offer that hasn't been answered.
    const { data: pending } = await db.from("league_trades").select("id").eq("league_id", data.leagueId).eq("status", "pending");
    const pendingIds = (pending ?? []).map((t: { id: string }) => t.id);
    const { data: items } = pendingIds.length ? await db.from("league_trade_items").select("pick_key").in("trade_id", pendingIds) : { data: [] };
    const pendingPickIds = [...new Set(((items ?? []) as { pick_key: string | null }[]).map((i) => i.pick_key).filter((k): k is string => Boolean(k && k.startsWith("su:"))))];

    return { open: !closedReason, closedReason, myTeamId, teams, picks, pendingPickIds };
  });

export const pickSwapQuery = (leagueId: string | null) =>
  queryOptions({
    queryKey: ["engine", "pick-swap", leagueId],
    queryFn: () => getPickSwap({ data: { leagueId: leagueId! } }),
    enabled: Boolean(leagueId),
    staleTime: 15_000,
  });
