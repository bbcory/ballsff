/**
 * Watchlist + trade block.
 * Watchlist rows are private to one user inside one league.
 * Trade block is a flag on a roster spot, visible to the whole league.
 */
import { getLeagueSettings } from "./engine.server";
import { loadPlayerValues } from "./player-value.server";

async function admin() {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  return supabaseAdmin;
}

export interface WatchEntry {
  playerId: string;
  name: string;
  position: string;
  nflTeam: string;
  note: string | null;
  rosteredBy: string | null;
  onTradeBlock: boolean;
  value: number | null;
}

async function playerRows(ids: string[]) {
  if (ids.length === 0) return [];
  const db = await admin();
  const { data } = await db
    .from("nfl_players")
    .select("id, full_name, position, nfl_team")
    .in("id", ids);
  return data ?? [];
}

/** Rest-of-season points in this league's scoring, for the given players only. */
async function valuesFor(leagueId: string, ids: string[]) {
  if (ids.length === 0) return new Map<string, number>();
  try {
    const settings = await getLeagueSettings(leagueId);
    const { ros } = await loadPlayerValues(settings);
    const out = new Map<string, number>();
    for (const id of ids) {
      const v = ros.get(id);
      if (v !== undefined) out.set(id, Math.round(v * 10) / 10);
    }
    return out;
  } catch {
    return new Map<string, number>();
  }
}

export async function listWatchlist(leagueId: string, userId: string): Promise<WatchEntry[]> {
  const db = await admin();
  const { data: rows } = await db
    .from("player_watchlist")
    .select("player_id, note, created_at")
    .eq("league_id", leagueId)
    .eq("user_id", userId)
    .order("created_at", { ascending: true });

  const ids = (rows ?? []).map((r) => r.player_id);
  if (ids.length === 0) return [];

  const [players, spots, values] = await Promise.all([
    playerRows(ids),
    db
      .from("roster_spots")
      .select("player_id, trade_block, teams_v2(name)")
      .eq("league_id", leagueId)
      .in("player_id", ids)
      .then((r) => r.data ?? []),
    valuesFor(leagueId, ids),
  ]);

  const byId = new Map(players.map((p) => [p.id, p]));
  const spotById = new Map(
    spots.map((s) => {
      const team = s.teams_v2 as { name: string } | null;
      return [s.player_id, { team: team?.name ?? null, block: s.trade_block === true }];
    }),
  );

  return (rows ?? []).flatMap((row) => {
    const p = byId.get(row.player_id);
    if (!p) return [];
    const spot = spotById.get(row.player_id);
    return [
      {
        playerId: p.id,
        name: p.full_name,
        position: p.position,
        nflTeam: p.nfl_team,
        note: row.note,
        rosteredBy: spot?.team ?? null,
        onTradeBlock: spot?.block ?? false,
        value: values.get(p.id) ?? null,
      },
    ];
  });
}

export async function toggleWatch(opts: {
  leagueId: string;
  userId: string;
  playerId: string;
  note?: string | null;
}) {
  const db = await admin();
  const { data: existing } = await db
    .from("player_watchlist")
    .select("id")
    .eq("league_id", opts.leagueId)
    .eq("user_id", opts.userId)
    .eq("player_id", opts.playerId)
    .maybeSingle();

  if (existing) {
    await db.from("player_watchlist").delete().eq("id", existing.id);
    return { watching: false };
  }
  await db.from("player_watchlist").insert({
    league_id: opts.leagueId,
    user_id: opts.userId,
    player_id: opts.playerId,
    note: opts.note ?? null,
  });
  return { watching: true };
}

export interface BlockEntry {
  playerId: string;
  name: string;
  position: string;
  nflTeam: string;
  teamId: string;
  teamName: string;
  value: number | null;
}

/** Every player the league has publicly listed as available in a trade. */
export async function listTradeBlock(leagueId: string): Promise<BlockEntry[]> {
  const db = await admin();
  const { data } = await db
    .from("roster_spots")
    .select("player_id, team_id, teams_v2(name), nfl_players(full_name, position, nfl_team)")
    .eq("league_id", leagueId)
    .eq("trade_block", true);

  const rows = data ?? [];
  const values = await valuesFor(leagueId, rows.map((r) => r.player_id));

  return rows.flatMap((r) => {
    const p = r.nfl_players as { full_name: string; position: string; nfl_team: string } | null;
    const t = r.teams_v2 as { name: string } | null;
    if (!p) return [];
    return [
      {
        playerId: r.player_id,
        name: p.full_name,
        position: p.position,
        nflTeam: p.nfl_team,
        teamId: r.team_id,
        teamName: t?.name ?? "Team",
        value: values.get(r.player_id) ?? null,
      },
    ];
  });
}

/** Only the team that owns the player (or a commissioner) may flip this. */
export async function setTradeBlock(opts: {
  leagueId: string;
  playerId: string;
  userId: string;
  isCommish: boolean;
  onBlock: boolean;
}) {
  const db = await admin();
  const { data: spot } = await db
    .from("roster_spots")
    .select("id, team_id, teams_v2(owner_user_id)")
    .eq("league_id", opts.leagueId)
    .eq("player_id", opts.playerId)
    .maybeSingle();
  if (!spot) throw new Error("That player is not on a roster in this league.");
  const owner = (spot.teams_v2 as { owner_user_id: string | null } | null)?.owner_user_id ?? null;
  if (!opts.isCommish && owner !== opts.userId) throw new Error("That player is not on your team.");
  await db.from("roster_spots").update({ trade_block: opts.onBlock }).eq("id", spot.id);
  return { onBlock: opts.onBlock };
}
