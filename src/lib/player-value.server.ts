/**
 * Data loading behind the roster value metric: rest-of-season projections in
 * the league's own scoring, the league-wide value pool used for replacement
 * level, and the cached public market values used only as a sanity check.
 */

import { pagedQuery } from "@/lib/paged-read";
import type { LeagueSettings } from "./league-settings";
import { scoreStatLine, type StatLine, scoreProjection } from "./scoring";
import { db } from "./session.server";
import { contextRate, type AdvancedSignals, type ContextGame, type ContextRate } from "./ros-context";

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

export async function seasonContext(settings: LeagueSettings, throughWeek?: number): Promise<SeasonContext> {
  // Roll to next week once the current week's last game is over (e.g. Tuesday
  // after MNF) — the raw feed week lags until Wednesday and kept finished weeks
  // in rest-of-season projections.
  const up = await import("./weekly-rankings.server").then((m) => m.upcomingNflWeek()).catch(() => null);
  const data = up ? null : await import("./lineup.server").then((m) => m.currentWeek()).catch(() => null);
  const season = Number(up?.season ?? data?.season ?? new Date().getFullYear());
  const week = Math.max(1, Number(up?.week ?? data?.week ?? 1));
  // `throughWeek` lets a caller (the admin lab) look all the way to the fantasy
  // playoff weeks instead of stopping at the end of the regular season.
  const lastWeek = Math.max(settings.schedule.regular_season_weeks ?? 14, week, throughWeek ?? 0);
  return { season, week, weeksLeft: Math.max(1, lastWeek - week + 1) };
}


/** Fetch 1000-row pages a few at a time in parallel until a short page — sequential paging cost ~9s on Fantasy HQ. */
async function pages<T>(fetchPage: (from: number, to: number) => PromiseLike<{ data: unknown }>, max: number, batch = 6): Promise<T[]> {
  const out: T[] = [];
  for (let start = 0; start < max; start += batch) {
    const idx = Array.from({ length: Math.min(batch, max - start) }, (_, i) => start + i);
    const res = await Promise.all(idx.map((p) => fetchPage(p * 1000, p * 1000 + 999)));
    let short = false;
    for (const r of res) {
      const rows = (r.data ?? []) as T[];
      out.push(...rows);
      if (rows.length < 1000) short = true;
    }
    if (short) break;
  }
  return out;
}

type ProjRow = { player_id: string; week: number; stats_json: unknown };

/** Page past PostgREST's 1000-row cap. */
async function allProjections(season: number, fromWeek: number): Promise<ProjRow[]> {
  const supabase = await db();
  return pages<ProjRow>((a, b) => supabase.from("player_projections").select("player_id, week, stats_json").eq("season", season).eq("season_type", "regular").gte("week", fromWeek).order("player_id").order("week").range(a, b), 20);
}

/** Same shape, but from our own projection engine. */
async function allAppProjections(season: number, fromWeek: number): Promise<ProjRow[]> {
  const supabase = await db();
  return pages<ProjRow>((a, b) => supabase.from("player_projections_app").select("player_id, week, stats_json").eq("season", season).gte("week", fromWeek).order("player_id").order("week").range(a, b), 20);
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
  /** Availability-adjusted weekly points — what he'd score in a week he plays. */
  healthyWeekly: Map<string, Map<number, number>>;
  /** Season-in-context outlook and its reasons, by player id. */
  contextRates: Map<string, ContextRate>;
}

type PoolPlayer = { id: string; position: string; proj_ppr: number | null };

/**
 * Rest-of-season value for every fantasy-relevant player: the average weekly
 * projection from here on, scored with this league's rules, times the weeks
 * left in the regular season.
 */
const VALUE_TTL_MS = 5 * 60_000;
const valueCache = new Map<string, { at: number; p: Promise<PlayerValueInputs> }>();
/** Drop cached boards (admin "Update values"). */
export function clearPlayerValueCache() {
  valueCache.clear();
}

/**
 * Shared per-server value board, reused for 5 minutes: every trade, Lab and HQ
 * screen in the same league settings reads the same numbers instead of
 * rebuilding them (each rebuild reads ~40k rows).
 */
