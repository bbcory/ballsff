/**
 * Trade history, retro grades, draft what-if and the one-click ESPN import.
 * Math lives in ./trade-retro.ts; this file only loads facts and writes rows.
 */
import { recordedStat, statRuleApplies } from "./rookie-order";
import { pagedQuery } from "@/lib/paged-read";
import { ESPN_LEAGUE_ID, ESPN_SEASON, PRO_TEAMS } from "./espn.server";
import { mapEspnTeams } from "./espn-import.server";
import { getLeagueSettings } from "./engine.server";
import { currentWeek } from "./lineup.server";
import { weekForDate, weekStart } from "./season-week";
import {
  draftWhatIf,
  chainRetros,
  DEFAULT_REPLACEMENT,
  retroTrade,
  type RetroTradeInput,
  type RetroPlayerFacts,
  type RetroResult,
  type WhatIfTeam,
} from "./trade-retro";

export async function admin() {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  return supabaseAdmin;
}

export const ESPN_BASE = `https://lm-api-reads.fantasy.espn.com/apis/v3/games/ffl/seasons/${ESPN_SEASON}/segments/0/leagues/${ESPN_LEAGUE_ID}`;

export function chunks<T>(xs: T[], n = 150): T[][] {
  const out: T[][] = [];
  for (let i = 0; i < xs.length; i += n) out.push(xs.slice(i, i + n));
  return out;
}

type PtsCol = "pts_ppr" | "pts_half_ppr" | "pts_std";
type ProjCol = "proj_ppr" | "proj_half_ppr" | "proj_std";

export async function scoringCols(leagueId: string): Promise<{ pts: PtsCol; proj: ProjCol }> {
  const s = await getLeagueSettings(leagueId);
  const p = s.scoring.preset;
  if (p === "standard") return { pts: "pts_std", proj: "proj_std" };
  if (p === "half_ppr") return { pts: "pts_half_ppr", proj: "proj_half_ppr" };
  return { pts: "pts_ppr", proj: "proj_ppr" };
}

/** Bye week per NFL team = first regular-season week without a game. */
async function byeWeeks(season: number) {
  const db = await admin();
  const { data } = await db.from("nfl_games").select("week, home_team, away_team").eq("season", season).lte("week", 18).limit(400);
  const weeks = new Map<string, Set<number>>();
  for (const g of data ?? []) {
    for (const t of [g.home_team, g.away_team]) {
      const s = weeks.get(t) ?? new Set<number>();
      s.add(g.week);
      weeks.set(t, s);
    }
  }
  const bye = new Map<string, number>();
  for (const [t, s] of weeks) {
    for (let w = 4; w <= 14; w++) if (!s.has(w)) { bye.set(t, w); break; }
  }
  return bye;
}

/**
 * Weekly projections and points for players. With `scoring` (the league's own
 * rules, TE premium and all) each week is scored from the stat line, so trade
 * grades match the points the league actually played with; the preset column
 * is only the fallback when a row has no stat line.
 */
