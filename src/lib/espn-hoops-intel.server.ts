/**
 * ESPN fantasy basketball player intel, matched by ESPN athlete id (the same id
 * our fantasy_players rows use). One public request covers every rostered-level
 * player and gives what the team rosters can't:
 *   - true fantasy eligibility (PG/SG/SF/PF/C slots) → fantasy_players.positions
 *   - injury status as ESPN's fantasy game lists it → fantasy_players.injury_status
 *   - ownership (% rostered / started, ADP), ESPN's season projection per game,
 *     last 7/15/30-day averages and ESPN player-rater ranks → fantasy_players.intel
 * Nothing here invents a number: when ESPN has no split for a player it is left out.
 */
import { currentSeason } from "./daily-feeds.server";
import type { StatLine } from "./fantasy-sports";

const SLOT_POS: Record<number, string> = { 0: "PG", 1: "SG", 2: "SF", 3: "PF", 4: "C" };
const DEFAULT_POS: Record<number, string> = { 1: "PG", 2: "SG", 3: "SF", 4: "PF", 5: "C" };
/** ESPN basketball stat ids → our stat keys. */
const STAT: Record<string, number> = { pts: 0, blk: 1, stl: 2, ast: 3, reb: 6, to: 11, fgm: 13, fga: 14, ftm: 15, fta: 16, tpm: 17, min: 40 };
const GP = 42;
const INJURY: Record<string, string | null> = {
  ACTIVE: null,
  OUT: "Out",
  DAY_TO_DAY: "Day-to-day",
  DOUBTFUL: "Doubtful",
  QUESTIONABLE: "Questionable",
  PROBABLE: "Probable",
  SUSPENSION: "Suspended",
  INJURY_RESERVE: "Out",
};

export interface HoopsIntel {
  /** % of ESPN leagues where he is rostered / started. */
  owned: number | null;
  started: number | null;
  adp: number | null;
  /** ESPN's season projection, per game. */
  proj: StatLine | null;
  /** ESPN's projected games for the season. */
  projGp: number | null;
  /** Season to date, per game, with games played. */
  season: { avg: StatLine; gp: number } | null;
  last7: { avg: StatLine; gp: number } | null;
  last15: { avg: StatLine; gp: number } | null;
  last30: { avg: StatLine; gp: number } | null;
  /** ESPN player rater: overall and position rank for the season and last 30 days. */
  rater: { rank: number | null; posRank: number | null; rank30: number | null; posRank30: number | null } | null;
  /** ESPN draft rank (standard). */
  draftRank: number | null;
  /** ESPN's own default position (the one it lists him at). */
  primary: string | null;
  injuryNote: string | null;
}

const num = (v: unknown) => (typeof v === "number" && Number.isFinite(v) ? v : null);

function line(avgStats: Record<string, unknown> | undefined): StatLine | null {
  if (!avgStats) return null;
  const out: StatLine = {};
  for (const [k, id] of Object.entries(STAT)) {
    const v = num(avgStats[String(id)]);
    if (v !== null) out[k] = Math.round(v * 100) / 100;
  }
  return Object.keys(out).length ? out : null;
}

function split(stats: any[], source: number, type: number, season: number): { avg: StatLine; gp: number } | null {
  const s = stats.find((x) => num(x?.statSourceId) === source && num(x?.statSplitTypeId) === type && num(x?.seasonId) === season);
  if (!s) return null;
  const gp = num(s.stats?.[String(GP)]) ?? 0;
  const avg = line(s.averageStats);
  if (!avg || (source === 0 && gp <= 0)) return null;
  return { avg, gp: Math.round(gp) };
}

export function parseIntel(entry: any, season: number): { id: string; positions: string[]; injury: string | null; intel: HoopsIntel } | null {
  const p = entry?.player ?? entry;
  const id = p?.id != null ? String(p.id) : "";
  if (!id) return null;
  const slots: number[] = Array.isArray(p.eligibleSlots) ? p.eligibleSlots : [];
  const positions = [...new Set(slots.map((s) => SLOT_POS[s]).filter((x): x is string => Boolean(x)))];
  const order = ["PG", "SG", "SF", "PF", "C"];
  positions.sort((a, b) => order.indexOf(a) - order.indexOf(b));
  const stats: any[] = Array.isArray(p.stats) ? p.stats : [];
  const projSplit = stats.find((x) => num(x?.statSourceId) === 1 && num(x?.statSplitTypeId) === 0 && num(x?.seasonId) === season);
  const ratings = entry?.ratings ?? {};
  const r0 = ratings?.["0"], r3 = ratings?.["3"];
  const status = typeof p.injuryStatus === "string" ? p.injuryStatus.toUpperCase() : "ACTIVE";
  const injury = status in INJURY ? INJURY[status]! : p.injured ? "Out" : null;
  const own = p.ownership ?? {};
  return {
    id,
    positions,
    injury,
    intel: {
      owned: num(own.percentOwned) !== null ? Math.round(own.percentOwned * 10) / 10 : null,
      started: num(own.percentStarted) !== null ? Math.round(own.percentStarted * 10) / 10 : null,
      adp: num(own.averageDraftPosition) !== null && own.averageDraftPosition > 0 ? Math.round(own.averageDraftPosition * 10) / 10 : null,
      proj: projSplit ? line(projSplit.averageStats) : null,
      projGp: projSplit ? num(projSplit.stats?.[String(GP)]) : null,
      season: split(stats, 0, 0, season),
      last7: split(stats, 0, 1, season),
      last15: split(stats, 0, 2, season),
      last30: split(stats, 0, 3, season),
      rater: r0 || r3 ? { rank: num(r0?.totalRanking), posRank: num(r0?.positionalRanking), rank30: num(r3?.totalRanking), posRank30: num(r3?.positionalRanking) } : null,
      draftRank: num(p.draftRanksByRankType?.STANDARD?.rank),
      primary: DEFAULT_POS[num(p.defaultPositionId) ?? 0] ?? null,
      injuryNote: null,
    },
  };
}

