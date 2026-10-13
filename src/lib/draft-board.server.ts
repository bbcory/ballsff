/**
 * Enriched draft board: everything the draft room's player cards show —
 * headshot, rank, feed ADP, projection in this league's scoring, value over
 * replacement, tier, bye week, last-3-game form, and the rookie class label.
 *
 * The expensive lookups (scoring values, bye map, form, ADP) are cached so the
 * room can poll without re-deriving the league on every tick.
 */
import { getAvailableBoard, getLeagueSettings } from "./engine.server";
import { loadPlayerValues, normalizeGroup } from "./player-value.server";
import type { LeagueSettings } from "./league-settings";

async function db() {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  return supabaseAdmin;
}

export interface DraftBoardPlayer {
  id: string;
  name: string;
  position: string;
  nflTeam: string;
  injury: string;
  headshot: string | null;
  rank: number;
  /** Feed ADP (average pick). Higher = usually drafted later. */
  adp: number | null;
  /** Projected points per game in this league's scoring. */
  proj: number;
  /** Projected points above a replacement-level player at the position. */
  vor: number;
  /** 1 = elite … 4 = depth. */
  tier: number;
  tierLabel: string;
  bye: number | null;
  /** Last up-to-3 fantasy scores, oldest first. */
  form: number[];
  /** Rookie class tier, e.g. "Round 1" — only on rookie boards. */
  rookieLabel: string | null;
}

export const TIER_LABELS = ["Elite", "Strong", "Starter", "Depth"] as const;

interface CacheEntry {
  expires: number;
  value: unknown;
}

const cache = new Map<string, CacheEntry>();

async function cached<T>(key: string, ttlMs: number, build: () => Promise<T>): Promise<T> {
  const hit = cache.get(key);
  if (hit && hit.expires > Date.now()) return hit.value as T;
  const value = await build();
  cache.set(key, { value, expires: Date.now() + ttlMs });
  return value;
}

/** Week each NFL team sits out — read off the season schedule. */
function byeWeeks(season: number) {
  return cached(`bye:${season}`, 6 * 60 * 60 * 1000, async () => {
    const conn = await db();
    const { data: games } = await conn
      .from("nfl_games")
      .select("week, home_team, away_team")
      .eq("season", season)
      .order("week");
    const played = new Map<string, Set<number>>();
    for (const g of games ?? []) {
      const week = Number(g.week);
      if (!Number.isFinite(week) || week < 1 || week > 18) continue;
      for (const team of [g.home_team, g.away_team]) {
        if (!team) continue;
        if (!played.has(team)) played.set(team, new Set());
        played.get(team)!.add(week);
      }
    }
    const bye = new Map<string, number>();
    for (const [team, weeks] of played) {
      const last = Math.max(...weeks);
      for (let w = 5; w <= 15; w++) {
        // Only trust a gap the schedule actually covers — a partially loaded
        // season would otherwise report week 5 as everyone's bye.
        if (w >= last) break;
        if (!weeks.has(w)) {
          bye.set(team, w);
          break;
        }
      }
    }
    return bye;
  });
}

/** adp_ppr / proj_ppr per player id. */
function playerExtras(ids: string[]) {
  return cached("extras", 10 * 60 * 1000, async () => {
    const conn = await db();
    const out = new Map<string, { adp: number | null; proj: number | null }>();
    for (let i = 0; i < ids.length; i += 200) {
      const chunk = ids.slice(i, i + 200);
      const { data } = await conn.from("nfl_players").select("id, adp_ppr, proj_ppr").in("id", chunk);
      for (const p of data ?? []) {
        out.set(p.id, { adp: p.adp_ppr ?? null, proj: p.proj_ppr ?? null });
      }
    }
    return out;
  });
}

/** Fantasy points for the three most recent completed weeks, per player. */
function recentForm(season: number, currentWeek: number, ids: string[]) {
  return cached(`form:${season}:${currentWeek}`, 5 * 60 * 1000, async () => {
    const out = new Map<string, number[]>();
    if (ids.length === 0 || currentWeek < 1) return out;
    const conn = await db();
    const { data } = await conn
      .from("player_stats")
      .select("player_id, week, pts_ppr")
      .eq("season", season)
      .lte("week", currentWeek).neq("source", "live")
      .in("player_id", ids.slice(0, 400))
      .order("week", { ascending: false });
    for (const row of data ?? []) {
      const pts = Number((row as { pts_ppr?: number | null }).pts_ppr);
      if (!Number.isFinite(pts)) continue;
      const list = out.get(row.player_id) ?? [];
      if (list.length < 3) list.push(pts);
      out.set(row.player_id, list);
    }
    for (const list of out.values()) list.reverse();
    return out;
  });
}

function currentWeek() {
  return cached("nfl-state", 60_000, async () => {
    const conn = await db();
    const { data } = await conn.from("nfl_state").select("season, week").eq("sport", "nfl").maybeSingle();
    return {
      season: Number(data?.season ?? new Date().getFullYear()),
      week: Math.max(1, Number(data?.week ?? 1)),
    };
  });
}