export async function loadFacts(ids: string[], season: number, cols: { pts: PtsCol; proj: ProjCol }, scoring?: import("./league-settings").ScoringRules, opts: { leagueId?: string | undefined; requireStat?: boolean | undefined; statAllWeeks?: boolean | undefined } = {}) {
  const db = await admin();
  const facts = new Map<string, RetroPlayerFacts>();
  if (!ids.length) return facts;
  const bye = await byeWeeks(season);
  const { scoreProjection, scoreStatLine } = await import("./scoring");
  // Our own saved projection wins over the outside feed for any week we have one, the same order My
  // Team and matchups use (projection-selection savedProjectionPoints). Leagues set to the feed keep the feed.
  const { savedProjectionPoints } = await import("./projection-selection");
  const useOurs = opts.leagueId ? await import("./projection.server").then((m) => m.leagueUsesAppProjections(opts.leagueId!)).catch(() => true) : true;
  const byRules = (r: Record<string, unknown>, position: string, kind: "pts" | "proj") => {
    const line = r["stats_json"] as Record<string, number> | null | undefined;
    if (!scoring || !line || typeof line !== "object" || !Object.keys(line).length) return null;
    const v = kind === "pts" ? scoreStatLine(line, position, scoring) : scoreProjection(line, position, scoring);
    return Number.isFinite(v) ? Math.round(v * 100) / 100 : null;
  };
  for (const part of chunks([...new Set(ids)])) {
    // Supabase answers at most 1,000 rows however large .limit() is, and 150 players × every
    // week (live + official rows) is several thousand: page through them, in a fixed order.
    // (Before Dec 1, 2026 most weeks were cut off, so the Race to the 1.01, trade grades and
    // superlatives saw players as not having played and filled their spots at waiver level.)
    const paged = async (table: "player_projections" | "player_stats", columns: string) => {
      const rows: Record<string, unknown>[] = [];
      for (let from = 0; from < 40_000; from += 1000) {
        let q = db.from(table).select(columns).eq("season", season).eq("season_type", "regular").in("player_id", part)
          .order("player_id", { ascending: true }).order("week", { ascending: true });
        if (table === "player_stats") q = q.order("source", { ascending: true });
        const { data, error } = await q.range(from, from + 999);
        if (error) break;
        rows.push(...((data ?? []) as unknown as Record<string, unknown>[]));
        if (!data || data.length < 1000) break;
      }
      return rows;
    };
    const ours: Record<string, unknown>[] = [];
    if (useOurs) {
      for (let from = 0; from < 40_000; from += 1000) {
        const { data, error } = await db.from("player_projections_app").select("player_id, week, points_ppr, stats_json").eq("season", season).in("player_id", part)
          .order("player_id", { ascending: true }).order("week", { ascending: true }).range(from, from + 999);
        if (error) break;
        ours.push(...((data ?? []) as unknown as Record<string, unknown>[]));
        if (!data || data.length < 1000) break;
      }
    }
    const [{ data: players }, proj, stats] = await Promise.all([
      db.from("nfl_players").select("id, full_name, position, nfl_team, headshot_url, injury_status").in("id", part),
      paged("player_projections", `player_id, week, ${cols.proj}${scoring ? ", stats_json" : ""}`),
      paged("player_stats", `player_id, week, source, ${cols.pts}${scoring || opts.requireStat ? ", stats_json" : ""}`),
    ]);
    for (const p of players ?? []) {
      facts.set(p.id, {
        id: p.id, name: p.full_name, position: p.position === "D/ST" ? "DEF" : p.position,
        nflTeam: p.nfl_team, headshot: p.headshot_url, injury: p.injury_status || null,
        bye: p.nfl_team ? (bye.get(p.nfl_team) ?? null) : null, proj: {}, pts: {},
      });
    }
    for (const r of (proj ?? []) as unknown as Record<string, number | string>[]) {
      const f = facts.get(String(r["player_id"]));
      if (f) f.proj[Number(r["week"])] = byRules(r, f.position, "proj") ?? Number(r[cols.proj] ?? 0);
    }
    for (const r of ours) {
      const f = facts.get(String(r["player_id"]));
      if (f) f.proj[Number(r["week"])] = savedProjectionPoints(r as { points_ppr?: number | null; stats_json?: unknown }, f.position, cols.proj, scoring);
    }
    const official = new Set<string>();
    for (const r of (stats ?? []) as unknown as Record<string, number | string>[]) {
      const f = facts.get(String(r["player_id"]));
      if (!f) continue;
      const key = `${r["player_id"]}:${r["week"]}`;
      const isOfficial = r["source"] !== "live";
      if (official.has(key) && !isOfficial) continue;
      if (isOfficial) official.add(key);
      const wk = Number(r["week"]);
      // Race to the 1.01 rule (rookie-order recordedStat): a row with no stat in it means he didn't play.
      const line = r["stats_json"] as unknown as Record<string, unknown> | null | undefined;
      // statAllWeeks (race-rule.server.ts): the same rule for every week, not just from STAT_RULE_FROM on. An old
      // row with no stat line at all counts as played only if it scored something.
      const statWeek = statRuleApplies(season, wk) || Boolean(opts.statAllWeeks);
      const noLine = !line || typeof line !== "object";
      if (opts.requireStat && f.position !== "DEF" && statWeek && (noLine ? Boolean(opts.statAllWeeks) && !Number(r[cols.pts] ?? 0) : !recordedStat(line))) {
        delete f.pts[wk];
        continue;
      }
      // With requireStat (the race): league-rule scoring only from STAT_RULE_FROM on, so weeks already
      // counted keep exactly the numbers they had (Dec 13, 2026, Cory: don't change the race for weeks past).
      const ruled = opts.requireStat && !statRuleApplies(season, wk) ? null : byRules(r, f.position, "pts");
      f.pts[wk] = ruled ?? Number(r[cols.pts] ?? 0);
    }
  }
  return facts;
}

/** Last week whose fantasy scores are final. */
export async function lastFinalWeek(leagueId: string, current: number) {
  // The app's week only rolls once the prior week's games are final.
  void leagueId;
  return current - 1;
}

