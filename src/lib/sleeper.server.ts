/**
 * Sleeper NFL feed — READ ONLY.
 *
 * Sleeper is never the league host. We cache its public NFL data into our own
 * tables and every screen reads our tables, never Sleeper directly.
 */

const BASE = "https://api.sleeper.app/v1";
const PLAYER_SYNC_KEY = "nfl_players_sync";

export const FANTASY_POSITIONS = ["QB", "RB", "WR", "TE", "K", "DEF"] as const;

async function getJson<T>(path: string): Promise<T> {
  // The full player list is several MB, so Sleeper gets a longer timeout.
  const res = await fetchWithTimeout(`${BASE}${path}`, { headers: { accept: "application/json" }, timeoutMs: 30_000 });
  if (!res.ok) throw new Error(`Sleeper ${path} failed (${res.status})`);
  return (await res.json()) as T;
}

function normalizeName(name: string) {
  return name
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9 ]/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

export interface NflStateRow {
  season: number;
  week: number;
  seasonType: string;
  pulledAt: string;
}

async function admin() {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  return supabaseAdmin;
}

/** Cache /state/nfl. Cheap call; refreshed every 15 minutes in season. */
export async function syncNflState(maxAgeMs = 15 * 60 * 1000): Promise<NflStateRow> {
  const db = await admin();
  const { data: existing } = await db.from("nfl_state").select("*").eq("sport", "nfl").maybeSingle();
  if (existing && Date.now() - new Date(existing.pulled_at).getTime() < maxAgeMs) {
    return { season: existing.season, week: existing.week, seasonType: existing.season_type, pulledAt: existing.pulled_at };
  }

  try {
    const raw = await getJson<{ season: string; week: number; season_type: string; display_week?: number }>("/state/nfl");
    const row = {
      sport: "nfl",
      season: Number(raw.season),
      week: Math.max(1, raw.display_week ?? raw.week ?? 1),
      season_type: raw.season_type ?? "regular",
      raw_json: raw as never,
      pulled_at: new Date().toISOString(),
    };
    await db.from("nfl_state").upsert(row, { onConflict: "sport" });
    return { season: row.season, week: row.week, seasonType: row.season_type, pulledAt: row.pulled_at };
  } catch {
    if (existing) {
      return { season: existing.season, week: existing.week, seasonType: existing.season_type, pulledAt: existing.pulled_at };
    }
    throw new Error("NFL state is unavailable and nothing is cached yet.");
  }
}

interface SleeperPlayer {
  player_id: string;
  full_name?: string;
  first_name?: string;
  last_name?: string;
  position?: string | null;
  fantasy_positions?: string[] | null;
  team?: string | null;
  status?: string | null;
  injury_status?: string | null;
  injury_body_part?: string | null;
  number?: number | null;
  years_exp?: number | null;
  age?: number | null;
  search_rank?: number | null;
  active?: boolean;
  espn_id?: string | number | null;
}

export { resolveInjuryStatus } from "./injury-status";
import { resolveInjuryStatus } from "./injury-status";
import { fetchWithTimeout } from "./http-timeout.server";

export interface PlayerSyncResult {
  synced: number;
  skipped: boolean;
  lastUpdated: string | null;
  error?: string;
}

/**
 * Cache /players/nfl. Called at most once per 24h unless the commissioner
 * forces a refresh. Only fantasy-relevant positions are stored.
 */
