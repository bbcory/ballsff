/**
 * Turns cached weekly stat lines into the usage grain the projection model
 * needs: snaps, snap share, targets, carries and red-zone work per game.
 */

import { canonicalTeamCode } from "./nfl-team-codes";
import { DEFAULT_SCORING } from "./league-settings";
import { scoreStatLine, type StatLine } from "./scoring";

async function admin() {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  return supabaseAdmin;
}

function num(stats: StatLine, key: string) {
  const value = stats[key];
  return typeof value === "number" && Number.isFinite(value) ? value : 0;
}

/** Rebuild player_usage_weekly for one season/week from player_stats. */
export async function buildUsageWeek(season: number, week: number): Promise<number> {
  const db = await admin();
  const rows: Array<Record<string, unknown>> = [];

  for (let page = 0; page < 20; page += 1) {
    const { data } = await db
      .from("player_stats")
      .select("player_id, stats_json, nfl_players(position, nfl_team)")
      .eq("season", season)
      .eq("week", week)
      .eq("season_type", "regular")
      .order("player_id")
      .range(page * 1000, page * 1000 + 999);
    const batch = data ?? [];
    for (const row of batch) {
      const stats = (row.stats_json ?? {}) as StatLine;
      const meta = row.nfl_players as { position?: string | null; nfl_team?: string | null } | null;
      const position = (meta?.position ?? "").toUpperCase();
      if (!position) continue;
      const teamSnaps = num(stats, "tm_off_snp");
      const snaps = num(stats, "off_snp");
      rows.push({
        player_id: row.player_id,
        season,
        week,
        position,
        team: canonicalTeamCode(meta?.nfl_team ?? "") ?? "",
        opponent: "",
        played: num(stats, "gp") > 0 || snaps > 0,
        snaps,
        team_snaps: teamSnaps,
        snap_share: teamSnaps > 0 ? Math.min(1, snaps / teamSnaps) : 0,
        targets: num(stats, "rec_tgt"),
        carries: num(stats, "rush_att"),
        pass_attempts: num(stats, "pass_att"),
        rz_targets: num(stats, "rec_rz_tgt"),
        rz_carries: num(stats, "rush_rz_att"),
        air_yards: num(stats, "rec_air_yd"),
        points_ppr: scoreStatLine(stats, position, DEFAULT_SCORING),
        stats_json: stats as never,
        updated_at: new Date().toISOString(),
      });
    }
    if (batch.length < 1000) break;
  }

  for (let i = 0; i < rows.length; i += 500) {
    await db.from("player_usage_weekly").upsert(rows.slice(i, i + 500) as never, { onConflict: "player_id,season,week" });
  }
  return rows.length;
}

/** Rebuild a whole season of usage rows. */
export async function buildUsageSeason(season: number, fromWeek = 1, toWeek = 18): Promise<number> {
  let total = 0;
  for (let week = fromWeek; week <= toWeek; week += 1) {
    total += await buildUsageWeek(season, week).catch(() => 0);
  }
  return total;
}
