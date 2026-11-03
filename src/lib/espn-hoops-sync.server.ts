/**
 * Ongoing mirror of a public ESPN fantasy basketball league into a BB league.
 * Links live in site_settings key "espn_hoops_links". Each run copies roster
 * adds/drops and the daily lineups (yesterday through the next 6 days). A day is
 * rewritten only when ESPN's lineup for it changed since the last run, so edits
 * made in BB stay until the owner changes that day on ESPN.
 */
import { supabaseAdmin } from "@/integrations/supabase/client.server";
import { historyJson } from "./espn-history.server";
import { confirmedHistoryGames, historyRosterRows } from "./espn-history";

type Link = {
  league_id: string;
  espn_id: string;
  season: number;
  /** ESPN scoring period 1 date (YYYY-MM-DD). */
  first_day: string;
  teams?: Record<string, string>;
  seen?: Record<string, string>;
};

const SLOT: Record<number, string> = { 0: "PG", 1: "SG", 2: "SF", 3: "PF", 4: "C", 5: "G", 6: "F", 11: "UTIL", 12: "BN", 13: "IR" };
const KEY = "espn_hoops_links";

function etDay(d = new Date()) {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "America/New_York", year: "numeric", month: "2-digit", day: "2-digit" }).format(d);
}
function addDays(day: string, n: number) {
  const d = new Date(`${day}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}
function diffDays(a: string, b: string) {
  return Math.round((Date.parse(`${a}T12:00:00Z`) - Date.parse(`${b}T12:00:00Z`)) / 86_400_000);
}

type EspnTeam = { id: number; name?: string; roster?: { entries: { playerId: number; lineupSlotId: number }[] } };

async function fetchPeriod(l: Link, period: number): Promise<EspnTeam[]> {
  const url = `https://lm-api-reads.fantasy.espn.com/apis/v3/games/fba/seasons/${l.season}/segments/0/leagues/${l.espn_id}?view=mRoster&view=mTeam&scoringPeriodId=${period}`;
  const res = await fetch(url, { headers: { accept: "application/json" } });
  if (!res.ok) throw new Error(`ESPN ${res.status}`);
  const json = (await res.json()) as { teams?: EspnTeam[] };
  return json.teams ?? [];
}

export async function syncEspnHoopsLeague(l: Link) {
  const today = etDay();
  const todayPeriod = diffDays(today, l.first_day) + 1;
  const current = await fetchPeriod(l, Math.max(1, todayPeriod));

  // Only stable, persisted ESPN team mappings may mutate a linked roster.
  const teams = { ...(l.teams ?? {}) };
  const { data: localTeams } = await supabaseAdmin.from("teams_v2").select("id").eq("league_id", l.league_id);
  const validTeams = new Set((localTeams ?? []).map((t) => t.id));
  if (!current.length || current.some((t) => !teams[t.id] || !validTeams.has(teams[t.id] ?? ""))) throw new Error("ESPN team mappings are incomplete; no rosters changed");

  // Rosters: mirror today's ESPN rosters.
  let added = 0, dropped = 0;
  const { data: ros } = await supabaseAdmin.from("fantasy_rosters").select("id,team_id,player_id").eq("league_id", l.league_id);
  const have = new Map((ros ?? []).map((r) => [`${r.team_id}|${r.player_id}`, r.id]));
  const want = new Set<string>();
  for (const t of current) {
    const teamId = teams[t.id];
    if (!teamId) continue;
    for (const e of t.roster?.entries ?? []) want.add(`${teamId}|${e.playerId}`);
  }
  const drops = [...have].filter(([k]) => !want.has(k)).map(([, id]) => id);
  if (drops.length) { await supabaseAdmin.from("fantasy_rosters").delete().in("id", drops); dropped = drops.length; }
  const adds = [...want].filter((k) => !have.has(k)).map((k) => { const [team_id = "", player_id = ""] = k.split("|"); return { league_id: l.league_id, team_id, player_id, acquired_via: "free_agent" }; });
  if (adds.length) { const { error } = await supabaseAdmin.from("fantasy_rosters").insert(adds); if (error) throw new Error(error.message); added = adds.length; }

  // Lineups: yesterday through 6 days out.
  const seen = { ...(l.seen ?? {}) };
  let daysWritten = 0;
  for (let off = -1; off <= 6; off++) {
    const day = addDays(today, off);
    const period = diffDays(day, l.first_day) + 1;
    if (period < 1) continue;
    const espn = off === 0 ? current : await fetchPeriod(l, period);
    for (const t of espn) {
      const teamId = teams[t.id];
      if (!teamId) continue;
      const counts: Record<string, number> = {};
      const rows = (t.roster?.entries ?? [])
        .slice()
        .sort((a, b) => a.lineupSlotId - b.lineupSlotId || a.playerId - b.playerId)
        .map((e) => {
          const slot = SLOT[e.lineupSlotId] ?? "BN";
          const slot_index = counts[slot] ?? 0;
          counts[slot] = slot_index + 1;
          return { league_id: l.league_id, team_id: teamId, lineup_date: day, slot, slot_index, player_id: String(e.playerId) };
        });
      const sig = rows.map((r) => `${r.slot}${r.slot_index}:${r.player_id}`).join(",");
      const k = `${teamId}|${day}`;
      if (seen[k] === sig) continue;
      await supabaseAdmin.from("daily_lineups").delete().eq("team_id", teamId).eq("lineup_date", day);
      if (rows.length) { const { error } = await supabaseAdmin.from("daily_lineups").insert(rows); if (error) throw new Error(error.message); }
      seen[k] = sig;
      daysWritten++;
    }
  }
  // Keep the change memory small: drop days older than a week.
  for (const k of Object.keys(seen)) if ((k.split("|")[1] ?? "") < addDays(today, -7)) delete seen[k];
  const source = { sport: "nba" as const, espnId: l.espn_id, season: l.season - 1, teams };
  const seasonData = await historyJson(source, source.season, "view=mTeam&view=mMatchupScore&view=mSettings", null);
  const members = new Map((seasonData.members ?? []).map((m: any) => [String(m.id), [m.firstName, m.lastName].filter(Boolean).join(" ") || m.displayName || ""]));
  const franchises = (seasonData.teams ?? []).map((t: any) => ({ league_id: l.league_id, season: source.season, espn_team_id: Number(t.id), team_id: teams[t.id], team_name: t.name ?? `Team ${t.id}`, owner_ids: (t.owners ?? []).map(String), owner_name: (t.owners ?? []).map((id: string) => members.get(id)).filter(Boolean).join(", ") }));
  const finals = confirmedHistoryGames(seasonData).map((g: { week: number; home: number; away: number; hp: number; ap: number; playoff: boolean }) => ({ league_id: l.league_id, season: source.season, week: g.week, home_espn_id: g.home, away_espn_id: g.away, home_pts: g.hp, away_pts: g.ap, is_playoff: g.playoff }));
  if (franchises.length) { const { error } = await supabaseAdmin.from("league_history_franchises").upsert(franchises, { onConflict: "league_id,season,espn_team_id" }); if (error) throw new Error(error.message); }
  if (finals.length) { const { error } = await supabaseAdmin.from("league_history_matchups").upsert(finals, { onConflict: "league_id,season,week,home_espn_id" }); if (error) throw new Error(error.message); }
  // Keep the two latest published days corrected; full-season backfill is an explicit admin action.
  const latest = Number(seasonData.status?.latestScoringPeriod ?? 0);
  for (let period = Math.max(1, latest - 1); period <= latest; period++) {
    const day = await historyJson(source, source.season, `view=mMatchup&view=mMatchupScore&scoringPeriodId=${period}`, null);
    const rows = historyRosterRows(source, l.league_id, source.season, period, day, seasonData);
    const { error } = await supabaseAdmin.from("league_history_rosters").upsert(rows, { onConflict: "league_id,season,week,espn_team_id,player_espn_id" });
    if (error) throw new Error(error.message);
  }
  return { link: { ...l, teams, seen }, added, dropped, daysWritten };
}

export async function syncAllEspnHoops() {
  const { data } = await supabaseAdmin.from("site_settings").select("value").eq("key", KEY).maybeSingle();
  const links = ((data?.value as { links?: Link[] } | null)?.links ?? []) as Link[];
  const out: unknown[] = [];
  const next: Link[] = [];
  for (const l of links) {
    try {
      const r = await syncEspnHoopsLeague(l);
      next.push(r.link);
      out.push({ league: l.league_id, added: r.added, dropped: r.dropped, days: r.daysWritten });
    } catch (e) {
      next.push(l);
      out.push({ league: l.league_id, error: String(e) });
    }
  }
  if (links.length) await supabaseAdmin.from("site_settings").upsert({ key: KEY, value: { links: next } as never, updated_at: new Date().toISOString() });
  return out;
}