/** Starting slots per position, counting a share of FLEX. */
function startersByPosition(settings: LeagueSettings): Record<string, number> {
  const out: Record<string, number> = {};
  let flex = 0;
  for (const s of settings.slots ?? []) {
    const slot = String(s.slot ?? "").toUpperCase();
    if (slot === "FLEX" || slot === "W/R/T" || slot === "W/T") flex += s.count ?? 0;
    else if (slot === "BENCH" || slot === "BN" || slot === "IR") continue;
    else out[normalizeGroup(slot)] = (out[normalizeGroup(slot)] ?? 0) + (s.count ?? 0);
  }
  for (const pos of ["RB", "WR", "TE"]) out[pos] = (out[pos] ?? 0) + flex / 3;
  return out;
}

const ROOKIE_TIER_RANK: Record<string, number> = { Elite: 1, "Round 1": 1, "Round 2": 2, "Round 3": 3, Depth: 4 };

/**
 * Enriched board for mock drafts: the league's custom player_rankings list
 * (rostered players stay on a mock board), matched against nfl_players for
 * headshots, ADP, projections, injuries and recent form.
 */
export async function getEnrichedCustomBoard(leagueId: string, limit = 500): Promise<DraftBoardPlayer[]> {
  const [settings, state] = await Promise.all([getLeagueSettings(leagueId), currentWeek()]);
  const conn = await db();
  const { data: ranks } = await conn
    .from("player_rankings")
    .select("id, rank, name, position, nfl_team")
    .order("rank")
    .limit(limit);
  if (!ranks || ranks.length === 0) return [];

  // Ranking rows are commissioner-pasted and often abbreviated ("J. Gibbs -",
  // sometimes with a trailing injury dash). Match by surname so abbreviated
  // rows still find the real player (headshot, ADP, projection, injury).
  const cleanName = (n: string) =>
    n
      .replace(/[-–—\s]+$/, "")
      .replace(/\s*\((Q|D|O|IR|PUP|SUS|OUT|DOUBTFUL|QUESTIONABLE)\)\s*$/i, "")
      .trim();
  const nameKey = (n: string) => cleanName(n).toLowerCase();
  const surnameRaw = (n: string) => {
    const parts = cleanName(n).split(/\s+/).filter(Boolean);
    return parts[parts.length - 1] ?? "";
  };
  const surnameOf = (n: string) => surnameRaw(n).toLowerCase();
  type NflRow = { id: string; full_name: string; position: string | null; headshot_url: string | null; adp_ppr: number | null; proj_ppr: number | null; injury_status: string | null };
  const matched: NflRow[] = [];
  // last_name is stored with real casing, so query with the original casing
  // (and a couple of variants) rather than the lowercased map key.
  const variants = new Set<string>();
  for (const r of ranks) {
    const s = surnameRaw(r.name);
    if (s.length < 2) continue;
    variants.add(s);
    variants.add(s.toLowerCase());
    variants.add(s.charAt(0).toUpperCase() + s.slice(1).toLowerCase());
  }
  const surnames = Array.from(variants);
  for (let i = 0; i < surnames.length; i += 120) {
    const chunk = surnames.slice(i, i + 120);
    if (chunk.length === 0) continue;
    const { data } = await conn
      .from("nfl_players")
      .select("id, full_name, position, headshot_url, adp_ppr, proj_ppr, injury_status")
      .in("last_name", chunk);
    for (const p of data ?? []) matched.push(p as unknown as NflRow);
  }
  const bySurname = new Map<string, NflRow[]>();
  for (const p of matched) {
    const k = surnameOf(p.full_name);
    const list = bySurname.get(k);
    if (list) list.push(p);
    else bySurname.set(k, [p]);
  }

  const ids = matched.map((p) => p.id);
  const [values, extras, form, bye] = await Promise.all([
    cached(`values:${leagueId}`, 5 * 60 * 1000, () => loadPlayerValues(settings)),
    playerExtras(ids),
    recentForm(state.season, state.week, ids),
    byeWeeks(state.season),
  ]);
  const starters = startersByPosition(settings);
  const weeksLeft = values.context.weeksLeft || 1;

  return ranks.map((r) => {
    const pos = normalizeGroup(r.position);
    // Exact full-name match first, then abbreviated "F. Last" match with the
    // same position group, so "J. Gibbs" resolves to Jahmyr Gibbs (RB).
    const candidates = (bySurname.get(surnameOf(r.name)) ?? [])
      .slice()
      .sort((a, b) => (b.proj_ppr ?? 0) - (a.proj_ppr ?? 0));
    const wanted = nameKey(r.name);
    const nfl =
      candidates.find((c) => nameKey(c.full_name) === wanted) ??
      candidates.find(
        (c) =>
          normalizeGroup(c.position ?? "") === pos &&
          nameKey(c.full_name).split(/\s+/)[0]?.[0] === wanted.split(/\s+/)[0]?.[0],
      ) ??
      null;
    const extra = nfl ? extras.get(nfl.id) : undefined;
    const ros = nfl ? values.ros.get(nfl.id) ?? 0 : 0;
    const perGame = extra?.proj != null && extra.proj > 0 ? extra.proj / 17 : ros / weeksLeft;
    const replacement = values.pool[pos]?.[Math.max(0, Math.round(starters[pos] ?? 1))] ?? 0;
    const vor = Math.max(0, ros - replacement);
    const team = (r.nfl_team ?? "").toUpperCase();

    const pool = values.pool[pos] ?? [];
    const idx = ros > 0 ? pool.findIndex((v) => v <= ros && v > 0) : -1;
    const depthRank = idx === -1 ? pool.length : idx;
    const tier = depthRank < 6 ? 1 : depthRank < 15 ? 2 : depthRank < 30 ? 3 : 4;

    return {
      id: r.id,
      name: nfl?.full_name ?? cleanName(r.name),
      position: pos,
      nflTeam: team,
      injury: nfl?.injury_status ?? "",
      headshot: nfl?.headshot_url ?? null,
      rank: r.rank,
      adp: extra?.adp ?? null,
      proj: Math.round(perGame * 10) / 10,
      vor: Math.round(vor * 10) / 10,
      tier,
      tierLabel: TIER_LABELS[tier - 1] ?? "Depth",
      bye: bye.get(team) ?? null,
      form: nfl ? form.get(nfl.id) ?? [] : [],
      rookieLabel: null,
    } satisfies DraftBoardPlayer;
  });
}