/** Trades made Thu night–Mon only take effect the next week. */
export function effectiveWeekFor(season: number, at: Date) {
  const w = weekForDate(season, at);
  const day = new Intl.DateTimeFormat("en-US", { timeZone: "America/New_York", weekday: "short" }).format(at);
  return ["Fri", "Sat", "Sun", "Mon"].includes(day) ? w + 1 : w;
}

/** The league's own scoring rules (custom ones included). */
export async function leagueRules(leagueId: string) {
  const db = await admin();
  const { DEFAULT_SCORING } = await import("./league-settings");
  const { data } = await db.from("league_settings").select("scoring_json").eq("league_id", leagueId).maybeSingle();
  return { ...DEFAULT_SCORING, ...((data?.scoring_json ?? {}) as object) } as import("./league-settings").ScoringRules;
}

/**
 * Waiver level per position for THIS league: the weekly projection (league
 * scoring, average of the last three weeks so byes don't skew it) of the first
 * player past every starting spot and the bench spots teams really use — the
 * same rule the Trade Lab uses. Falls back to the 10-team PPR defaults for any
 * position without data, and stays within a sane band of them.
 */
export async function leagueReplacement(leagueId: string, season: number, week: number): Promise<Record<string, number>> {
  const db = await admin();
  const [settings, rules] = await Promise.all([getLeagueSettings(leagueId), leagueRules(leagueId)]);
  const { scoreProjection } = await import("./scoring");
  const { replacementLevels } = await import("./player-value");
  const weeks = [week - 2, week - 1, week].filter((w) => w >= 1);
  const rows: { player_id: string; week: number; stats_json: unknown; nfl_players: { position: string } | null }[] = [];
  for (let from = 0; from < 20000; from += 1000) {
    const { data } = await db.from("player_projections").select("player_id, week, stats_json, nfl_players(position)").eq("season", season).eq("season_type", "regular").in("week", weeks).range(from, from + 999);
    rows.push(...((data ?? []) as never[]));
    if ((data?.length ?? 0) < 1000) break;
  }
  const per = new Map<string, { pos: string; sum: number; n: number }>();
  for (const r of rows) {
    const pos = r.nfl_players?.position === "D/ST" ? "DEF" : r.nfl_players?.position;
    if (!pos) continue;
    const v = scoreProjection(r.stats_json as Record<string, number>, pos, rules);
    if (!(v > 0.5)) continue; // bye or no role
    const e = per.get(r.player_id) ?? (per.set(r.player_id, { pos, sum: 0, n: 0 }), per.get(r.player_id)!);
    e.sum += v; e.n++;
  }
  const pool: Record<string, number[]> = {};
  for (const e of per.values()) (pool[e.pos] ??= []).push(e.sum / e.n);
  const levels = replacementLevels(pool, settings.slots, settings.teamCount) as Record<string, number>;
  const out: Record<string, number> = { ...DEFAULT_REPLACEMENT };
  for (const [pos, base] of Object.entries(DEFAULT_REPLACEMENT)) {
    const v = levels[pos];
    if (typeof v === "number" && Number.isFinite(v) && (pool[pos]?.length ?? 0) >= 20) out[pos] = Math.round(Math.min(base * 1.6, Math.max(base * 0.5, v)) * 10) / 10;
  }
  return out;
}

/** Each team's roster right now (player ids). */
export async function currentRosters(leagueId: string) {
  const db = await admin();
  const out = new Map<string, Set<string>>();
  const { data } = await pagedQuery(db.from("roster_spots").select("team_id, player_id").eq("league_id", leagueId), 2000);
  for (const r of data ?? []) if (r.team_id && r.player_id) (out.get(r.team_id) ?? (out.set(r.team_id, new Set()), out.get(r.team_id)!)).add(r.player_id);
  return out;
}

export interface TradeHistoryRow extends RetroResult {
  source: string;
  narrative: string;
}

export interface TradeHistory {
  season: number;
  lastFinal: number;
  /** Last fantasy week that counts (incl. playoffs). */
  finalWeek: number;
  teams: { id: string; name: string; logo: string | null }[];
  trades: TradeHistoryRow[];
}

