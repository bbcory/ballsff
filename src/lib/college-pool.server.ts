import { collegePoolIncludes, normalizeCollegeRules, scoreCollegeStats } from "./college-fantasy";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";

interface Filters { conference?: string | undefined; schoolId?: string | undefined; position?: string | undefined; search?: string | undefined; limit?: number | undefined }
/** League-scoped corrections and pool restrictions precede all filters/ranking. */
export async function loadCollegePool(conn: SupabaseClient<Database>, leagueId: string, filters: Filters = {}) {
  const [{ data: league, error: leagueError }, { data: settings, error: settingsError }, { data: schools, error: schoolsError }, { data: overrides, error: overridesError }] = await Promise.all([
    conn.from("leagues").select("sport").eq("id", leagueId).single(),
    conn.from("league_settings").select("college_json,scoring_json,roster_slots_json").eq("league_id", leagueId).single(),
    conn.from("college_schools").select("*"),
    conn.from("weekly_asset_overrides").select("*").eq("league_id", leagueId),
  ]);
  if (leagueError || settingsError || schoolsError || overridesError) throw new Error("College pool unavailable; please retry.");
  if (league?.sport !== "ncaaf" || !settings) throw new Error("College league required.");
  const rules = normalizeCollegeRules(settings.college_json);
  const schoolMap = new Map((schools ?? []).map((s) => [s.id, s]));
  const corrections = new Map((overrides ?? []).map((o) => [o.asset_id, o]));
  const rows: Database["public"]["Tables"]["weekly_fantasy_assets"]["Row"][] = [];
  for (let from = 0; ; from += 1000) {
    const { data, error } = await conn.from("weekly_fantasy_assets").select("*").eq("sport", "ncaaf").eq("active", true).order("id").range(from, from + 999);
    if (error) throw error;
    rows.push(...(data ?? []));
    if (!data || data.length < 1000) break;
  }
  const allowTeam = Array.isArray(settings.roster_slots_json) && settings.roster_slots_json.some((s) => s && typeof s === "object" && "slot" in s && s['slot'] === "TEAM_OFFENSE" && "count" in s && Number(s['count']) > 0);
  const search = filters.search?.trim().toLocaleLowerCase();
  const players = rows.flatMap((asset) => {
    if (asset.kind === "team_offense" && !allowTeam) return [];
    const correction = corrections.get(asset.id);
    const school = schoolMap.get(correction?.school_id ?? asset.school_id);
    const position = correction?.position ?? asset.position;
    if (!school || !collegePoolIncludes(rules.pool, school.division, school.conference, school.id)) return [];
    if (filters.schoolId && school.id !== filters.schoolId) return [];
    if (filters.conference && school.conference !== filters.conference) return [];
    if (filters.position && filters.position !== "ALL" && position !== filters.position) return [];
    if (search && !asset.name.toLocaleLowerCase().includes(search)) return [];
    return [{ id: asset.id, sourceId: asset.source_id, kind: asset.kind, name: asset.name, position, schoolId: school.id, team: school.code, school: school.name, conference: school.conference, classYear: asset.class_year, status: asset.status, headshot: asset.headshot_url, projected: null as number | null }];
  });
  // No NFL baseline, inferred market rank, or invented projection is substituted.
  players.sort((a, b) => a.name.localeCompare(b.name) || a.id.localeCompare(b.id));
  return { players: players.slice(0, Math.min(500, Math.max(1, filters.limit ?? 200))), schools: [...schoolMap.values()].filter((s) => collegePoolIncludes(rules.pool, s.division, s.conference, s.id)) };
}

export function collegeProjectionFromGames(lines: Record<string, number>[], weights: Record<string, number>): number | null {
  const scores = lines.map((line) => scoreCollegeStats(line, weights)).filter((n): n is number => n !== null);
  if (!scores.length) return null;
  const recent = scores.slice(-4);
  return Math.round(recent.reduce((n, s) => n + s, 0) / recent.length * 100) / 100;
}