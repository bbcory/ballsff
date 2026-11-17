/**
 * Playoff Leagues — server I/O for the NFL side (rules in playoff-league.ts).
 * The field (7 seeds a conference) comes from ESPN standings' playoffSeed and is
 * locked once Week 18 is final; playoff games are the nfl_games rows for app weeks
 * 19–22 (nfl-live.server syncGames reads them from ESPN seasontype 3). Teams are
 * matched by code, players by id — never names.
 */
import { canonicalTeamCode } from "./nfl-team-codes";
import { PLAYOFF_WEEKS, eliminated, type Conference, type FieldTeam, type NflPlayoffGame, type PlayoffWeek } from "./playoff-league";

/* eslint-disable @typescript-eslint/no-explicit-any */

const STANDINGS = "https://site.api.espn.com/apis/v2/sports/football/nfl/standings";

async function admin(): Promise<any> {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  return supabaseAdmin;
}

interface StandingsEntry { team?: { abbreviation?: string }; stats?: Array<{ name?: string; value?: number }> }
interface StandingsChild { abbreviation?: string; name?: string; standings?: { entries?: StandingsEntry[] } }

/** The 14-team field from an ESPN standings payload (pure; exported for tests). */
export function fieldFromStandings(json: unknown): FieldTeam[] {
  const children = ((json as { children?: StandingsChild[] })?.children ?? []);
  const out: FieldTeam[] = [];
  for (const c of children) {
    const label = `${c.abbreviation ?? ""} ${c.name ?? ""}`.toUpperCase();
    const conference: Conference | null = label.includes("AFC") || label.includes("AMERICAN") ? "AFC" : label.includes("NFC") || label.includes("NATIONAL") ? "NFC" : null;
    if (!conference) continue;
    for (const e of c.standings?.entries ?? []) {
      const seed = Number(e.stats?.find((s) => s.name === "playoffSeed")?.value ?? 0);
      const code = e.team?.abbreviation ? canonicalTeamCode(e.team.abbreviation) : "";
      if (code && seed >= 1 && seed <= 7) out.push({ team: code, conference, seed });
    }
  }
  // Exactly one team per seed per conference, or it isn't a usable field.
  const ok = (["AFC", "NFC"] as const).every((cf) => [1, 2, 3, 4, 5, 6, 7].every((sd) => out.filter((t) => t.conference === cf && t.seed === sd).length === 1));
  return ok ? out : [];
}

/**
 * Refresh the field from ESPN. Before Week 18 is final the seeds are the
 * current picture (locked = false); after, they're final and never rewritten.
 */
export async function syncPlayoffField(season: number): Promise<{ teams: number; locked: boolean; skipped?: string }> {
  const db = await admin();
  const { data: existing } = await db.from("nfl_playoff_field").select("team, locked").eq("season", season);
  if ((existing ?? []).length === 14 && (existing ?? []).every((r: any) => r.locked)) return { teams: 14, locked: true, skipped: "locked" };
  const { espnJson } = await import("./espn-http.server");
  const json = await espnJson<unknown>(`${STANDINGS}?season=${season}`, { timeoutMs: 8_000 });
  const field = fieldFromStandings(json);
  if (field.length !== 14) return { teams: 0, locked: false, skipped: "no usable field" };
  // Locked once every Week 18 game is final.
  const { data: w18 } = await db.from("nfl_games").select("status").eq("season", season).eq("week", 18);
  const locked = (w18 ?? []).length > 0 && (w18 ?? []).every((g: any) => g.status === "post");
  const now = new Date().toISOString();
  await db.from("nfl_playoff_field").delete().eq("season", season);
  const { error } = await db.from("nfl_playoff_field").insert(field.map((f) => ({ season, team: f.team, conference: f.conference, seed: f.seed, locked, updated_at: now })));
  if (error) throw new Error(`Couldn't save the playoff field: ${error.message}`);
  return { teams: field.length, locked };
}

export async function loadPlayoffField(season: number): Promise<{ field: FieldTeam[]; locked: boolean }> {
  const db = await admin();
  const { data, error } = await db.from("nfl_playoff_field").select("team, conference, seed, locked").eq("season", season);
  if (error) return { field: [], locked: false }; // 0254 not applied yet
  const rows = (data ?? []) as Array<{ team: string; conference: Conference; seed: number; locked: boolean }>;
  return { field: rows.map((r) => ({ team: r.team, conference: r.conference, seed: r.seed })), locked: rows.length === 14 && rows.every((r) => r.locked) };
}

/** Every playoff game so far (app weeks 19–22), finished ones with scores. */
export async function playoffGames(season: number): Promise<NflPlayoffGame[]> {
  const db = await admin();
  const { data } = await db.from("nfl_games").select("week, home_team, away_team, status, home_score, away_score, kickoff")
    .eq("season", season).in("week", [...PLAYOFF_WEEKS]);
  return ((data ?? []) as any[]).map((g) => ({
    week: g.week as PlayoffWeek,
    home: String(g.home_team),
    away: String(g.away_team),
    homeScore: g.status === "post" ? Number(g.home_score ?? 0) : null,
    awayScore: g.status === "post" ? Number(g.away_score ?? 0) : null,
  }));
}

/** The first Wild Card kickoff (the draft must be done by then), or null when not scheduled yet. */
export async function firstWildCardKickoff(season: number): Promise<string | null> {
  const db = await admin();
  const { data } = await db.from("nfl_games").select("kickoff").eq("season", season).eq("week", 19).not("kickoff", "is", null).order("kickoff", { ascending: true }).limit(1).maybeSingle();
  return data?.kickoff ? String(data.kickoff) : null;
}

/** Field + who's out + expected games, for the draft board and rosters. */
export async function playoffPicture(season: number) {
  const [{ field, locked }, games] = await Promise.all([loadPlayoffField(season), playoffGames(season)]);
  const out = eliminated(games);
  const { expectedGames } = await import("./playoff-league");
  const expected = field.length === 14 ? expectedGames(field, new Map(), out) : new Map();
  return { field, locked, out, expected, games };
}