export async function buildTradeHistory(leagueId: string): Promise<TradeHistory> {
  const db = await admin();
  const { data: lg } = await db.from("leagues").select("sport").eq("id", leagueId).maybeSingle();
  const { isDailySport } = await import("./fantasy-sports");
  const daily = isDailySport(lg?.sport);
  let season: number, week: number, finalWeek: number;
  let dailyCtx: Awaited<ReturnType<typeof import("./hoops.server").hoopsTradeFacts>> | null = null;
  if (daily) {
    const { getHoopsWeekInfo } = await import("./hoops.server");
    const info = await getHoopsWeekInfo(leagueId);
    season = info.season; week = info.week; finalWeek = info.weeks;
  } else {
    ({ season, week } = await currentWeek());
    const settings = await getLeagueSettings(leagueId);
    finalWeek = Math.max(...(settings.schedule.playoff_weeks?.length ? settings.schedule.playoff_weeks : [17]));
  }
  const lastFinal = await lastFinalWeek(leagueId, week);
  const [{ data: trades }, { data: teams }, { data: retros }] = await Promise.all([
    db.from("league_trades").select("id, from_team_id, to_team_id, resolved_at, created_at, source, effective_week").eq("league_id", leagueId).eq("status", "executed").order("resolved_at", { ascending: false }),
    db.from("teams_v2").select("id, name, logo_url").eq("league_id", leagueId),
    db.from("trade_retros").select("trade_id, narrative").eq("league_id", leagueId),
  ]);
  // A league that has rolled into a new season only grades this season's trades here; earlier ones live in History.
  const { data: lgYear } = await db.from("leagues").select("season_year").eq("id", leagueId).maybeSingle();
  const { data: ds } = lgYear?.season_year ? await db.from("dynasty_seasons").select("lottery_json").eq("league_id", leagueId).eq("season", lgYear.season_year).maybeSingle() : { data: null };
  const rolledAt = (ds?.lottery_json as { rolledAt?: string } | null)?.rolledAt ?? null;
  if (rolledAt && trades) for (let i = trades.length - 1; i >= 0; i--) if (String(trades[i]!.resolved_at ?? trades[i]!.created_at) < rolledAt) trades.splice(i, 1);
  const tradeIds = (trades ?? []).map((t) => t.id);
  const items: { trade_id: string; player_id: string | null; pick_id: string | null; pick_key: string | null; from_team_id: string; to_team_id: string }[] = [];
  for (const part of chunks(tradeIds)) {
    const { data } = await db.from("league_trade_items").select("trade_id, player_id, pick_id, pick_key, from_team_id, to_team_id").in("trade_id", part);
    items.push(...((data ?? []) as typeof items));
  }
  // Picks in those deals: season + round for the label and the pick curve value.
  const pickIds = [...new Set(items.flatMap((i) => (i.pick_key ?? i.pick_id ? [String(i.pick_key ?? i.pick_id)] : [])))];
  const pickInfo = new Map<string, { season: number; round: number; slot?: number | null }>();
  const realPicks = pickIds.filter((id) => !id.startsWith("su:"));
  for (const part of chunks(realPicks)) {
    const { data } = daily
      ? await db.from("hoops_draft_picks").select("id, season, round").in("id", part)
      : await db.from("dynasty_pick_assets").select("id, season, round, slot").in("id", part);
    for (const p of data ?? []) pickInfo.set(p.id, p as { season: number; round: number; slot?: number | null });
  }
  if (pickIds.some((id) => id.startsWith("su:"))) {
    const sp = await import("./startup-picks");
    for (const id of pickIds) {
      const parsed = sp.isStartupPick(id) ? sp.parseStartupPick(id) : null;
      if (parsed) pickInfo.set(id, { season: 0, round: parsed.round });
    }
  }
  const { pickValue } = await import("./dynasty");
  const { pickPoints } = await import("./trade-retro");
  const ids = items.map((i) => i.player_id).filter((x): x is string => !!x);
  let facts: Map<string, RetroPlayerFacts>;
  if (daily) {
    const { hoopsTradeFacts } = await import("./hoops.server");
    dailyCtx = await hoopsTradeFacts(leagueId, ids);
    facts = dailyCtx.facts;
  } else {
    facts = await loadFacts(ids, season, await scoringCols(leagueId), await leagueRules(leagueId), { leagueId });
  }
  const narrative = new Map((retros ?? []).map((r) => [r.trade_id, r.narrative]));
  // League-specific grading inputs (football): this league's waiver level and
  // who still has each player. Daily sports keep defaults.
  const [replacement, current] = daily ? [undefined, undefined] : await Promise.all([
    leagueReplacement(leagueId, season, Math.max(1, week)).catch(() => undefined),
    currentRosters(leagueId).catch(() => undefined),
  ]);
  const ctx = { lastFinal, currentWeek: week, finalWeek, ...(replacement ? { replacement } : {}), ...(current?.size ? { current } : {}) };
  const weekAt = (at: Date) => (dailyCtx ? dailyCtx.weekAt(at.toISOString().slice(0, 10)) + 1 : effectiveWeekFor(season, at));
  const inputs: RetroTradeInput[] = (trades ?? []).map((t) => {
    const at = new Date(t.resolved_at ?? t.created_at);
    return {
      id: t.id,
      date: at.toISOString(),
      effectiveWeek: t.effective_week ?? effectiveWeekFor(season, at),
      teamA: t.from_team_id,
      teamB: t.to_team_id,
      items: items.filter((i) => i.trade_id === t.id && i.player_id).map((i) => ({ playerId: i.player_id!, from: i.from_team_id, to: i.to_team_id })),
      picks: items.filter((i) => i.trade_id === t.id && (i.pick_key ?? i.pick_id)).flatMap((i) => {
        const id = String(i.pick_key ?? i.pick_id);
        const pk = pickInfo.get(id);
        if (!pk) return [];
        // Value as of trade day: a pick two drafts out was worth less then.
        const draftYear = at.getFullYear() + (at.getMonth() >= 2 ? 1 : 0);
        const label = pk.season ? `${pk.season} ${pk.slot ? `${pk.round}.${String(pk.slot).padStart(2, "0")}` : `Round ${pk.round}`} pick` : `Startup Rd ${pk.round} pick`;
        return [{ id, label, from: i.from_team_id, to: i.to_team_id, value: pickPoints(pickValue(pk.round, null, pk.season ? Math.max(0, pk.season - draftYear) : 0)) }];
      }),
    };
  });
  // Chain credit: a player flipped in a later deal counts what he scored while
  // here plus his share of what he was flipped for (chainRetros).
  const graded = chainRetros(inputs, inputs.map((i) => retroTrade(i, facts, ctx)), ctx);
  const src = new Map<string, string>((trades ?? []).map((t) => [t.id as string, String(t.source ?? "app")]));
  const rows: TradeHistoryRow[] = graded.map((r) => ({ ...r, source: src.get(r.id) ?? "app", narrative: String(narrative.get(r.id) ?? "") }));
  return {
    season,
    lastFinal,
    finalWeek,
    teams: (teams ?? []).map((t) => ({ id: t.id, name: t.name.trim(), logo: (t as { logo_url?: string | null }).logo_url ?? null })),
    trades: rows,
  };
}