export async function loadPlayerValues(
  settings: LeagueSettings,
  options?: { playoffWeighted?: boolean; playoffMultiplier?: number; throughWeek?: number },
): Promise<PlayerValueInputs> {
  const wk = await import("./weekly-rankings.server").then((m) => m.upcomingNflWeek()).catch(() => null);
  const key = JSON.stringify([wk?.season, wk?.week, settings.scoring, settings.slots, settings.teamCount, settings.projectionSource, settings.schedule, options ?? null]);
  const hit = valueCache.get(key);
  if (hit && Date.now() - hit.at < VALUE_TTL_MS) return hit.p;
  const p = loadPlayerValuesFresh(settings, options);
  valueCache.set(key, { at: Date.now(), p });
  p.catch(() => valueCache.delete(key));
  if (valueCache.size > 50) valueCache.delete(valueCache.keys().next().value!);
  return p;
}

async function loadPlayerValuesFresh(
  settings: LeagueSettings,
  options?: { playoffWeighted?: boolean; playoffMultiplier?: number; throughWeek?: number },
): Promise<PlayerValueInputs> {
  const supabase = await db();
  const context = await seasonContext(settings, options?.throughWeek);
  const playoffWeeks = new Set(settings.schedule.playoff_weeks ?? []);
  const playoffMultiplier = options?.playoffWeighted ? (options.playoffMultiplier ?? 2) : 1;
  const weightFor = (week: number) => (playoffWeeks.has(week) ? playoffMultiplier : 1);

  const players: PoolPlayer[] = [];
  {
    const rows = (await pages<unknown>((a, b) => supabase.from("nfl_players").select("id, position, proj_ppr, injury_status").eq("is_fantasy", true).eq("is_active", true).order("id").range(a, b), 10)) as PoolPlayer[];
    players.push(...rows);
  }
  const positionById = new Map(players.map((p) => [p.id, normalizeGroup(p.position)] as const));
  const injuredIds = new Set(players.filter((p) => String((p as { injury_status?: string | null }).injury_status ?? "").trim() !== "").map((p) => p.id));

  // Leagues on our engine value players off our own projections; anyone still
  // on the feed keeps the old numbers, and an empty engine falls back quietly.
  // Projections and in-context rates are independent reads — load them together.
  const contextRatesP = loadContextRates(players, positionById, settings, context).catch(
    () => new Map<string, ContextRate>(),
  );
  // Our own engine only ever projects the next week or two, so the feed still
  // has to cover the weeks beyond it: take our number where we have one and the
  // feed's everywhere else, instead of picking one source for the whole board.
  const [appRows, feedRows] = await Promise.all([
    settings.projectionSource === "app"
      ? allAppProjections(context.season, context.week).catch(() => [] as ProjRow[])
      : Promise.resolve([] as ProjRow[]),
    allProjections(context.season, context.week).catch(() => [] as ProjRow[]),
  ]);
  const projections = new Map<string, ProjRow>();
  for (const row of feedRows) projections.set(`${row.player_id}|${row.week}`, row);
  for (const row of appRows) projections.set(`${row.player_id}|${row.week}`, row);
  const weekly = new Map<string, { total: number; weeks: number }>();
  const byWeek = new Map<string, Map<number, number>>();
  const healthyWeek = new Map<string, Map<number, number>>();
  const feedPts = new Map<string, StatLine & Record<string, unknown>>();
  for (const row of feedRows) feedPts.set(`${row.player_id}|${row.week}`, (row.stats_json ?? {}) as never);
  for (const row of projections.values()) {
    const position = positionById.get(row.player_id);
    if (!position) continue;
    const stats = (row.stats_json ?? {}) as StatLine & Record<string, unknown>;
    // Some weeks only carry a draft-position placeholder (no game projected at
    // all). Counting those as a zero-point week would fake an injury and drag a
    // healthy player's per-game average down, so skip them entirely.
    const projected = stats["gp"] !== undefined || Object.keys(stats).some((k) => !k.startsWith("adp") && !k.startsWith("pos_adp"));
    if (!projected) continue;
    const points = scoreStatLine(stats, position, settings.scoring);
    // A week projected at 47% availability is a part-time expectation, not his
    // per-game rate. Dividing it back out keeps one injury-scaled week from
    // defining the outlook that replacement level and rest-of-season value are
    // built from; the availability model applies the miss separately.
    const gp = Number(stats["gp"] ?? 1);
    // Only an injury-listed player's gp is an availability discount. For a
    // healthy player it is a playing-time share already baked into the points,
    // and dividing it out doubled part-time weeks (a 9-pt week read as 22).
    const feedLine = feedPts.get(`${row.player_id}|${row.week}`);
    const feedPoints = feedLine ? scoreProjection(feedLine, position, settings.scoring) : null;
    let rate = injuredIds.has(row.player_id) && gp > 0.05 && gp < 0.999 ? points / gp : points;
    // Never let the availability divide invent a ceiling: stay within 20% of
    // the outside feed's healthy line for the same week when we have one.
    if (feedPoints !== null && feedPoints > 0 && rate > points) rate = Math.min(rate, Math.max(points, feedPoints * 1.2));
    // Fantasy playoff weeks can be weighted heavier so a player who is strong
    // when titles are decided is worth more than one who fades in December.
    const weight = weightFor(row.week);
    const acc = weekly.get(row.player_id) ?? { total: 0, weeks: 0 };
    acc.total += rate * weight;
    acc.weeks += weight;
    weekly.set(row.player_id, acc);
    const perWeek = byWeek.get(row.player_id) ?? new Map<number, number>();
    perWeek.set(row.week, points);
    byWeek.set(row.player_id, perWeek);
    const healthy = healthyWeek.get(row.player_id) ?? new Map<number, number>();
    healthy.set(row.week, rate);
    healthyWeek.set(row.player_id, healthy);
  }

  // Season-in-context outlook: cut-short games dropped, TDs regressed to usage,
  // proven players' baselines held longer, ceiling credited.
  const contextRates = await contextRatesP;

  const ros = new Map<string, number>();
  const healthyRate = new Map<string, number>();
  for (const p of players) {
    const ctx = contextRates.get(p.id);
    // The stored season total counts weeks already played. A player with no
    // games yet (returning from leave/injury) banked zeros for those weeks, so
    // spread his total over the weeks still left, not all 17.
    const weeksLeftInSeason = Math.max(1, 17 - Math.max(0, context.week - 1));
    const seasonRate = Number(p.proj_ppr ?? 0) / (ctx ? 17 : weeksLeftInSeason);
    const rate = ctx ? ctx.rate : seasonRate;
    healthyRate.set(p.id, rate);
    // Beyond next week the weekly feed is a short-horizon number; lean half on
    // the season-in-context rate so one quiet stretch can't define a player.
    const perWeek = byWeek.get(p.id);
    if (perWeek && ctx) {
      for (const [w, pts] of perWeek) {
        if (w > context.week && pts > 0) perWeek.set(w, Math.round((0.5 * pts + 0.5 * rate) * 10) / 10);
      }
    }
    const healthy = healthyWeek.get(p.id);
    if (healthy && ctx) {
      for (const [w, pts] of healthy) {
        if (w > context.week && pts > 0) healthy.set(w, Math.round((0.5 * pts + 0.5 * rate) * 10) / 10);
      }
    }
    const acc = weekly.get(p.id);
    const feedPerGame = acc && acc.weeks > 0 ? acc.total / acc.weeks : rate;
    const perGame = ctx ? 0.4 * feedPerGame + 0.6 * rate : feedPerGame;
    ros.set(p.id, Math.max(0, Math.round(perGame * context.weeksLeft * 10) / 10));
  }

  const pool: Record<string, number[]> = {};
  for (const p of players) {
    const position = normalizeGroup(p.position);
    (pool[position] ??= []).push(ros.get(p.id) ?? 0);
  }
  for (const list of Object.values(pool)) list.sort((a, b) => b - a);

  const weeks = Array.from({ length: context.weeksLeft }, (_, i) => context.week + i);
  return { ros, pool, context, weekly: byWeek, healthyWeekly: healthyWeek, healthyRate, weeks, contextRates };
}

