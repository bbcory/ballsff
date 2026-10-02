/**
 * Data loading behind the roster value metric: rest-of-season projections in
 * the league's own scoring, the league-wide value pool used for replacement
 * level, and the cached public market values used only as a sanity check.
 */

import type { LeagueSettings } from "./league-settings";
import { scoreStatLine, type StatLine } from "./scoring";
import { db } from "./session.server";

export function normalizeGroup(raw: string | null | undefined): string {
  const p = (raw ?? "").toUpperCase();
  if (p === "DST" || p === "D/ST" || p === "DEF") return "DEF";
  if (p === "PK") return "K";
  return p;
}

export interface SeasonContext {
  season: number;
  week: number;
  weeksLeft: number;
}

export async function seasonContext(settings: LeagueSettings): Promise<SeasonContext> {
  const supabase = await db();
  const { data } = await supabase.from("nfl_state").select("season, week").eq("sport", "nfl").maybeSingle();
  const season = Number(data?.season ?? new Date().getFullYear());
  const week = Math.max(1, Number(data?.week ?? 1));
  const lastWeek = Math.max(settings.schedule.regular_season_weeks ?? 14, week);
  return { season, week, weeksLeft: Math.max(1, lastWeek - week + 1) };
}

type ProjRow = { player_id: string; week: number; stats_json: unknown };

/** Page past PostgREST's 1000-row cap. */
async function allProjections(season: number, fromWeek: number): Promise<ProjRow[]> {
  const supabase = await db();
  const out: ProjRow[] = [];
  for (let page = 0; page < 20; page += 1) {
    const { data } = await supabase
      .from("player_projections")
      .select("player_id, week, stats_json")
      .eq("season", season)
      .eq("season_type", "regular")
      .gte("week", fromWeek)
      .range(page * 1000, page * 1000 + 999);
    const rows = (data ?? []) as ProjRow[];
    out.push(...rows);
    if (rows.length < 1000) break;
  }
  return out;
}

/** Same shape, but from our own projection engine. */
async function allAppProjections(season: number, fromWeek: number): Promise<ProjRow[]> {
  const supabase = await db();
  const out: ProjRow[] = [];
  for (let page = 0; page < 20; page += 1) {
    const { data } = await supabase
      .from("player_projections_app")
      .select("player_id, week, stats_json")
      .eq("season", season)
      .gte("week", fromWeek)
      .range(page * 1000, page * 1000 + 999);
    const rows = (data ?? []) as ProjRow[];
    out.push(...rows);
    if (rows.length < 1000) break;
  }
  return out;
}

export interface PlayerValueInputs {
  /** Rest-of-season projected points in league scoring, by player id. */
  ros: Map<string, number>;
  /** League-wide sorted value pool per position, for replacement level. */
  pool: Record<string, number[]>;
  context: SeasonContext;
  /** Raw (unweighted) projected points per remaining week, by player id. */
  weekly: Map<string, Map<number, number>>;
  /** Healthy per-game rate from the season projection, by player id. */
  healthyRate: Map<string, number>;
  /** Remaining regular-season week numbers, in order. */
  weeks: number[];
}

type PoolPlayer = { id: string; position: string; proj_ppr: number | null };

/**
 * Rest-of-season value for every fantasy-relevant player: the average weekly
 * projection from here on, scored with this league's rules, times the weeks
 * left in the regular season.
 */
export async function loadPlayerValues(
  settings: LeagueSettings,
  options?: { playoffWeighted?: boolean; playoffMultiplier?: number },
): Promise<PlayerValueInputs> {
  const supabase = await db();
  const context = await seasonContext(settings);
  const playoffWeeks = new Set(settings.schedule.playoff_weeks ?? []);
  const playoffMultiplier = options?.playoffWeighted ? (options.playoffMultiplier ?? 2) : 1;
  const weightFor = (week: number) => (playoffWeeks.has(week) ? playoffMultiplier : 1);

  const players: PoolPlayer[] = [];
  for (let page = 0; page < 10; page += 1) {
    const { data } = await supabase
      .from("nfl_players")
      .select("id, position, proj_ppr")
      .eq("is_fantasy", true)
      .eq("is_active", true)
      .range(page * 1000, page * 1000 + 999);
    const rows = (data ?? []) as PoolPlayer[];
    players.push(...rows);
    if (rows.length < 1000) break;
  }
  const positionById = new Map(players.map((p) => [p.id, normalizeGroup(p.position)] as const));

  // Leagues on our engine value players off our own projections; anyone still
  // on the feed keeps the old numbers, and an empty engine falls back quietly.
  const appRows =
    settings.projectionSource === "app" ? await allAppProjections(context.season, context.week).catch(() => []) : [];
  const projections = appRows.length ? appRows : await allProjections(context.season, context.week);
  const weekly = new Map<string, { total: number; weeks: number }>();
  const byWeek = new Map<string, Map<number, number>>();
  for (const row of projections) {
    const position = positionById.get(row.player_id);
    if (!position) continue;
    const stats = (row.stats_json ?? {}) as StatLine & Record<string, unknown>;
    // Some weeks only carry a draft-position placeholder (no game projected at
    // all). Counting those as a zero-point week would fake an injury and drag a
    // healthy player's per-game average down, so skip them entirely.
    const projected = stats["gp"] !== undefined || Object.keys(stats).some((k) => !k.startsWith("adp") && !k.startsWith("pos_adp"));
    if (!projected) continue;
    const points = scoreStatLine(stats, position, settings.scoring);
    // Fantasy playoff weeks can be weighted heavier so a player who is strong
    // when titles are decided is worth more than one who fades in December.
    const weight = weightFor(row.week);
    const acc = weekly.get(row.player_id) ?? { total: 0, weeks: 0 };
    acc.total += points * weight;
    acc.weeks += weight;
    weekly.set(row.player_id, acc);
    const perWeek = byWeek.get(row.player_id) ?? new Map<number, number>();
    perWeek.set(row.week, points);
    byWeek.set(row.player_id, perWeek);
  }

  const ros = new Map<string, number>();
  const healthyRate = new Map<string, number>();
  for (const p of players) {
    healthyRate.set(p.id, Number(p.proj_ppr ?? 0) / 17);
    const acc = weekly.get(p.id);
    const perGame = acc && acc.weeks > 0 ? acc.total / acc.weeks : Number(p.proj_ppr ?? 0) / 17;
    ros.set(p.id, Math.max(0, Math.round(perGame * context.weeksLeft * 10) / 10));
  }

  const pool: Record<string, number[]> = {};
  for (const p of players) {
    const position = normalizeGroup(p.position);
    (pool[position] ??= []).push(ros.get(p.id) ?? 0);
  }
  for (const list of Object.values(pool)) list.sort((a, b) => b - a);

  const weeks = Array.from({ length: context.weeksLeft }, (_, i) => context.week + i);
  return { ros, pool, context, weekly: byWeek, healthyRate, weeks };
}