export async function syncNflPlayers(force = false): Promise<PlayerSyncResult> {
  const db = await admin();
  const { data: newest } = await db
    .from("nfl_players")
    .select("updated_at")
    .order("updated_at", { ascending: false })
    .limit(1)
    .maybeSingle();

  // Freshness comes from our own sync marker. The newest updated_at is bumped by
  // rank refreshes and injury-report writes too, which used to stop this sync from
  // ever running — so Sleeper's statuses went stale for weeks.
  const { data: marker } = await db.from("site_settings").select("value").eq("key", PLAYER_SYNC_KEY).maybeSingle();
  const lastUpdated = ((marker?.value as { at?: string } | null)?.at ?? newest?.updated_at) || null;
  const fresh = marker?.value && lastUpdated && Date.now() - new Date(lastUpdated).getTime() < 3 * 60 * 60 * 1000;
  if (fresh && !force) return { synced: 0, skipped: true, lastUpdated };

  // Statuses and teams before the sync, so a change (injury or trade) can trigger a projection rebuild.
  const before = new Map<string, string>();
  for (let from = 0; ; from += 1000) {
    const { data } = await db.from("nfl_players").select("external_id, injury_status, nfl_team").eq("external_source", "sleeper").eq("is_fantasy", true).range(from, from + 999);
    for (const r of data ?? []) before.set(r.external_id, `${r.injury_status ?? ""}|${r.nfl_team ?? ""}`);
    if ((data ?? []).length < 1000) break;
  }

  let raw: Record<string, SleeperPlayer>;
  try {
    raw = await getJson<Record<string, SleeperPlayer>>("/players/nfl");
  } catch (err) {
    return { synced: 0, skipped: true, lastUpdated, error: err instanceof Error ? err.message : "Sleeper is unreachable" };
  }

  const now = new Date().toISOString();
  const rows: Array<Record<string, unknown>> = [];
  // Injury desk: a player the site admin has called this week keeps that status through the sync.
  const called = await import("./injury-calls.server").then((m) => m.activeCallsByExternalId()).catch(() => new Map<string, string>());

  for (const p of Object.values(raw)) {
    // Two-way players (e.g. Travis Hunter, listed "DB" with fantasy_positions
    // [DB, WR]) take their first fantasy-eligible position instead of being dropped.
    const isFantasy = (x: string) => FANTASY_POSITIONS.includes(x as (typeof FANTASY_POSITIONS)[number]);
    const listed = (p.position || "").toUpperCase();
    const pos = isFantasy(listed)
      ? listed
      : ((p.fantasy_positions ?? []).map((x) => (x ?? "").toUpperCase()).find(isFantasy) ?? "");
    if (!pos) continue;
    const name = p.full_name || `${p.first_name ?? ""} ${p.last_name ?? ""}`.trim();
    if (!name) continue;

    rows.push({
      external_source: "sleeper",
      external_id: String(p.player_id),
      full_name: name,
      first_name: p.first_name ?? "",
      last_name: p.last_name ?? "",
      search_name: normalizeName(name),
      position: pos,
      nfl_team: (p.team ?? "FA").toUpperCase(),
      status: p.status ?? "",
      injury_status: called.has(String(p.player_id)) ? called.get(String(p.player_id))! : resolveInjuryStatus(p),
      headshot_url: pos === "DEF" ? null : `https://sleepercdn.com/content/nfl/players/${p.player_id}.jpg`,
      number: p.number ?? null,
      years_exp: p.years_exp ?? null,
      age: p.age ?? null,
      search_rank: p.search_rank ?? null,
      is_active: p.active !== false,
      is_fantasy: true,
      ...(p.espn_id != null ? { espn_id: String(p.espn_id) } : {}),
      updated_at: now,
    });
  }

  for (let i = 0; i < rows.length; i += 500) {
    const { error } = await db
      .from("nfl_players")
      .upsert(rows.slice(i, i + 500) as never, { onConflict: "external_source,external_id", defaultToNull: false });
    if (error) throw new Error(error.message);
  }
  await db.from("site_settings").upsert({ key: PLAYER_SYNC_KEY, value: { at: now }, updated_at: now }, { onConflict: "key" });

  // ESPN's official injury report is fresher than Sleeper on game days: put its
  // current designations back on top of what Sleeper just wrote.
  const { reapplyInjuryReport } = await import("./news.server");
  await reapplyInjuryReport().catch(() => 0);

  const changed = rows.some((r) => before.has(String(r["external_id"])) && before.get(String(r["external_id"])) !== `${r["injury_status"] ?? ""}|${r["nfl_team"] ?? ""}`);
  if (changed) {
    try {
      const { currentWeek } = await import("./lineup.server");
      const { rebuildProjections } = await import("./projection.server");
      const { season, week } = await currentWeek();
      await rebuildProjections(season, week);
    } catch {
      // Statuses are saved either way; the scheduled rebuild picks them up.
    }
  }

  return { synced: rows.length, skipped: false, lastUpdated: now };
}

interface SeasonProjRow {
  player_id: string;
  stats?: Record<string, number> | null;
}

/**
 * Redraft PPR ranking, value over replacement. A QB's raw points beat every
 * skill player, so ranking on points alone floats QBs to the top. Instead each
 * player is measured against the last startable player at his own position in a
 * 10-team, 1QB, full-PPR league. Refreshed at most once every 12 hours.
 */
const REPLACEMENT_SLOT: Record<string, number> = { QB: 10, RB: 25, WR: 30, TE: 10, K: 10, DEF: 10 };


