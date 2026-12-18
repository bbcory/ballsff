/**
 * Admin → Waiver claims (Dec 18, 2026, Cory: "an admin thing where i can see all the current claims put in").
 * Every pending claim in every league, plus the last few days of results. Site admin only (checked in
 * admin-claims.functions.ts). Shows bids in every league, the admin's own included (Cory chose that).
 */
import { supabaseAdmin } from "@/integrations/supabase/client.server";

import type { AdminClaim } from "./admin-claims";
export type { AdminClaim };

const RECENT_DAYS = 4;

export async function adminClaims(): Promise<{ pending: AdminClaim[]; recent: AdminClaim[] }> {
  const db = supabaseAdmin as any;
  const since = new Date(Date.now() - RECENT_DAYS * 86_400_000).toISOString();
  const cols = "id, league_id, team_id, asset_sport, player_key, drop_player_key, bid, status, result_note, created_at, processed_at, rank";
  const [{ data: pending }, { data: recent }] = await Promise.all([
    db.from("league_waiver_claims").select(cols).eq("status", "pending").order("created_at", { ascending: false }).limit(1000),
    db.from("league_waiver_claims").select(cols).neq("status", "pending").gte("created_at", since).order("processed_at", { ascending: false, nullsFirst: false }).limit(300),
  ]);
  type Row = { id: string; league_id: string; team_id: string; asset_sport: string; player_key: string; drop_player_key: string | null; bid: number | string | null; status: string; result_note: string | null; created_at: string; processed_at: string | null; rank: number | null };
  const rows = [...((pending ?? []) as Row[]), ...((recent ?? []) as Row[])];
  if (!rows.length) return { pending: [], recent: [] };

  const leagueIds = [...new Set(rows.map((r) => r.league_id))];
  const teamIds = [...new Set(rows.map((r) => r.team_id))];
  const playerIds = [...new Set(rows.flatMap((r) => [r.player_key, r.drop_player_key]).filter(Boolean) as string[])];
  const [{ data: leagues }, { data: teams }, { data: players }, { data: waivers }] = await Promise.all([
    db.from("leagues").select("id, name").in("id", leagueIds),
    db.from("teams_v2").select("id, name, owner_user_id").in("id", teamIds),
    db.from("nfl_players").select("id, full_name, position, nfl_team").in("id", playerIds),
    db.from("league_waiver_assets").select("league_id, player_key, waiver_until").in("league_id", leagueIds),
  ]);
  const ownerIds = [...new Set(((teams ?? []) as { owner_user_id: string | null }[]).map((t) => t.owner_user_id).filter(Boolean) as string[])];
  const { data: profiles } = ownerIds.length
    ? await db.from("profiles").select("user_id, display_name, username").in("user_id", ownerIds)
    : { data: [] };

  const leagueName = new Map(((leagues ?? []) as { id: string; name: string }[]).map((l) => [l.id, l.name]));
  const team = new Map(((teams ?? []) as { id: string; name: string; owner_user_id: string | null }[]).map((t) => [t.id, t]));
  const who = new Map(((profiles ?? []) as { user_id: string; display_name: string | null; username: string | null }[]).map((p) => [p.user_id, p.display_name || p.username || null]));
  const player = new Map(((players ?? []) as { id: string; full_name: string; position: string | null; nfl_team: string | null }[]).map((p) => [p.id, p]));
  const clears = new Map(((waivers ?? []) as { league_id: string; player_key: string; waiver_until: string }[]).map((w) => [`${w.league_id}:${w.player_key}`, w.waiver_until]));

  const shape = (r: Row): AdminClaim => {
    const t = team.get(r.team_id);
    const p = player.get(r.player_key);
    const bid = r.bid === null || r.bid === undefined ? null : Number(r.bid);
    return {
      id: r.id,
      leagueId: r.league_id,
      leagueName: leagueName.get(r.league_id) ?? "League",
      teamId: r.team_id,
      teamName: t?.name ?? "Team",
      manager: t?.owner_user_id ? who.get(t.owner_user_id) ?? null : null,
      playerId: r.player_key,
      playerName: p?.full_name ?? r.player_key,
      playerPos: p?.position ?? null,
      playerTeam: p?.nfl_team ?? null,
      dropName: r.drop_player_key ? player.get(r.drop_player_key)?.full_name ?? r.drop_player_key : null,
      bid: Number.isFinite(bid) ? bid : null,
      rank: r.rank,
      status: r.status,
      note: r.result_note,
      createdAt: r.created_at,
      processedAt: r.processed_at,
      clearsAt: clears.get(`${r.league_id}:${r.player_key}`) ?? null,
    };
  };
  return {
    pending: ((pending ?? []) as Row[]).map(shape),
    recent: ((recent ?? []) as Row[]).map(shape),
  };
}