type AdvRow = {
  player_id: string;
  week: number;
  team: string | null;
  attempts: number | null;
  carries: number | null;
  targets: number | null;
  wopr: number | null;
  pass_epa: number | null;
  rush_epa: number | null;
  rec_epa: number | null;
  cpoe: number | null;
  explosive: number | null;
  stats_json: unknown;
};

/** Completed official games this season, turned into context rates. */
async function loadContextRates(
  players: PoolPlayer[],
  positionById: Map<string, string>,
  settings: LeagueSettings,
  context: SeasonContext,
): Promise<Map<string, ContextRate>> {
  const supabase = await db();
  const games = new Map<string, ContextGame[]>();
  {
    const rows = (await pages<unknown>((a, b) => supabase.from("player_stats").select("player_id, week, stats_json, source").eq("season", context.season).eq("season_type", "regular").lte("week", context.week).order("player_id").order("week").order("source").range(a, b), 30)) as { player_id: string; week: number; stats_json: unknown; source: string | null }[];
    for (const row of rows) {
      if (row.source === "live") continue;
      const position = positionById.get(row.player_id);
      if (!position || !["QB", "RB", "WR", "TE"].includes(position)) continue;
      const s = (row.stats_json ?? {}) as StatLine & Record<string, number>;
      const att = Number(s["rush_att"] ?? 0);
      const tgt = Number(s["rec_tgt"] ?? 0);
      const pass = Number(s["pass_att"] ?? 0);
      // Active but never on the field (no snaps, no touches) is not a played game — it would read as a 0-point week.
      if (att + tgt + pass <= 0 && !(Number(s["off_snp"] ?? 0) > 0) && !(Number(s["pts_ppr"] ?? 0) !== 0)) continue;
      const list = games.get(row.player_id) ?? [];
      list.push({
        week: row.week,
        points: scoreStatLine(s, position, settings.scoring),
        opportunities: position === "QB" ? pass + att : att + tgt,
        rushAttempts: att,
        targets: tgt,
        touchdowns: Number(s["rush_td"] ?? 0) + Number(s["rec_td"] ?? 0),
      });
      games.set(row.player_id, list);
    }
  }
  // Public play-by-play: fills weeks our official feed missed and supplies
  // share / EPA / QB-context signals.
  const adv = new Map<string, AdvRow[]>();
  {
    const rows = (await pages<unknown>((a, b) => supabase.from("nfl_advanced_weekly").select("player_id, week, team, attempts, carries, targets, wopr, pass_epa, rush_epa, rec_epa, cpoe, explosive, stats_json").eq("season", context.season).lte("week", context.week).order("player_id").order("week").range(a, b), 10)) as unknown as AdvRow[];
    for (const r of rows) {
      const list = adv.get(r.player_id) ?? [];
      list.push(r);
      adv.set(r.player_id, list);
    }
  }
  for (const [id, rows] of adv) {
    const position = positionById.get(id);
    if (!position || !["QB", "RB", "WR", "TE"].includes(position)) continue;
    const list = games.get(id) ?? [];
    const have = new Set(list.map((g) => g.week));
    for (const r of rows) {
      if (have.has(r.week)) continue;
      const s = (r.stats_json ?? {}) as StatLine;
      list.push({
        week: r.week,
        points: scoreStatLine(s, position, settings.scoring),
        opportunities: position === "QB" ? Number(r.attempts) + Number(r.carries) : Number(r.carries) + Number(r.targets),
        rushAttempts: Number(r.carries),
        targets: Number(r.targets),
        touchdowns: Number(s["rush_td"] ?? 0) + Number(s["rec_td"] ?? 0),
      });
    }
    if (list.length) games.set(id, list);
  }
  // Each team's main passer this season.
  const qbByTeam = new Map<string, { att: number; epa: number; cpoe: number; cpoeN: number }>();
  for (const [id, rows] of adv) {
    if (positionById.get(id) !== "QB") continue;
    const att = rows.reduce((n, r) => n + Number(r.attempts ?? 0), 0);
    const team = rows[rows.length - 1]?.team;
    if (!team || att < 30) continue;
    const prev = qbByTeam.get(team);
    if (prev && prev.att >= att) continue;
    const cp = rows.filter((r) => r.cpoe != null);
    qbByTeam.set(team, {
      att,
      epa: rows.reduce((n, r) => n + Number(r.pass_epa ?? 0), 0),
      cpoe: cp.reduce((n, r) => n + Number(r.cpoe) * Number(r.attempts ?? 0), 0),
      cpoeN: cp.reduce((n, r) => n + Number(r.attempts ?? 0), 0),
    });
  }
  const ngs = new Map<string, { avg_separation: number | null; yac_over_expected: number | null; ryoe_per_att: number | null; targets: number | null; rush_attempts: number | null }>();
  {
    const { data } = await supabase
      .from("nfl_ngs_season")
      .select("player_id, avg_separation, yac_over_expected, ryoe_per_att, targets, rush_attempts")
      .eq("season", context.season);
    for (const r of data ?? []) ngs.set(r.player_id, r as never);
  }
  const signalsFor = (id: string): AdvancedSignals | undefined => {
    const rows = adv.get(id);
    if (!rows?.length) return undefined;
    const opp = rows.reduce((n, r) => n + Number(r.targets ?? 0) + Number(r.carries ?? 0), 0);
    const epa = rows.reduce((n, r) => n + Number(r.rec_epa ?? 0) + Number(r.rush_epa ?? 0), 0);
    const wo = rows.filter((r) => r.wopr != null);
    const qb = qbByTeam.get(rows[rows.length - 1]?.team ?? "");
    return {
      games: rows.length,
      wopr: wo.length ? wo.reduce((n, r) => n + Number(r.wopr), 0) / wo.length : null,
      epaPerOpportunity: opp > 0 ? epa / opp : null,
      qbEpaPerPlay: qb ? qb.epa / qb.att : null,
      qbCpoe: qb && qb.cpoeN > 0 ? qb.cpoe / qb.cpoeN : null,
      explosiveRate: opp > 0 ? rows.reduce((n, r) => n + Number(r.explosive ?? 0), 0) / opp : null,
      ...ngsSignals(positionById.get(id) ?? "", ngs.get(id)),
    };
  };

  const out = new Map<string, ContextRate>();
  for (const p of players) {
    const list = games.get(p.id);
    if (!list?.length) continue;
    out.set(
      p.id,
      contextRate({
        position: positionById.get(p.id) ?? "",
        priorRate: Number(p.proj_ppr ?? 0) / 17,
        games: list,
        throughWeek: context.week,
        advanced: signalsFor(p.id),
      }),
    );
  }
  return out;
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
      player?: { name?: string; position?: string; espnId?: string | null };
    }[];
    if (!Array.isArray(payload) || payload.length === 0) return { saved: 0, error: "empty market feed" };

    const supabase = await db();
    // Match by ESPN id (stable); names are only a fallback. Paged past the 1,000-row cap.
    const known = (await pages<{ id: string; full_name: string; position: string | null; espn_id: string | null }>(
      (a, b) => supabase.from("nfl_players").select("id, full_name, position, espn_id").eq("is_fantasy", true).order("id").range(a, b),
      10,
    ));
    const idByEspn = new Map(known.filter((p) => p.espn_id).map((p) => [String(p.espn_id), p.id]));
    const idByKey = new Map(known.map((p) => [matchKey(p.full_name, p.position ?? ""), p.id]));
    const rows = payload
      .filter((r) => r.player?.name && r.player?.position)
      .map((r) => {
        const key = matchKey(r.player!.name!, r.player!.position!);
        return {
          source: "fantasycalc",
          match_key: key,
          player_id: (r.player!.espnId ? idByEspn.get(String(r.player!.espnId)) : undefined) ?? idByKey.get(key) ?? null,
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
  const { data } = await pagedQuery(supabase
    .from("market_values")
    .select("player_id, position_rank")
    .not("player_id", "is", null), 2000);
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
  {
    const rows = (await pages<unknown>((a, b) => supabase.from("market_values").select("player_id, value, position_rank, position").not("player_id", "is", null).order("player_id").range(a, b), 5)) as {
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
  }
  return out;
}

function ngsSignals(
  position: string,
  n: { avg_separation: number | null; yac_over_expected: number | null; ryoe_per_att: number | null; targets: number | null; rush_attempts: number | null } | undefined,
): Partial<AdvancedSignals> {
  if (!n) return {};
  if (position === "RB") return { ryoePerAtt: n.ryoe_per_att == null ? null : Number(n.ryoe_per_att), ngsVolume: n.rush_attempts ?? 0 };
  return {
    separation: n.avg_separation == null ? null : Number(n.avg_separation),
    yacOverExpected: n.yac_over_expected == null ? null : Number(n.yac_over_expected),
    ngsVolume: n.targets ?? 0,
  };
}

/**
 * Season-in-context per-game outlook (PPR) using only games before `week`,
 * so weekly projections never see the week they project.
 */
export async function seasonContextRates(
  settings: LeagueSettings,
  season: number,
  week: number,
): Promise<Map<string, ContextRate>> {
  const supabase = await db();
  const players: PoolPlayer[] = [];
  {
    const rows = (await pages<unknown>((a, b) => supabase.from("nfl_players").select("id, position, proj_ppr").eq("is_fantasy", true).eq("is_active", true).order("id").range(a, b), 10)) as PoolPlayer[];
    players.push(...rows);
  }
  const positionById = new Map(players.map((p) => [p.id, normalizeGroup(p.position)] as const));
  return loadContextRates(players, positionById, settings, { season, week: Math.max(0, week - 1), weeksLeft: 1 });
}
