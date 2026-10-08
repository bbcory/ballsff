import { espnJson } from "./espn-http.server";
import { COLLEGE_POSITIONS } from "./college-fantasy";
import { collegeCalendarRows, type CollegeCalendarEvent } from "./college-calendar";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";

const BASE = "https://site.api.espn.com/apis/site/v2/sports/football/college-football";
const CONFERENCES: Record<string, string> = { "1": "ACC", "4": "Big 12", "5": "Big Ten", "8": "SEC", "9": "Pac-12", "12": "Conference USA", "15": "MAC", "17": "Mountain West", "18": "Independent", "37": "Sun Belt", "151": "American" };
interface FeedTeam {
  id: string; displayName: string; abbreviation: string;
  logos?: { href: string }[];
  groups?: { id: string; parent?: { id: string } };
}
interface Athlete {
  id: string; fullName: string;
  position?: { abbreviation?: string };
  experience?: { displayValue?: string };
  status?: { name?: string };
  headshot?: { href?: string };
}
type Db = SupabaseClient<Database>;
/** Team list ignores groups on this endpoint; validate each team's FBS parent explicitly. */
export async function refreshCollegeSchoolBatch(conn: Db, offset = 0, limit = 12) {
  const season = new Date().getUTCFullYear();
  const payload = await espnJson<{ items?: { $ref?: string }[]; count?: number }>(`https://sports.core.api.espn.com/v2/sports/football/leagues/college-football/seasons/${season}/types/2/groups/80/teams?limit=1000`);
  const list = [...new Set(payload?.items?.flatMap((item) => {
    const id = item.$ref?.match(/\/teams\/(\d+)(?:\?|$)/)?.[1];
    return id ? [id] : [];
  }) ?? [])];
  if (!list?.length) throw new Error("College school feed unavailable.");
  const batch = list.slice(Math.max(0, offset), Math.max(0, offset) + Math.min(20, Math.max(1, limit)));
  let imported = 0;
  let failed = 0;
  // Bounded sequential pairs: never issue hundreds of roster requests at once.
  for (let i = 0; i < batch.length; i += 2) {
    await Promise.all(batch.slice(i, i + 2).map(async (id) => {
      const detail = await espnJson<{ team?: FeedTeam }>(`${BASE}/teams/${encodeURIComponent(id)}`);
      if (!detail?.team?.groups) { failed++; return; }
      // Divisional conferences (e.g. Sun Belt East/West) nest one level deeper under an FBS conference.
      const parentId = detail.team.groups.parent?.id;
      const confId = parentId === "80" ? detail.team.groups.id : parentId && CONFERENCES[parentId] ? parentId : null;
      if (!confId) return;
      const conference = CONFERENCES[confId];
      if (!conference) { failed++; return; }
      const team = detail.team;
      const { error } = await conn.from("college_schools").upsert({
        id: team.id, name: team.displayName, code: team.abbreviation,
        conference, division: "fbs", logo_url: team.logos?.[0]?.href ?? null,
        updated_at: new Date().toISOString(),
      });
      if (error) throw error;
      imported++;
    }));
  }
  return { imported, failed, nextOffset: offset + batch.length, complete: offset + batch.length >= list.length };
}

/** Upsert by athlete ID, never by school/name; failed schools do not deactivate anyone. */
export async function refreshCollegeRoster(conn: Db, schoolId: string) {
  const { data: school, error: schoolError } = await conn.from("college_schools").select("id,name").eq("id", schoolId).single();
  if (schoolError || !school) throw new Error("Only verified FBS schools may enter college fantasy.");
  const roster = await espnJson<{ athletes?: { items?: Athlete[] }[] }>(`${BASE}/teams/${encodeURIComponent(schoolId)}/roster`);
  if (!roster?.athletes?.length) throw new Error("College roster feed unavailable.");
  const byId = new Map<string, Athlete>();
  for (const group of roster.athletes) for (const athlete of group.items ?? []) {
    if (athlete.id && athlete.fullName && COLLEGE_POSITIONS.includes(athlete.position?.abbreviation ?? "")) byId.set(athlete.id, athlete);
  }
  const rows = [...byId.values()].map((a) => ({
    sport: "ncaaf", source_id: a.id, kind: "player", name: a.fullName,
    school_id: schoolId, position: a.position?.abbreviation ?? "", class_year: a.experience?.displayValue ?? null,
    status: a.status?.name ?? null, headshot_url: a.headshot?.href ?? null,
    active: true, updated_at: new Date().toISOString(),
  }));
  rows.push({ sport: "ncaaf", source_id: schoolId, kind: "team_offense", name: `${school.name} Offense`, school_id: schoolId, position: "TEAM_OFFENSE", class_year: null, status: null, headshot_url: null, active: true, updated_at: new Date().toISOString() });
  const { error } = await conn.from("weekly_fantasy_assets").upsert(rows, { onConflict: "sport,kind,source_id" });
  if (error) throw error;
  return { schoolId, players: byId.size };
}

/** School-scoped schedule avoids the scoreboard's 25-game cap. */
export async function refreshCollegeSchoolCalendar(conn: Db, schoolId: string, season: number) {
  const { data: schools, error } = await conn.from("college_schools").select("id");
  if (error) throw error;
  const verified = new Set((schools ?? []).map((s) => s.id));
  if (!verified.has(schoolId)) throw new Error("A verified FBS school is required.");
  const payload = await espnJson<{ events?: CollegeCalendarEvent[] }>(`${BASE}/teams/${encodeURIComponent(schoolId)}/schedule?season=${season}&seasontype=2`);
  if (!Array.isArray(payload?.events)) throw new Error("College schedule feed unavailable.");
  // Bowl/playoff games live in a separate postseason schedule; missing is fine (most teams have none).
  const post = await espnJson<{ events?: CollegeCalendarEvent[] }>(`${BASE}/teams/${encodeURIComponent(schoolId)}/schedule?season=${season}&seasontype=3`).catch(() => null);
  const rows = [
    ...collegeCalendarRows(payload.events, verified, season, 2),
    ...collegeCalendarRows(post?.events ?? [], verified, season, 3),
  ].map((row) => ({ ...row, updated_at: new Date().toISOString() }));
  payload.events = [...payload.events, ...(post?.events ?? [])];
  if (rows.length) {
    const { error: writeError } = await conn.from("weekly_fantasy_games").upsert(rows, { onConflict: "sport,game_id" });
    if (writeError) throw writeError;
  }
  return { schoolId, season, updated: rows.length, skipped: payload.events.length - rows.length };
}