export async function syncSeasonRanks(season: number, force = false) {
  const db = await admin();
  const { data: anyRanked } = await db
    .from("nfl_players")
    .select("updated_at")
    .not("ppr_rank", "is", null)
    .order("updated_at", { ascending: false })
    .limit(1)
    .maybeSingle();

  if (!force && anyRanked && Date.now() - new Date(anyRanked.updated_at).getTime() < 12 * 60 * 60 * 1000) {
    return { ranked: 0, skipped: true };
  }

  // Paginate: PostgREST caps a plain select at 1000 rows.
  const idMap = new Map<string, string>();
  for (let from = 0; ; from += 1000) {
    const { data } = await db
      .from("nfl_players")
      .select("id, external_id")
      .eq("external_source", "sleeper")
      .range(from, from + 999);
    if (!data || data.length === 0) break;
    for (const r of data) idMap.set(r.external_id, r.id);
    if (data.length < 1000) break;
  }

  const scored: Array<{ id: string; proj: number; adp: number | null; value: number }> = [];

  // One request per position: the combined multi-position query returns a
  // truncated list.
  for (const pos of FANTASY_POSITIONS) {
    let raw: SeasonProjRow[];
    try {
      const res = await fetchWithTimeout(
        `https://api.sleeper.com/projections/nfl/${season}?season_type=regular&order_by=ppr&position[]=${pos}`,
        { headers: { accept: "application/json" } },
      );
      if (!res.ok) throw new Error(String(res.status));
      raw = (await res.json()) as SeasonProjRow[];
    } catch {
      continue;
    }

    const group = raw.flatMap((row) => {
      const ourId = idMap.get(String(row.player_id));
      if (!ourId) return [];
      const s = row.stats ?? {};
      const adpRaw = Number(s["adp_ppr"] ?? 999);
      return [
        {
          id: ourId,
          proj: Number(s["pts_ppr"] ?? 0),
          adp: adpRaw > 0 && adpRaw < 999 ? adpRaw : null,
        },
      ];
    });

    group.sort((a, b) => b.proj - a.proj);
    const slot = REPLACEMENT_SLOT[pos] ?? 12;
    const replacement = group[Math.min(slot, group.length) - 1]?.proj ?? 0;
    for (const g of group) scored.push({ ...g, value: g.proj - replacement });
  }

  scored.sort((a, b) => b.value - a.value || b.proj - a.proj);

  const rows = scored.map((r, i) => ({ id: r.id, ppr_rank: i + 1, proj_ppr: r.proj, adp_ppr: r.adp }));

  for (let i = 0; i < rows.length; i += 800) {
    const { error } = await db.rpc("apply_ppr_ranks", { _rows: rows.slice(i, i + 800) as never });
    if (error) throw new Error(error.message);
  }
  return { ranked: rows.length, skipped: false };
}

type StatMap = Record<string, Record<string, number>>;

/** Cache one week of actual stats. */
/**
 * Sleeper path for a week. Weeks 19–22 are the postseason (playoff-league.ts) and read
 * Sleeper's post weeks 1–4; they're still saved under the app's week number with
 * season_type "regular", so every week-keyed reader works unchanged.
 */
async function weekPath(kind: "stats" | "projections", season: number, week: number) {
  const { isPlayoffWeek, sleeperPostWeek } = await import("./playoff-league");
  return isPlayoffWeek(week) ? `/${kind}/nfl/post/${season}/${sleeperPostWeek(week)}` : `/${kind}/nfl/regular/${season}/${week}`;
}

export async function syncWeekStats(season: number, week: number) {
  const db = await admin();
  let raw: StatMap;
  try {
    raw = await getJson<StatMap>(await weekPath("stats", season, week));
  } catch {
    return { synced: 0, error: "Sleeper stats unavailable" };
  }
  return { synced: await writeGrain(db, raw, season, week, "player_stats"), error: null };
}

/** Cache one week of projections. Non-fatal when missing. */
export async function syncWeekProjections(season: number, week: number) {
  const db = await admin();
  let raw: StatMap;
  try {
    raw = await getJson<StatMap>(await weekPath("projections", season, week));
  } catch {
    return { synced: 0, error: "Sleeper projections unavailable" };
  }
  const moved: string[] = [];
  const synced = await writeGrain(db, raw, season, week, "player_projections", moved);
  return { synced, moved: moved.length, error: null };
}

