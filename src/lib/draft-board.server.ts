/**
 * Enriched draft board: everything the draft room's player cards show —
 * headshot, rank, feed ADP, projection in this league's scoring, value over
 * replacement, tier, bye week, last-3-game form, and the rookie class label.
 *
 * The heavy parts (league scoring values, bye map, form) are cached briefly so
 * the room can poll without re-deriving the whole league every few seconds.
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
  /** Feed ADP (average pick). Higher number = usually drafted later. */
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

interface CacheEntry<T> {
  value: T;
  expires: number;
}

const cache = new Map<string, CacheEntry<unknown>>();

async function cached<T>(key: string, ttlMs: number, build: () => Promise<T>): Promise<T> {
  const hit = cache.get(key);
  if (hit && hit.expires > Date.now()) return hit.value as T;
  const value = await build();
  cache.set(key, { value, expires: Date.now() + ttlMs });
  return value;
}

export function dropDraftBoardCache(leagueId: string) {
  for (const key of [...cache.keys()]) {
    if (key.includes(leagueId)) cache.delete(key);
  }
}

/** Week each NFL team sits out — the bye week, read off the season schedule. */
async function byeWeeks(season: number): Promise<Map<string, number>> {
  return cached(`bye:${season}`, 6 * 60 * 60 * 1000, async () => {
    const conn = await db();
    const { data: games } = await conn
      .from("nfl_games")
      .select("week, home_team, away_team, game_date")
      .eq("season", season)
      .order("week");
    const played = new Map<string, Set<number>>();
    for (const g of games ?? []) {
      const week = Number(g.week);
      if (!Number.isFinite(week) || week < 1 || week > 18) continue;
      for (const team of [g.home_team, g.away_team]) {
        if (!team) continue;
        (played.get(team) ?? played.set(team, new Set()).get(team)!).add(week);
      }
    }
    const bye = new Map<string, number>();
    for (const [team, weeks] of played) {
      for (let w = 1; w <= 18; w++) {
        if (!weeks.has(w)) {
          // Only trust a gap that isn't the tail end of the schedule.
          if (w >= 5 && w <= 15) bye.set(team, w);
          break;
        }
      }
    }
    return bye;
  });
}

/** Fantasy points for the three most recent completed weeks, per player. */
async function recentForm(season: number, currentWeek: number, playerIds: string[]): Promise<Map<string, number[]>> {
  const out = new Map<string, number[]>();
  if (playerIds.length === 0 || currentWeek <= 1) return out;
  const conn = await db();
  const ids = playerIds.slice(0, 400);
  const { data } = await conn
    .from("player_stats")
    .select("player_id, week, pts_ppr")
    .eq("season", season)
    .lt("week", currentWeek)
    .in("player_id", ids)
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
}

/** Per-position value thresholds that split the board into four tiers. */
function tierThresholds(pool: Record<string, number[]>) {
  const out: Record<string, number[]> = {};
  for (const [pos, values] of Object.entries(pool)) {
    const top = values.slice(0, Math.max(8, Math.ceil(values.length * 0.7)));
    if (top.length < 2) continue;
    out[pos] = [
      top[Math.floor(top.length * 0.18)] ?? 0,
      top[Math.floor(top.length * 0.42)] ?? 0,
      top[Math.floor(top.length * 0.7)] ?? 0,
    ];
  }
  return out;
}

function tierOf(vor: number, thresholds: number[] | undefined): number {
  if (!thresholds || thresholds.length < 3) return 4;
  if (vor >= thresholds[0]!) return 1;
  if (vor >= thresholds[1]!) return 2;
  if (vor >= thresholds[2]!) return 3;
  return 4;
}

interface ExtraPlayer {
  adp_ppr: number | null;
  proj_ppr: number | null;
  bye: number | null;
}

