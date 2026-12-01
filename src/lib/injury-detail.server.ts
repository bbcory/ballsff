import { pagedQuery } from "@/lib/paged-read";
import type { SportKey } from "@/lib/sports-config";
import type { StatusEntry } from "@/lib/status-board";
import { injuryByKey, matchInjury } from "@/lib/injury-library";
import { recoveryRange, similarCases, type Stint } from "@/lib/injury-cases";

async function admin() {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  return supabaseAdmin;
}

const today = () => new Date().toISOString().slice(0, 10);

/** Opens new stints for players on the report and closes stints for players who left it. */
export async function recordStints(sport: SportKey, rows: StatusEntry[]) {
  if (!rows.length) return;
  const db = await admin();
  const { data: open } = await pagedQuery(db
    .from("injury_stints")
    .select("athlete_id, started_on, worst_level")
    .eq("sport", sport)
    .is("returned_on", null), 3000);
  const openBy = new Map((open ?? []).map((o) => [o.athlete_id, o]));
  const seen = new Set<string>();
  const now = new Date().toISOString();
  const upserts = [];
  for (const r of rows) {
    if (!r.athleteId || seen.has(r.athleteId)) continue;
    seen.add(r.athleteId);
    const hit = matchInjury(r.reason, r.detail);
    const prev = openBy.get(r.athleteId);
    upserts.push({
      sport,
      athlete_id: r.athleteId,
      started_on: prev?.started_on ?? today(),
      name: r.name,
      position: r.position,
      team_code: r.teamCode,
      injury_key: hit?.key ?? null,
      region: hit?.region ?? null,
      reason: [r.reason, r.detail].filter(Boolean).join(" — ").slice(0, 300),
      worst_level: prev?.worst_level === "out" || r.level === "out" ? "out" : r.level,
      last_seen: now,
    });
  }
  for (let i = 0; i < upserts.length; i += 200) {
    await db.from("injury_stints").upsert(upserts.slice(i, i + 200), { onConflict: "sport,athlete_id,started_on" });
  }
  const gone = [...openBy.keys()].filter((id) => !seen.has(id));
  for (let i = 0; i < gone.length; i += 200) {
    await db
      .from("injury_stints")
      .update({ returned_on: today() })
      .eq("sport", sport)
      .is("returned_on", null)
      .in("athlete_id", gone.slice(i, i + 200));
  }
}

function toStint(r: Record<string, unknown>): Stint {
  return {
    sport: String(r["sport"]),
    athleteId: String(r["athlete_id"]),
    name: String(r["name"] ?? ""),
    position: String(r["position"] ?? ""),
    teamCode: String(r["team_code"] ?? ""),
    injuryKey: (r["injury_key"] as string | null) ?? null,
    region: (r["region"] as string | null) ?? null,
    startedOn: String(r["started_on"]),
    returnedOn: (r["returned_on"] as string | null) ?? null,
    worstLevel: String(r["worst_level"] ?? ""),
  };
}

export async function getInjuryDetail(sport: SportKey, athleteId: string) {
  const { getStatusBoard } = await import("@/lib/status-board.server");
  const board = await getStatusBoard(sport).catch(() => [] as StatusEntry[]);
  const row = board.find((r) => r.athleteId === athleteId) ?? null;
  if (!row) return { active: false as const };
  const entry = matchInjury(row.reason, row.detail);
  const db = await admin();
  let stints: Stint[] = [];
  if (entry) {
    const keys = [entry.key, ...(entry.related ?? [])];
    const { data } = await pagedQuery(db
      .from("injury_stints")
      .select("*")
      .eq("sport", sport)
      .or(`injury_key.in.(${keys.join(",")}),region.eq.${entry.region}`)
      .gte("started_on", new Date(Date.now() - 5 * 365 * 86_400_000).toISOString().slice(0, 10)), 3000);
    stints = (data ?? []).map((r) => toStint(r as Record<string, unknown>));
  }
  const similar = entry
    ? similarCases(stints, { athleteId, injuryKey: entry.key, region: entry.region, position: row.position })
    : [];
  const production = sport === "nfl"
    ? await nflProduction(db, similar.map((c) => c.stint)).catch(() => ({}))
    : sport === "nba" || sport === "mlb" || sport === "nhl"
      ? await dailyProduction(db, sport, similar.map((c) => c.stint)).catch(() => ({}))
      : {};
  const own = stints.find((s) => s.athleteId === athleteId && !s.returnedOn) ?? null;
  return {
    active: true as const,
    row,
    injuryKey: entry?.key ?? null,
    recovery: entry ? recoveryRange(stints, entry.key, row.position) : null,
    similar: similar.map((c) => ({ ...c, production: (production as Record<string, Production>)[`${c.stint.athleteId}|${c.stint.startedOn}`] ?? null })),
    since: own?.startedOn ?? null,
    known: Boolean(injuryByKey(entry?.key)),
  };
}