// ---------------------------------------------------------------- Draft what-if

export interface DraftWhatIf {
  season: number;
  weeks: number[];
  hasDraft: boolean;
  teams: { id: string; name: string }[];
  board: { overall: number; round: number; pick: number; teamId: string; playerId: string | null; name: string; position: string; stillOnTeam: boolean; pointsForTeam: number }[];
  results: WhatIfTeam[];
}

export async function buildDraftWhatIf(leagueId: string): Promise<DraftWhatIf> {
  const db = await admin();
  const { season, week } = await currentWeek();
  const lastFinal = await lastFinalWeek(leagueId, week);
  const settings = await getLeagueSettings(leagueId);
  const [{ data: picks }, { data: teams }, { data: games }, { data: scores }, { data: spots }] = await Promise.all([
    db.from("league_draft_results").select("*").eq("league_id", leagueId).eq("season", season).order("overall_pick"),
    db.from("teams_v2").select("id, name").eq("league_id", leagueId),
    db.from("schedule_matchups").select("week, home_team_id, away_team_id").eq("league_id", leagueId).eq("is_playoff", false),
    db.from("team_week_scores").select("team_id, week, actual").eq("league_id", leagueId),
    db.from("roster_spots").select("team_id, player_id").eq("league_id", leagueId),
  ]);
  const weeks = Array.from({ length: Math.max(0, lastFinal) }, (_, i) => i + 1);
  const teamList = (teams ?? []).map((t) => ({ id: t.id, name: t.name.trim() }));
  if (!picks?.length) return { season, weeks, hasDraft: false, teams: teamList, board: [], results: [] };

  const facts = await loadFacts(picks.map((p) => p.player_id).filter((x): x is string => !!x), season, await scoringCols(leagueId), undefined, { leagueId });
  const drafted = new Map<string, RetroPlayerFacts[]>();
  for (const p of picks) {
    const f = p.player_id ? facts.get(p.player_id) : null;
    if (!f) continue;
    drafted.set(p.team_id, [...(drafted.get(p.team_id) ?? []), f]);
  }
  const score = new Map((scores ?? []).map((s) => [`${s.team_id}:${s.week}`, Number(s.actual)]));
  const results = draftWhatIf({
    teams: teamList.map((t) => t.id),
    drafted,
    slots: settings.slots,
    weeks,
    games: (games ?? []).map((g) => ({ week: g.week, home: g.home_team_id, away: g.away_team_id })),
    actual: (t, w) => score.get(`${t}:${w}`) ?? null,
  });
  const onTeam = new Set((spots ?? []).map((s) => `${s.team_id}:${s.player_id}`));
  const board = picks.map((p) => {
    const f = p.player_id ? facts.get(p.player_id) : null;
    const pts = f ? Object.entries(f.pts).filter(([w]) => Number(w) <= lastFinal).reduce((a, [, v]) => a + v, 0) : 0;
    return {
      overall: p.overall_pick, round: p.round, pick: p.pick_in_round, teamId: p.team_id, playerId: p.player_id,
      name: f?.name ?? p.player_name, position: f?.position ?? p.position,
      stillOnTeam: !!p.player_id && onTeam.has(`${p.team_id}:${p.player_id}`),
      pointsForTeam: Math.round(pts * 10) / 10,
    };
  });
  return { season, weeks, hasDraft: true, teams: teamList, board, results };
}