async function playerExtras(ids: string[]): Promise<Map<string, ExtraPlayer>> {
  const conn = await db();
  const out = new Map<string, ExtraPlayer>();
  for (let i = 0; i < ids.length; i += 200) {
    const chunk = ids.slice(i, i + 200);
    const { data } = await conn
      .from("nfl_players")
      .select("id, adp_ppr, proj_ppr")
      .in("id", chunk);
    for (const p of data ?? []) {
      out.set(p.id, { adp_ppr: p.adp_ppr ?? null, proj_ppr: p.proj_ppr ?? null, bye: null });
    }
  }
  return out;
}

export async function getEnrichedBoard(leagueId: string, limit = 400): Promise<DraftBoardPlayer[]> {
  const settings = await getLeagueSettings(leagueId);
  const [{ players: base, season, week }, values] = await Promise.all([
    cached(`board:${leagueId}:${limit}`, 15_000, async () => {
      const state = await syncState();
      const board = await getAvailableBoard(leagueId, limit);
      return { board, season: state.season, week: state.week };
    }),
    cached(`values:${leagueId}`, 5 * 60 * 1000, () => loadPlayerValues(settings)),
  ]);

  const ids = base.map((p) => p.id);
  const isRookie = base.some((p) => (p as { rookieLabel?: string | null }).rookieLabel != null) || base.some((p) => (p as { tier?: string }).tier != null && (p as { tier?: string }).tier !== "");
  const [extras, form, bye, nflState] = await Promise.all([
    playerExtras(ids),
    recentForm(season, week, ids),
    byeWeeks(season),
    Promise.resolve(null as null),
  ]);

  const thresholds = tierThresholds(values.pool);
  const weeksLeft = values.context.weeksLeft || 1;

  return base.map((p) => {
    const extra = extras.get(p.id);
    const ros = values.ros.get(p.id) ?? 0;
    const perGame = extra?.proj_ppr != null && extra.proj_ppr > 0 ? extra.proj_ppr / 17 : ros / weeksLeft;
    const group = normalizeGroup(p.position);
    const vor = Math.max(0, ros - (valuesReplacement(values, group) ?? 0));
    const tier = tierOf(vor, thresholds[group]);
    const team = p.nflTeam?.toUpperCase() ?? "";
    const rookieLabel = (p as { tier?: string }).tier && group !== group ? null : (p as { tier?: string; rookieLabel?: string }).rookieLabel ?? (isRookieBoard(base) ? (p as { tier?: string }).tier ?? null : null);
    return {
      id: p.id,
      name: p.name,
      position: group,
      nflTeam: p.nflTeam ?? "",
      injury: p.injury ?? "",
      headshot: p.headshot ?? null,
      rank: p.rank,
      adp: extra?.adp_ppr ?? null,
      proj: Math.round(perGame * 10) / 10,
      vor: Math.round(vor * 10) / 10,
      tier,
      tierLabel: TIER_LABELS[tier - 1] ?? "Depth",
      bye: bye.get(team) ?? null,
      form: form.get(p.id) ?? [],
      rookieLabel,
    };
  });

  function valuesReplacement(v: Awaited<ReturnType<typeof loadPlayerValues>>, group: string): number | null {
    const { replacementLevels } = require("./player-value") as typeof import("./player-value");
    const slots = settingsSlots(settings);
    const levels = replacementLevels(v.pool, slots, settings.teamCount);
    return levels[group] ?? null;
  }
}

/** Rookie boards come back with a `tier` string from the rookie class. */
function isRookieBoard(base: unknown[]): boolean {
  return base.some((p) => typeof (p as { tier?: unknown }).tier === "string");
}

function settingsSlots(settings: LeagueSettings) {
  return settings.slots.map((s) => ({ slot: s.slot, count: s.count }));
}

async function syncState(): Promise<{ season: number; week: number }> {
  return cached("nfl-state", 60_000, async () => {
    const { syncNflState } = await import("./sleeper.server");
    const state = await syncNflState().catch(() => null);
    return {
      season: state?.season ?? new Date().getFullYear(),
      week: state?.week ?? 1,
    };
  });
}