/** Pull ESPN's fantasy player list for the current basketball season. */
export async function fetchHoopsIntel(season = currentSeason("nba")) {
  const url = `https://lm-api-reads.fantasy.espn.com/apis/v3/games/fba/seasons/${season}/segments/0/leaguedefaults/3?view=kona_player_info`;
  const filter = {
    players: {
      limit: 1200,
      sortPercOwned: { sortPriority: 1, sortAsc: false },
      filterStatsForSplitTypeIds: { value: [0, 1, 2, 3] },
      filterStatsForSourceIds: { value: [0, 1] },
    },
  };
  const res = await fetch(url, {
    headers: { accept: "application/json", "user-agent": "Mozilla/5.0", "x-fantasy-filter": JSON.stringify(filter) },
    signal: AbortSignal.timeout(40_000),
  });
  if (!res.ok) throw new Error(`ESPN fantasy ${res.status}`);
  const json = (await res.json()) as { players?: any[] };
  const rows = (json.players ?? []).map((e) => parseIntel(e, season)).filter((x): x is NonNullable<typeof x> => Boolean(x));
  return { season, rows };
}

/**
 * Write intel into fantasy_players. Positions and injury status come from
 * ESPN's fantasy game from now on; the nightly roster sync leaves them alone
 * for players refreshed here within the last 3 days. Runs every 20 minutes:
 * a row is written only when its injury or positions changed, or its intel is
 * over 2 hours old. Injury changes go to hoops-alerts (owner alerts, late scratches).
 */
export async function syncHoopsIntel() {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const conn = supabaseAdmin as any;
  const { season, rows } = await fetchHoopsIntel();
  if (rows.length < 200) throw new Error(`ESPN fantasy returned only ${rows.length} players`);
  const existing: { id: string; full_name: string; team_code: string | null; injury_status: string | null; positions: string[] | null; intel_at: string | null }[] = [];
  for (let from = 0; from < 10000; from += 1000) {
    const { data } = await conn.from("fantasy_players").select("id, full_name, team_code, injury_status, positions, intel_at").eq("sport", "nba").range(from, from + 999);
    existing.push(...(data ?? []));
    if (!data || data.length < 1000) break;
  }
  const known = new Map(existing.map((r) => [r.id, r]));
  const now = new Date().toISOString();
  const stale = Date.now() - 2 * 3600_000;
  const changes: import("./hoops-alerts.server").InjuryChange[] = [];
  let updated = 0;
  const todo = rows.filter((r) => {
    const old = known.get(r.id);
    if (!old) return false;
    const injuryChanged = (old.injury_status ?? null) !== (r.injury ?? null);
    const posChanged = r.positions.length > 0 && (old.positions ?? []).join("/") !== r.positions.join("/");
    // Only after the first sync: before it, every "change" is the old roster-feed tag.
    if (injuryChanged && old.intel_at) changes.push({ id: r.id, name: old.full_name, team: old.team_code, from: old.injury_status, to: r.injury });
    return injuryChanged || posChanged || !old.intel_at || Date.parse(old.intel_at) < stale;
  });
  for (let i = 0; i < todo.length; i += 25) {
    await Promise.all(
      todo.slice(i, i + 25).map(async (r) => {
        const patch: Record<string, unknown> = { intel: r.intel, intel_at: now, injury_status: r.injury };
        if (r.positions.length) patch["positions"] = r.positions;
        const { error } = await conn.from("fantasy_players").update(patch).eq("sport", "nba").eq("id", r.id);
        if (!error) updated += 1;
      }),
    );
  }
  const alerts = changes.length ? await (await import("./hoops-alerts.server")).sendInjuryAlerts(changes).catch((e) => ({ error: String(e) })) : null;
  return { season, players: rows.length, updated, injuryChanges: changes.length, alerts };
}