/** A weekly projection moving this many PPR points is news (a new starter, a ruled-out teammate): our numbers rebuild. */
export const PROJECTION_MOVE = 3;

/** Compare every stat: unchanged PPR can still hide custom-scoring corrections. */
export function statFingerprint(stats: Record<string, number>) {
  return JSON.stringify(Object.entries(stats).sort(([a], [b]) => a.localeCompare(b)));
}

async function writeGrain(
  db: Awaited<ReturnType<typeof admin>>,
  raw: StatMap,
  season: number,
  week: number,
  table: "player_stats" | "player_projections",
  /** Filled with players whose projection moved by PROJECTION_MOVE points or more (projections only). */
  moved?: string[],
) {
  const ids = Object.keys(raw);
  if (ids.length === 0) return 0;

  const idMap = new Map<string, string>();
  for (let i = 0; i < ids.length; i += 800) {
    const { data } = await db
      .from("nfl_players")
      .select("id, external_id")
      .in("external_id", ids.slice(i, i + 800));
    for (const r of data ?? []) idMap.set(r.external_id, r.id);
  }

  const isProj = table === "player_projections";

  // Fingerprint of what we already have for this week, so we only write rows
  // that actually changed. Re-writing thousands of identical rows on every
  // refresh was the single heaviest thing hitting the database.
  const pointsColumn = isProj ? "proj_ppr" : "pts_ppr";
  const existing = new Map<string, string>();
  const existingPoints = new Map<string, number>();
  // Read in pages (Dec 12, 2026 audit): one read returns at most 1,000 rows and a week has several
  // thousand, so everyone past the first thousand looked "new" and was written again on every run.
  const current: Array<Record<string, unknown>> = [];
  for (let page = 0; page < 20; page += 1) {
    const { data, error } = (await db
      .from(table)
      .select(`player_id, stats_json, ${pointsColumn}${isProj ? "" : ", source, updated_at"}`)
      .eq("season", season)
      .eq("week", week)
      .eq("season_type", "regular")
      .order("player_id")
      .range(page * 1000, page * 1000 + 999)) as unknown as { data: Array<Record<string, unknown>> | null; error: { message: string } | null };
    // A failed read falls back to the old behaviour (write everything) so a stat sync is never skipped.
    if (error) { current.length = 0; break; }
    current.push(...(data ?? []));
    if ((data ?? []).length < 1000) break;
  }
  // Live box-score rows written in the last 10 minutes are fresher than this
  // feed; leave them until their game has been quiet for a while.
  const freshLive = new Set<string>();
  for (const r of current) {
    if (r["source"] === "live" && Date.now() - new Date(String(r["updated_at"])).getTime() < 10 * 60_000) {
      freshLive.add(String(r["player_id"]));
    }
    // Only an official row can be "already up to date"; a live row with the same
    // points must still be replaced so the final stat line and source land.
    if (isProj || r["source"] !== "live") existing.set(String(r["player_id"]), statFingerprint((r["stats_json"] ?? {}) as Record<string, number>));
    if (isProj) existingPoints.set(String(r["player_id"]), Number(r[pointsColumn] ?? 0));
  }

  const now = new Date().toISOString();
  const rows = ids.flatMap((extId) => {
    const ourId = idMap.get(extId);
    if (!ourId || freshLive.has(ourId)) return [];
    const s = raw[extId] ?? {};
    if (existing.has(ourId) && existing.get(ourId) === statFingerprint(s)) return [];
    if (isProj && moved && existing.has(ourId) && Math.abs(Number(s["pts_ppr"] ?? 0) - (existingPoints.get(ourId) ?? 0)) >= PROJECTION_MOVE) moved.push(ourId);
    const base = {
      player_id: ourId,
      season,
      week,
      season_type: "regular",
      stats_json: s as never,
      updated_at: now,
    };
    return [
      isProj
        ? { ...base, proj_std: s["pts_std"] ?? 0, proj_half_ppr: s["pts_half_ppr"] ?? 0, proj_ppr: s["pts_ppr"] ?? 0 }
        : { ...base, source: "official", pts_std: s["pts_std"] ?? 0, pts_half_ppr: s["pts_half_ppr"] ?? 0, pts_ppr: s["pts_ppr"] ?? 0 },
    ];
  });

  for (let i = 0; i < rows.length; i += 500) {
    const { error } = await db.from(table).upsert(rows.slice(i, i + 500) as never, { onConflict: "player_id,season,week,season_type" });
    if (error) throw new Error(error.message);
  }
  return rows.length;
}