export interface Production { before: number | null; whileHurt: number | null; firstBack: number | null }

/** NFL kickoff dates, used to turn report dates into weeks. */
const KICKOFF: Record<number, string> = { 2021: "2021-09-09", 2022: "2022-09-08", 2023: "2023-09-07", 2024: "2024-09-05", 2025: "2025-09-04", 2026: "2026-09-10" };
export function nflWeekOf(date: string): { season: number; week: number } | null {
  const t = Date.parse(date);
  const y = new Date(t).getUTCMonth() < 2 ? new Date(t).getUTCFullYear() - 1 : new Date(t).getUTCFullYear();
  const k = KICKOFF[y];
  if (!k) return null;
  const week = Math.floor((t - Date.parse(k) + 2 * 86_400_000) / (7 * 86_400_000)) + 1;
  return week >= 1 && week <= 18 ? { season: y, week } : null;
}

const avg = (xs: number[]) => (xs.length ? Math.round((xs.reduce((a, b) => a + b, 0) / xs.length) * 10) / 10 : null);

/** PPR points from real weekly stats: 3 games before, games while listed, first 2 back. Missing weeks stay null. */
async function nflProduction(db: Awaited<ReturnType<typeof admin>>, stints: Stint[]) {
  const out: Record<string, Production> = {};
  if (!stints.length) return out;
  const { data: players } = await db.from("nfl_players").select("id, espn_id").in("espn_id", stints.map((s) => s.athleteId));
  const idBy = new Map((players ?? []).map((p) => [String(p.espn_id), p.id as string]));
  const ids = [...idBy.values()];
  if (!ids.length) return out;
  const { data: stats } = await db.from("player_stats").select("player_id, season, week, pts_ppr").in("player_id", ids).eq("season_type", "regular").neq("source", "live");
  for (const s of stints) {
    const pid = idBy.get(s.athleteId);
    const a = nflWeekOf(s.startedOn);
    if (!pid || !a) continue;
    const b = s.returnedOn ? nflWeekOf(s.returnedOn) : null;
    const mine = (stats ?? []).filter((r) => r.player_id === pid && r.season === a.season).sort((x, y) => x.week - y.week);
    if (!mine.length) continue;
    const pts = (r: { pts_ppr: unknown }) => Number(r.pts_ppr);
    out[`${s.athleteId}|${s.startedOn}`] = {
      before: avg(mine.filter((r) => r.week < a.week).slice(-3).map(pts)),
      whileHurt: avg(mine.filter((r) => r.week >= a.week && (!b || r.week < b.week)).map(pts)),
      firstBack: b && b.season === a.season ? avg(mine.filter((r) => r.week >= b.week).slice(0, 2).map(pts)) : null,
    };
  }
  return out;
}

/** Basketball/baseball/hockey: default fantasy points from real game logs — 5 games before, games while listed, first 3 back. */
async function dailyProduction(db: Awaited<ReturnType<typeof admin>>, sport: "nba" | "mlb" | "nhl", stints: Stint[]) {
  const out: Record<string, Production> = {};
  if (!stints.length) return out;
  const { FANTASY_SPORTS, fantasyPoints } = await import("@/lib/fantasy-sports");
  const w = FANTASY_SPORTS[sport].defaultPoints;
  const ids = [...new Set(stints.map((s) => s.athleteId))];
  const { data } = await pagedQuery(db.from("fantasy_player_games").select("player_id, game_date, stats").eq("sport", sport).in("player_id", ids), 5000);
  const by = new Map<string, { d: string; pts: number }[]>();
  for (const r of data ?? []) {
    const list = by.get(String(r.player_id)) ?? [];
    list.push({ d: String(r.game_date), pts: fantasyPoints((r.stats ?? {}) as Record<string, number>, w) });
    by.set(String(r.player_id), list);
  }
  for (const s of stints) {
    const g = (by.get(s.athleteId) ?? []).sort((a, b) => a.d.localeCompare(b.d));
    if (!g.length) continue;
    const before = g.filter((x) => x.d < s.startedOn).slice(-5).map((x) => x.pts);
    const during = g.filter((x) => x.d >= s.startedOn && (!s.returnedOn || x.d < s.returnedOn)).map((x) => x.pts);
    const back = s.returnedOn ? g.filter((x) => x.d >= s.returnedOn!).slice(0, 3).map((x) => x.pts) : [];
    if (!before.length && !during.length && !back.length) continue;
    out[`${s.athleteId}|${s.startedOn}`] = { before: avg(before), whileHurt: avg(during), firstBack: s.returnedOn ? avg(back) : null };
  }
  return out;
}