// ---------------------------------------------------------------- ESPN import

export async function espnJson(url: string) {
  // A hung ESPN request must not hang the screen waiting on it (Superlatives, Trade history).
  const res = await fetch(url, { headers: { "User-Agent": "Mozilla/5.0", accept: "application/json" }, signal: AbortSignal.timeout(10_000) });
  if (!res.ok) throw new Error(`ESPN returned ${res.status}`);
  return (await res.json()) as Record<string, any>;
}

/** ESPN player id → our player id (D/ST via pro team). */
export async function espnPlayerMap(espnIds: number[]) {
  const db = await admin();
  const map = new Map<number, string>();
  const real = [...new Set(espnIds.filter((x) => x > 0).map(String))];
  for (const part of chunks(real)) {
    const { data } = await db.from("nfl_players").select("id, espn_id").in("espn_id", part);
    for (const p of data ?? []) if (p.espn_id) map.set(Number(p.espn_id), p.id);
  }
  const dst = espnIds.filter((x) => x < 0);
  if (dst.length) {
    const { data } = await db.from("nfl_players").select("id, nfl_team").eq("position", "DEF");
    const byTeam = new Map((data ?? []).map((d) => [d.nfl_team, d.id]));
    for (const x of dst) {
      const abbr = PRO_TEAMS[-x - 16000];
      const id = abbr ? byTeam.get(abbr) : undefined;
      if (id) map.set(x, id);
    }
  }
  return map;
}

/**
 * One-click import: the draft board and every completed trade this season.
 * ESPN's public feed hides trade item lists, so each trade is rebuilt from
 * week-to-week roster snapshots: players that moved directly between two
 * league teams in both directions in the same week. Trades already in the
 * app (same players, same teams) are skipped.
 */
