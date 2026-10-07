import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";
import { espnJson } from "./espn-http.server";
import { parseCollegePlayerStats, parseCollegeTeamStats, type CollegeBoxscore } from "./college-boxscore";
import { normalizeCollegeRules, scoreCollegeStats, COLLEGE_POINTS } from "./college-fantasy";

type Db = SupabaseClient<Database>;

/** A verified calendar entry is required; ingestion never guesses week or division. */
export async function refreshCollegeGameStats(conn: Db, gameId: string) {
  const { data: game, error } = await conn.from("weekly_fantasy_games").select("game_id,home_school_id,away_school_id").eq("sport", "ncaaf").eq("game_id", gameId).single();
  if (error || !game) throw new Error("A verified college calendar entry is required.");
  const payload = await espnJson<CollegeBoxscore>(`https://site.api.espn.com/apis/site/v2/sports/football/college-football/summary?event=${encodeURIComponent(gameId)}`);
  if (!payload?.boxscore?.players?.length) return { updated: 0, available: false };
  const schools = [game.home_school_id, game.away_school_id];
  if (payload.boxscore.players.some((side) => !side.team?.id || !schools.includes(side.team.id))) throw new Error("College box score does not match the verified game.");
  const { data: assets, error: assetError } = await conn.from("weekly_fantasy_assets").select("id,kind,source_id,school_id").eq("sport", "ncaaf").in("school_id", schools);
  if (assetError) throw assetError;
  const players = new Map((assets ?? []).filter((a) => a.kind === "player").map((a) => [a.source_id, a]));
  const teams = new Map((assets ?? []).filter((a) => a.kind === "team_offense").map((a) => [a.school_id, a]));
  const rows = [
    ...parseCollegePlayerStats(payload).flatMap((line) => {
      const asset = players.get(line.sourceId);
      return asset && asset.school_id === line.schoolId && Object.keys(line.stats).length ? [{ asset_id: asset.id, sport: "ncaaf", game_id: gameId, stats: line.stats, source: "boxscore", updated_at: new Date().toISOString() }] : [];
    }),
    ...parseCollegeTeamStats(payload).flatMap((line) => {
      const asset = teams.get(line.schoolId);
      return asset && Object.keys(line.stats).length ? [{ asset_id: asset.id, sport: "ncaaf", game_id: gameId, stats: line.stats, source: "boxscore", updated_at: new Date().toISOString() }] : [];
    }),
  ];
  if (rows.length) {
    const { error: writeError } = await conn.from("weekly_fantasy_stats").upsert(rows, { onConflict: "asset_id,sport,game_id" });
    if (writeError) throw writeError;
  }
  return { updated: rows.length, available: true };
}

/** Raw missing fields stay absent; each league applies its own formula at read time. */
export async function collegeGamePoints(conn: Db, leagueId: string, gameId: string) {
  const [{ data: league }, { data: settings, error: settingsError }, { data: lines, error: linesError }] = await Promise.all([
    conn.from("leagues").select("sport").eq("id", leagueId).single(),
    conn.from("league_settings").select("college_json,scoring_json").eq("league_id", leagueId).single(),
    conn.from("weekly_fantasy_stats").select("asset_id,stats,weekly_fantasy_assets(kind)").eq("sport", "ncaaf").eq("game_id", gameId),
  ]);
  if (settingsError || linesError || league?.sport !== "ncaaf" || !settings) throw new Error("College game scores unavailable.");
  const college = normalizeCollegeRules(settings.college_json);
  const scoring = settings.scoring_json && typeof settings.scoring_json === "object" && !Array.isArray(settings.scoring_json) ? settings.scoring_json : {};
  const playerWeights = Object.fromEntries(Object.entries(COLLEGE_POINTS).map(([key, fallback]) => {
    const stored = scoring[key];
    return [key, typeof stored === "number" && Number.isFinite(stored) ? stored : fallback];
  }));
  return (lines ?? []).map((line) => {
    const stats = line.stats && typeof line.stats === "object" && !Array.isArray(line.stats) ? Object.fromEntries(Object.entries(line.stats).filter((entry): entry is [string, number] => typeof entry[1] === "number" && Number.isFinite(entry[1]))) : {};
    return { assetId: line.asset_id, stats, points: scoreCollegeStats(stats, line.weekly_fantasy_assets?.kind === "team_offense" ? college.teamScoring : playerWeights) };
  });
}