export async function getEnrichedBoard(leagueId: string, limit = 400): Promise<DraftBoardPlayer[]> {
  const [settings, state] = await Promise.all([getLeagueSettings(leagueId), currentWeek()]);
  const base = (await getAvailableBoard(leagueId, limit)) as Array<{
    id: string;
    name: string;
    position: string;
    nflTeam: string | null;
    injury: string;
    headshot: string | null;
    rank: number;
    tier?: string;
  }>;
  if (base.length === 0) return [];

  const isRookieBoard = base.some((p) => typeof p.tier === "string" && p.tier !== "");
  // Dynasty startups rank by long-term value (age + situation), not this season alone.
  if (!isRookieBoard) {
    const { isDynastyLeague, nflDynastyBoard } = await import("./dynasty-rank.server");
    if (await isDynastyLeague(leagueId)) {
      const sf = settings.slots.some((s: { slot: string; count: number }) => s.slot === "SUPERFLEX" && s.count > 0);
      const dyn = new Map((await nflDynastyBoard({ superflex: sf })).map((r) => [r.id, r.dynastyRank]));
      base.sort((a, b) => (dyn.get(a.id) ?? 9000 + a.rank) - (dyn.get(b.id) ?? 9000 + b.rank));
      base.forEach((p, i) => (p.rank = i + 1));
    }
  }
  const ids = base.map((p) => p.id);

  const [values, extras, form, bye] = await Promise.all([
    cached(`values:${leagueId}`, 5 * 60 * 1000, () => loadPlayerValues(settings)),
    playerExtras(ids),
    recentForm(state.season, state.week, ids),
    byeWeeks(state.season),
  ]);

  const starters = startersByPosition(settings);
  const weeksLeft = values.context.weeksLeft || 1;

  return base.map((p) => {
    const pos = normalizeGroup(p.position);
    const extra = extras.get(p.id);
    const ros = values.ros.get(p.id) ?? 0;
    const perGame = extra?.proj != null && extra.proj > 0 ? extra.proj / 17 : ros / weeksLeft;
    const replacement = values.pool[pos]?.[Math.max(0, Math.round(starters[pos] ?? 1))] ?? 0;
    const vor = Math.max(0, ros - replacement);
    const team = (p.nflTeam ?? "").toUpperCase();

    let tier = 4;
    if (isRookieBoard) {
      tier = ROOKIE_TIER_RANK[p.tier ?? ""] ?? 4;
    } else {
      const pool = values.pool[pos] ?? [];
      const idx = pool.findIndex((v) => v <= ros && v > 0);
      const depthRank = idx === -1 ? pool.length : idx;
      if (depthRank < 6) tier = 1;
      else if (depthRank < 15) tier = 2;
      else if (depthRank < 30) tier = 3;
    }

    return {
      id: p.id,
      name: p.name,
      position: pos,
      nflTeam: team,
      injury: p.injury ?? "",
      headshot: p.headshot ?? null,
      rank: p.rank,
      adp: extra?.adp ?? null,
      proj: Math.round(perGame * 10) / 10,
      vor: Math.round(vor * 10) / 10,
      tier,
      tierLabel: TIER_LABELS[tier - 1] ?? "Depth",
      bye: bye.get(team) ?? null,
      form: form.get(p.id) ?? [],
      rookieLabel: isRookieBoard ? p.tier ?? null : null,
    };
  });
}