export async function importEspnHistory(leagueId: string) {
  const db = await admin();
  const { season, week } = await currentWeek();
  const { map: teamMap, unmatched } = await mapEspnTeams(leagueId);
  if (unmatched.length) throw new Error(`These teams aren't linked to ESPN yet: ${unmatched.join(", ")}`);

  // Draft
  const draft = await espnJson(`${ESPN_BASE}?view=mDraftDetail`);
  const picks = ((draft["draftDetail"]?.["picks"] ?? []) as any[]).filter((p) => p.playerId);
  const pmapDraft = await espnPlayerMap(picks.map((p) => Number(p.playerId)));
  const draftRows = picks
    .map((p) => ({
      league_id: leagueId, season, overall_pick: Number(p.overallPickNumber), round: Number(p.roundId),
      pick_in_round: Number(p.roundPickNumber), team_id: teamMap.get(Number(p.teamId)) ?? "",
      player_id: pmapDraft.get(Number(p.playerId)) ?? null, player_name: "", position: "", source: "espn",
    }))
    .filter((r) => r.team_id);
  if (draftRows.length) await db.from("league_draft_results").upsert(draftRows, { onConflict: "league_id,season,overall_pick" });

  // Weekly rosters
  const lastWeek = Math.max(2, week);
  const owners: Map<number, number>[] = [];
  for (let w = 1; w <= lastWeek; w++) {
    const r = await espnJson(`${ESPN_BASE}?view=mRoster&scoringPeriodId=${w}`);
    const m = new Map<number, number>();
    for (const t of (r["teams"] ?? []) as any[]) for (const e of t.roster?.entries ?? []) m.set(Number(e.playerId), Number(t.id));
    owners.push(m);
  }
  type Move = { player: number; from: number; to: number };
  const found: { week: number; a: number; b: number; moves: Move[] }[] = [];
  for (let i = 1; i < owners.length; i++) {
    const prev = owners[i - 1]!;
    const cur = owners[i]!;
    const moves: Move[] = [];
    for (const [player, to] of cur) {
      const from = prev.get(player);
      if (from !== undefined && from !== to) moves.push({ player, from, to });
    }
    const pairs = new Map<string, Move[]>();
    for (const m of moves) {
      const k = [Math.min(m.from, m.to), Math.max(m.from, m.to)].join("-");
      pairs.set(k, [...(pairs.get(k) ?? []), m]);
    }
    for (const [k, ms] of pairs) {
      const [a, b] = k.split("-").map(Number) as [number, number];
      if (ms.some((m) => m.from === a) && ms.some((m) => m.from === b)) found.push({ week: i + 1, a, b, moves: ms });
    }
  }

  const pmap = await espnPlayerMap(found.flatMap((f) => f.moves.map((m) => m.player)));
  const { data: existing } = await db.from("league_trades").select("id, external_key").eq("league_id", leagueId).eq("status", "executed");
  const existingItems: { trade_id: string; player_id: string | null; from_team_id: string; to_team_id: string }[] = [];
  for (const part of chunks((existing ?? []).map((e) => e.id))) {
    const { data } = await db.from("league_trade_items").select("trade_id, player_id, from_team_id, to_team_id").in("trade_id", part);
    existingItems.push(...(data ?? []));
  }
  const seenMove = new Set(existingItems.map((i) => `${i.player_id}:${i.from_team_id}:${i.to_team_id}`));
  const keys = new Set((existing ?? []).map((e) => e.external_key).filter(Boolean));

  let added = 0;
  let skipped = 0;
  for (const f of found) {
    const key = `espn:${season}:${f.week}:${f.a}-${f.b}`;
    const a = teamMap.get(f.a);
    const b = teamMap.get(f.b);
    const moves = f.moves
      .map((m) => ({ player: pmap.get(m.player), from: teamMap.get(m.from), to: teamMap.get(m.to) }))
      .filter((m): m is { player: string; from: string; to: string } => !!m.player && !!m.from && !!m.to);
    if (!a || !b || !moves.length) continue;
    const already = moves.filter((m) => seenMove.has(`${m.player}:${m.from}:${m.to}`)).length;
    if (keys.has(key) || already >= Math.ceil(moves.length / 2)) {
      skipped++;
      continue;
    }
    // Midweek of the week before it took effect.
    const at = new Date(weekStart(season, Math.max(1, f.week - 1)).getTime() + 2 * 86400_000);
    const { data: trade, error } = await db
      .from("league_trades")
      .insert({
        league_id: leagueId, from_team_id: a, to_team_id: b, status: "executed", note: "Imported from ESPN",
        created_at: at.toISOString(), resolved_at: at.toISOString(), source: "espn", external_key: key, effective_week: f.week,
      })
      .select("id")
      .single();
    if (error || !trade) continue;
    await db.from("league_trade_items").insert(
      moves.map((m) => ({ trade_id: trade.id, league_id: leagueId, player_id: m.player, from_team_id: m.from, to_team_id: m.to, asset_sport: "nfl" })),
    );
    added++;
  }
  return { draftPicks: draftRows.length, tradesFound: found.length, added, skipped };
}

// ---------------------------------------------------------------- AI narratives

// Dec 11, 2026: written by Claude on Cory's own key (claude-write.server), under the Big Baller monthly
// cap. This used to go through the Lovable AI gateway and spend Lovable credits.
const STORY_TOOL_NAME = "publish_trade_stories";

const SCHEMA = {
  type: "object",
  additionalProperties: false,
  required: ["trades"],
  properties: {
    trades: {
      type: "array",
      items: { type: "object", additionalProperties: false, required: ["id", "story"], properties: { id: { type: "string" }, story: { type: "string" } } },
    },
  },
};