/* ---------------- Public market values (sanity check only) ---------------- */

const MARKET_URL =
  "https://api.fantasycalc.com/values/current?isDynasty=false&numQbs=1&numTeams=10&ppr=1";

export function matchKey(name: string, position: string): string {
  return `${name.toLowerCase().replace(/[^a-z]/g, "")}|${normalizeGroup(position)}`;
}

/** Refresh the cached public redraft market values. Never blocks ranking math. */
export async function refreshMarketValues(): Promise<{ saved: number; error?: string }> {
  try {
    const res = await fetch(MARKET_URL, { headers: { accept: "application/json" } });
    if (!res.ok) return { saved: 0, error: `market feed responded ${res.status}` };
    const payload = (await res.json()) as {
      value?: number;
      overallRank?: number;
      positionRank?: number;
      player?: { name?: string; position?: string };
    }[];
    if (!Array.isArray(payload) || payload.length === 0) return { saved: 0, error: "empty market feed" };

    const supabase = await db();
    const { data: known } = await supabase
      .from("nfl_players")
      .select("id, full_name, position")
      .eq("is_fantasy", true)
      .limit(5000);
    const idByKey = new Map(
      ((known ?? []) as { id: string; full_name: string; position: string | null }[]).map((p) => [
        matchKey(p.full_name, p.position ?? ""),
        p.id,
      ]),
    );

    const rows = payload
      .filter((r) => r.player?.name && r.player?.position)
      .map((r) => {
        const key = matchKey(r.player!.name!, r.player!.position!);
        return {
          source: "fantasycalc",
          match_key: key,
          player_id: idByKey.get(key) ?? null,
          full_name: r.player!.name!,
          position: normalizeGroup(r.player!.position!),
          value: Number(r.value ?? 0),
          overall_rank: r.overallRank ?? null,
          position_rank: r.positionRank ?? null,
          fetched_at: new Date().toISOString(),
        };
      });

    for (let i = 0; i < rows.length; i += 500) {
      await supabase.from("market_values").upsert(rows.slice(i, i + 500), { onConflict: "source,match_key" });
    }
    return { saved: rows.length };
  } catch (err) {
    return { saved: 0, error: err instanceof Error ? err.message : "market fetch failed" };
  }
}

/** Cached market position ranks by player id. Empty when never fetched. */
export async function marketPositionRanks(): Promise<Map<string, number>> {
  const supabase = await db();
  const { data } = await supabase
    .from("market_values")
    .select("player_id, position_rank")
    .not("player_id", "is", null)
    .limit(2000);
  const out = new Map<string, number>();
  for (const row of (data ?? []) as { player_id: string | null; position_rank: number | null }[]) {
    if (row.player_id && row.position_rank) out.set(row.player_id, row.position_rank);
  }
  return out;
}

/** Cached market value and position rank by player id. Empty when never fetched. */
export async function marketValuesByPlayer(): Promise<
  Map<string, { value: number; positionRank: number | null; position: string }>
> {
  const supabase = await db();
  const out = new Map<string, { value: number; positionRank: number | null; position: string }>();
  for (let page = 0; page < 5; page += 1) {
    const { data } = await supabase
      .from("market_values")
      .select("player_id, value, position_rank, position")
      .not("player_id", "is", null)
      .range(page * 1000, page * 1000 + 999);
    const rows = (data ?? []) as {
      player_id: string | null;
      value: number | null;
      position_rank: number | null;
      position: string | null;
    }[];
    for (const row of rows) {
      if (!row.player_id) continue;
      out.set(row.player_id, {
        value: Number(row.value ?? 0),
        positionRank: row.position_rank,
        position: normalizeGroup(row.position),
      });
    }
    if (rows.length < 1000) break;
  }
  return out;
}