/** Write (or refresh) the group-chat retro for every trade whose numbers moved a week. */
/** Four weeks after a deal, and again at season end, tell both teams who's winning it. */
async function sendRegradeCheckIns(leagueId: string, h: TradeHistory) {
  const { regradeMilestone, regradeLine } = await import("./trade-retro");
  const { notifyTradeRegrade } = await import("./notify.server");
  const name = new Map(h.teams.map((t) => [t.id, t.name]));
  const nameOf = (id: string) => name.get(id) ?? "the other team";
  for (const t of h.trades) {
    const milestone = regradeMilestone(t.weeksSince, h.lastFinal, h.finalWeek);
    if (!milestone) continue;
    for (const side of t.sides) {
      const other = t.sides.find((s) => s.teamId !== side.teamId);
      await notifyTradeRegrade({
        leagueId,
        tradeId: t.id,
        teamId: side.teamId,
        milestone,
        title: milestone === "season_end" ? `Final verdict: your trade with ${nameOf(other?.teamId ?? "")}` : `4 weeks later: your trade with ${nameOf(other?.teamId ?? "")}`,
        body: `${regradeLine(t, side.teamId, nameOf)} Grade now: ${side.letterNow} (was ${side.letterThen}).`,
      });
    }
  }
}

export async function writeTradeRetros(leagueId: string, opts?: { force?: boolean }) {
  const db = await admin();
  const h = await buildTradeHistory(leagueId);
  await sendRegradeCheckIns(leagueId, h).catch((e) => console.error("trade check-ins failed", e));
  const { data: rows } = await db.from("trade_retros").select("trade_id, week").eq("league_id", leagueId);
  const doneWeek = new Map((rows ?? []).map((r) => [r.trade_id, r.week]));
  const todo = h.trades.filter((t) => t.weeksSince > 0 && (opts?.force || doneWeek.get(t.id) !== h.lastFinal));
  if (!todo.length) return { written: 0 };
  const name = new Map(h.teams.map((t) => [t.id, t.name]));
  let written = 0;
  for (const part of chunks(todo, 6)) {
    const facts = part.map((t) => ({
      id: t.id,
      weekOfTrade: t.effectiveWeek,
      weeksSince: t.weeksSince,
      verdictNow: t.verdict,
      flipped: t.flipped,
      leaderNow: t.winnerNow ? name.get(t.winnerNow) : "even",
      leaderAtTradeTime: t.winnerThen ? name.get(t.winnerThen) : "even",
      marginNowPts: t.margin,
      marginThenPts: t.thenMargin,
      sides: t.sides.map((s) => ({
        team: name.get(s.teamId),
        gradeThen: s.letterThen,
        gradeNow: s.letterNow,
        pointsFromReceivedSince: s.sinceIn,
        pointsFromGivenSince: s.sinceOut,
        received: s.receives.map((p) => ({ name: p.name, pos: p.position, expectedPerWeek: p.rateThen, ppgSince: p.ppgSince, gamesMissed: p.gamesMissed, projNow: p.rateNow, injury: p.injury })),
      })),
      drivers: t.sides.flatMap((s) => s.receives.flatMap((p) => p.drivers.map((d) => d.text))),
    }));
    const system = [
      "Write a short retro verdict for each completed fantasy football trade in a friends' league.",
      "VOICE: a sharp league manager in the group chat — casual, specific, some edge when it's earned, never mean about real people. 2–3 sentences, under ~55 words each.",
      "Say what the deal looked like at the time, what actually happened (use the given numbers: points since, games missed, ppg vs expected, projection changes), and who's winning now and why. If it's too early or even, say so plainly.",
      "Only use the facts given. Never invent stats, injuries, news or quotes. No betting talk, hashtags or emojis. Don't start with a team name. Vary openings across trades.",
      "Return one story for every trade id given.",
    ].join("\n");
    try {
      const { claudeWrite } = await import("./claude-write.server");
      const res = await claudeWrite<{ trades: { id: string; story: string }[] }>({
        mode: "deep", label: "trade-stories", system, prompt: JSON.stringify(facts), maxTokens: 1500,
        tool: { name: STORY_TOOL_NAME, description: "Publish the finished trade stories.", input_schema: SCHEMA },
      });
      // No key or the monthly cap is reached: stop the whole run. The trade grades still show; only the written story waits.
      if (!res.ok && res.why !== "failed") break;
      if (!res.ok) continue;
      const out = { trades: Array.isArray(res.out.trades) ? res.out.trades : [] };
      const valid = out.trades.filter((x) => part.some((t) => t.id === x.id) && typeof x.story === "string" && x.story.trim());
      if (valid.length) {
        await db.from("trade_retros").upsert(
          valid.map((x) => ({ trade_id: x.id, league_id: leagueId, week: h.lastFinal, narrative: x.story.trim(), updated_at: new Date().toISOString() })),
          { onConflict: "trade_id" },
        );
        written += valid.length;
      }
    } catch (e) {
      const msg = e instanceof Error ? e.message : String(e);
      console.error("trade retro write failed", msg);
    }
  }
  return { written };
}
