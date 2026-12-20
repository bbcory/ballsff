/**
 * Server side of our projection engine: gather inputs, run the model, cache the
 * results, and resolve which numbers a given league should see.
 *
 * Leagues on `projection_source = "app"` get our engine. Leagues on "feed" keep
 * the older cached-feed behaviour untouched.
 */

import { dropFlags, newFlags, roomFlags, seenFrom, type WatchFlag, type WatchPlayer, type WatchRoom, type WatchSeen } from "./projection-guard";
import { pagedQuery } from "@/lib/paged-read";
import { GRADE_POSITIONS, getGradeTable } from "./matchup-grade.server";
import {
  STYLE_LABEL,
  backupQbFactor,
  qbSwitchMultiplier,
  receivingValue,
  defenseStyleEdges,
  judgeFactor,
  PRIOR_EVIDENCE,
  type FactorSample,
  playerStyle,
  vacatedHandoff,
  roleChanged,
  leadsGone,
  dormantBack,
  REAL_WORK_CARRIES,
  backfieldSafetyNet,
  workBudget,
  topBackShare,
  handoffScale,
  backfieldPlan,
  inheritWork,
  seasonRates,
  SUCCESSOR_KEEP,
  type AllowedGame,
  type PlayerStyle,
  type UnitMember,
  type UsageGame,
} from "./projection-context";
import { availabilityMultiplier, calibratePoints, dropPartialGames, neutralPoints } from "./projection-model";
import { newStarterPrior, pickQbStarter } from "./qb-starter";
import { OWN_PRIOR_GAMES, ownPrior, ownRole, shadowPlayers, usageRanks, type OwnInputs } from "./projection-shadow";
import { starterCallCovers } from "./injury-news";
import { projectTopDown, type TdRow, type TdTeam } from "./projection-topdown";
import type { TdCalibration } from "./projection-shadow";
import { LAYER_KEYS, layerEffects, leagueBaselines, type LayerKey, type PbpContext } from "./projection-layers";
import { loadPbpContext } from "./pbp-context.server";
import { unitGrades } from "./pff-model";
import type { PffContext } from "./projection-layers";

/** PFF context through `throughWeek`, keyed by our player id — never sees later weeks. */
async function loadPffContext(season: number, throughWeek: number): Promise<PffContext | null> {
  const { readPffSeason } = await import("./pff.server");
  const s = await readPffSeason("nfl", season);
  if (!s) return null;
  const players: PffContext["players"] = {};
  for (const p of Object.values(s.players)) {
    if (!p.our) continue;
    const weeks = Object.entries(p.w).filter(([w]) => Number(w) <= throughWeek).sort((a, b) => Number(a[0]) - Number(b[0])).map(([, v]) => v);
    if (weeks.length) players[p.our] = weeks;
  }
  return { players, units: unitGrades(s, throughWeek) };
}
import { canonicalTeamCode } from "./nfl-team-codes";
import { oddsByTeam } from "./odds.server";
import { weatherByTeam } from "./weather.server";
import {
  PROJECTION_MODEL_VERSION,
  projectPlayerWeek,
  type ModelParams,
  type ObservedWeek,
  type ProjectionResult,
} from "./projection-model";

import { DEFAULT_SCORING, type ScoringRules } from "./league-settings";
import { scoreStatLine, type StatLine, scoreProjection } from "./scoring";

async function admin() {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  return supabaseAdmin;
}

const LOOKBACK_WEEKS = 6;

/** Opponent for every team in a week, from the cached NFL schedule. */
async function scheduleFor(season: number, week: number) {
  const db = await admin();
  const { data } = await db.from("nfl_games").select("home_team, away_team, kickoff, status").eq("season", season).eq("week", week);
  const opponents = new Map<string, { opponent: string; home: boolean; kickoff?: string | null; started?: boolean }>();
  for (const game of data ?? []) {
    // Kicked off = the feed says so, or the clock is past kickoff (the feed can lag a minute).
    const started = String(game.status ?? "pre") !== "pre" || (game.kickoff ? Date.parse(game.kickoff) <= Date.now() : false);
    opponents.set(game.home_team, { opponent: game.away_team, home: true, kickoff: game.kickoff, started });
    opponents.set(game.away_team, { opponent: game.home_team, home: false, kickoff: game.kickoff, started });
  }
  return opponents;
}

async function priorPointsByPlayer(season: number, week: number) {
  const db = await admin();
  const prior = new Map<string, number>();
  for (let page = 0; page < 20; page += 1) {
    const { data } = await db
      .from("player_projections")
      .select("player_id, proj_ppr")
      .eq("season", season)
      .eq("week", week)
      .order("player_id")
      .range(page * 1000, page * 1000 + 999);
    const batch = data ?? [];
    for (const row of batch) {
      const points = Number(row.proj_ppr ?? 0);
      if (points > 0) prior.set(row.player_id, points);
    }
    if (batch.length < 1000) break;
  }
  return prior;
}

/**
 * Recent stat lines straight from the weekly stats table. (The usage table only
 * fills when its job runs; reading the source means a missed job can never
 * leave the model thinking everyone sat out.)
 */
const USAGE_KEYS = ["off_snp", "def_snp", "st_snp", "pass_att", "rush_att", "rec_tgt", "rec", "fga", "xpa", "fgm", "xpm", "sack", "int", "pts_allow", "yds_allow"];
/** Real participation, not just a roster "active" flag. */
export function playedForReal(stats: StatLine): boolean {
  return USAGE_KEYS.some((k) => Number(stats[k] ?? 0) > 0);
}

async function observedByPlayer(season: number, week: number) {
  const db = await admin();
  // Whole season so far: the model itself only reads the last LOOKBACK_WEEKS,
  // but styles, defense splits and hand-off history need every game.
  const from = 1;
  const observed = new Map<string, ObservedWeek[]>();
  for (let page = 0; page < 30; page += 1) {
    const { data } = await db
      .from("player_stats")
      .select("player_id, week, stats_json")
      .eq("season", season)
      .eq("season_type", "regular")
      .gte("week", from)
      .lt("week", week)
      // A fixed order: without one, pages read while live stats are being written can skip or repeat rows.
      .order("week")
      .order("player_id")
      .range(page * 1000, page * 1000 + 999);
    const batch = data ?? [];
    for (const row of batch) {
      const stats = (row.stats_json ?? {}) as StatLine;
      // Quiet weeks he actually played count as real games, so a two-week spike
      // is judged against the whole season's role. A bare "active" flag with no
      // snaps or touches is not a game: the feed marks injured/PUP players that
      // way, and counting those as zeros buried returning starters.
      if (!playedForReal(stats)) continue;
      const list = observed.get(row.player_id) ?? [];
      list.push({ week: row.week, stats });
      observed.set(row.player_id, list);
    }
    if (batch.length < 1000) break;
  }
  return observed;
}

export interface RebuildResult {
  season: number;
  week: number;
  players: number;
  modelVersion: string;
}

export interface ProjectedRow {
  playerId: string;
  position: string;
  team: string;
  opponent: string;
  points: number;
  stats: StatLine;
  confidence: ProjectionResult["confidence"];
  contributions: ProjectionResult["contributions"];
}

export interface WeekInputs {
  season: number;
  week: number;
  players: Array<{
    id: string;
    position: string;
    team: string;
    opponent: string;
    injuryStatus: string;
    priorPoints: number;
    /** Sleeper's weekly projection, when it has one. */
    anchorPoints: number | null;
    role: number;
    matchupRatio: number | null;
    impliedTotal: number | null;
    spread: number | null;
    /** Opponent's implied points (what a team defense should expect to allow). */
    oppImplied: number | null;
    windMph: number | null;
    precipPct: number | null;
    dome: boolean;
    bye: boolean;
    observed: ObservedWeek[];
    /** Games he has logged this season (all of them, not just the recent window). */
    seasonGames?: number;
    /** Observed usage style (mobile QB, deep WR…), null when unclear. */
    style: PlayerStyle | null;
    /** Opponent's edge vs this style beyond its overall position matchup. */
    styleEdge: number | null;
    /** The same player with the outside weekly number switched off (projection-shadow.ts). */
    own?: OwnInputs;
  }>;
  /** Teams whose game this week has kicked off: their saved numbers are final. */
  started?: Set<string>;
  /** Every game this season before `week`, for hand-off history. */
  seasonObserved: Map<string, ObservedWeek[]>;
  /** team → weeks it played before `week`. */
  teamWeeks: Map<string, number[]>;
  /** Season-to-date play-by-play context through week - 1. */
  pbp: PbpContext | null;
  /** Each team's depth chart order at running back (our player ids), when it could be read. */
  rbDepth?: Map<string, string[]>;
}

/** Opponent for every team in every week of the season. */
async function seasonSchedule(season: number) {
  const db = await admin();
  const { data } = await db.from("nfl_games").select("week, home_team, away_team").eq("season", season);
  const byTeamWeek = new Map<string, string>();
  for (const g of data ?? []) {
    const home = canonicalTeamCode(g.home_team ?? "") ?? g.home_team;
    const away = canonicalTeamCode(g.away_team ?? "") ?? g.away_team;
    byTeamWeek.set(`${home}|${g.week}`, away);
    byTeamWeek.set(`${away}|${g.week}`, home);
  }
  return byTeamWeek;
}

/**
 * ESPN depth chart quarterback order for every team, as our player ids (matched by ESPN id).
 * Saved for 3 hours, usable for a day. Empty map when ESPN can't be reached.
 */
async function depthCharts(): Promise<{ qb: Map<string, string[]>; rb: Map<string, string[]> }> {
  const { durableFeed } = await import("./lab-cache.server");
  type Row = [string, string[], string[]];
  const rows = await durableFeed<Row[]>("depth-charts:v2", 3 * 3600_000, 24 * 3600_000, async () => {
    const { espnJson } = await import("./espn-http.server");
    const base = "https://site.api.espn.com/apis/site/v2/sports/football/nfl";
    const list = await espnJson<any>(`${base}/teams`, { timeoutMs: 8_000 });
    const teams: Array<{ id: string; abbr: string }> = (list?.sports?.[0]?.leagues?.[0]?.teams ?? [])
      .map((t: any) => ({ id: String(t?.team?.id ?? ""), abbr: String(t?.team?.abbreviation ?? "") }))
      .filter((t: { id: string; abbr: string }) => t.id && t.abbr);
    const byTeam: Row[] = [];
    const ids = (athletes: unknown) => (Array.isArray(athletes) ? athletes.map((a: any) => String(a?.id ?? "")).filter(Boolean) : []);
    await Promise.all(teams.map(async (t) => {
      const d = await espnJson<any>(`${base}/teams/${t.id}/depthcharts`, { timeoutMs: 8_000 });
      for (const unit of d?.depthchart ?? []) {
        const qb = ids(unit?.positions?.qb?.athletes);
        if (qb.length) { byTeam.push([canonicalTeamCode(t.abbr) ?? t.abbr, qb, ids(unit?.positions?.rb?.athletes)]); break; }
      }
    }));
    if (byTeam.length < 20) throw new Error("depth charts incomplete");
    const db = await admin();
    const espnIds = [...new Set(byTeam.flatMap(([, q, r]) => [...q, ...r]))];
    const ours = new Map<string, string>();
    for (let i = 0; i < espnIds.length; i += 300) {
      const { data } = await db.from("nfl_players").select("id, espn_id").in("espn_id", espnIds.slice(i, i + 300));
      for (const r of (data ?? []) as Array<{ id: string; espn_id: string | null }>) ours.set(String(r.espn_id), r.id);
    }
    const mine = (list: string[]) => list.map((e) => ours.get(e)).filter((x): x is string => Boolean(x));
    return byTeam.map(([team, q, r]): Row => [team, mine(q), mine(r)]);
  });
  return { qb: new Map(rows.map(([t, q]) => [t, q])), rb: new Map(rows.map(([t, , r]) => [t, r])) };
}
async function qbDepthOrder(): Promise<Map<string, string[]>> {
  return (await depthCharts()).qb;
}

/**
 * Everything the model needs for one week, gathered once. Kept separate from
 * the maths so the learner can replay a week with different dials without
 * hitting the database again for every candidate.
 */
/** Backtests of past seasons: real schedule and each player's team that season. */
export type HistoricalOverride = { games: Array<{ week: number; home: string; away: string }>; teamOf: Map<string, string> };

/**
 * `asOf` (optional): use only games before that week, while still projecting `week`
 * (schedule, odds, weather stay `week`'s). Projection moves use it to rebuild a missed
 * "before" copy: next week's projection as it stood before this week's games.
 */
export async function gatherWeekInputs(
  season: number,
  week: number,
  hist?: HistoricalOverride,
  asOf?: number,
  ahead = 0,
  /** replay: a finished week rebuilt after the fact. Today's injury tags, depth chart and news don't apply to it. */
  opts: { replay?: boolean } = {},
): Promise<WeekInputs> {
  const db = await admin();
  const dataWeek = asOf && asOf < week ? asOf : week;
  const histSchedule = hist
    ? new Map<string, { opponent: string; home: boolean; kickoff?: string | null; started?: boolean }>(hist.games.filter((g) => g.week === week).flatMap((g): Array<[string, { opponent: string; home: boolean }]> => [[g.home, { opponent: g.away, home: true }], [g.away, { opponent: g.home, home: false }]]))
    : null;
  const [schedule, odds, weather, grades, prior, observed] = await Promise.all([
    histSchedule ?? scheduleFor(season, week),
    oddsByTeam(season, week),
    weatherByTeam(season, week),
    getGradeTable(season, DEFAULT_SCORING, dataWeek),
    priorPointsByPlayer(season, week),
    observedByPlayer(season, dataWeek),
  ]);
  const pbpBase = dataWeek > 1 ? await loadPbpContext(season, dataWeek - 1).catch(() => null) : null;
  // PFF layers only when the Site Admin switch allows PFF in public projections.
  const pffOn = await import("./pff-access.server").then((m) => m.pffPublic()).catch(() => true);
  const pffCtx = dataWeek > 1 && pffOn ? await loadPffContext(season, dataWeek - 1).catch(() => null) : null;
  const pbp: PbpContext | null = pbpBase || pffCtx ? { defense: {}, offense: {}, receivers: {}, ...(pbpBase ?? {}), ...(pffCtx ? { pff: pffCtx } : {}) } : null;

  // League-average points allowed per position, so a matchup can be compared.
  const averageAllowed = new Map<string, number>();
  for (const position of GRADE_POSITIONS) {
    const values: number[] = [];
    for (const team of schedule.keys()) {
      const allowed = grades.allowed(team, position);
      if (typeof allowed === "number" && allowed > 0) values.push(allowed);
    }
    if (values.length) averageAllowed.set(position, values.reduce((a, b) => a + b, 0) / values.length);
  }

  const players: Array<{ id: string; position: string; nfl_team: string; injury_status: string; proj_ppr: number; espn_id?: string | null }> = [];
  for (let page = 0; page < 20; page += 1) {
    const { data } = await db
      .from("nfl_players")
      .select("id, position, nfl_team, injury_status, proj_ppr, espn_id")
      .eq("is_fantasy", true)
      .eq("is_active", true)
      .order("id")
      .range(page * 1000, page * 1000 + 999);
    const batch = data ?? [];
    for (const row of batch) {
      players.push({
        id: row.id,
        position: (row.position ?? "").toUpperCase(),
        nfl_team: hist?.teamOf.get(row.id) ?? canonicalTeamCode(row.nfl_team ?? "") ?? "",
        injury_status: row.injury_status ?? "",
        proj_ppr: Number(row.proj_ppr ?? 0),
        espn_id: row.espn_id ?? null,
      });
    }
    if (batch.length < 1000) break;
  }
  // Refuse to build on a bad read (Dec 12, 2026 audit): a failed or empty read used to pass silently,
  // and the rebuild then saved a week where nobody had played a game. The previous numbers stand.
  if (!hist) {
    if (players.length < 300) throw new Error(`Projection rebuild refused: only ${players.length} players loaded`);
    if (dataWeek >= 4 && observed.size < 250) throw new Error(`Projection rebuild refused: game stats loaded for only ${observed.size} players`);
  }
  // A finished week rebuilt later: today's tags say nothing about who was healthy then.
  if (opts.replay) for (const p of players) p.injury_status = "";
  // News the report hasn't caught up with: "won't play until at least Week 14" keeps him out of every
  // week before that one, and a quarterback a team named its starter is the starter.
  const live = !hist && !opts.replay;
  const calls = live ? await import("./news-calls.server").then((m) => m.loadNewsCalls()).catch(() => null) : null;
  if (calls) {
    for (const p of players) {
      const hold = calls.holds[p.id];
      if (hold && hold.season === season && hold.until > week && availabilityMultiplier(p.injury_status) > 0) p.injury_status = "OUT";
    }
  }
  // Weeks after next (projection-ahead.ts): today's injury tag fades with distance, IR counts
  // its four-game minimum from when he went on the report.
  if (ahead > 0) {
    const { futureStatus } = await import("./projection-ahead");
    const hurt = players.filter((p) => p.injury_status && p.espn_id);
    const served = new Map<string, number>();
    if (hurt.length) {
      const { data: stints } = await pagedQuery(db.from("injury_stints").select("athlete_id, started_on").eq("sport", "nfl").is("returned_on", null), 3000);
      for (const st of (stints ?? []) as Array<{ athlete_id: string; started_on: string }>) {
        const weeks = Math.floor((Date.now() - Date.parse(st.started_on)) / (7 * 86_400_000));
        if (Number.isFinite(weeks)) served.set(String(st.athlete_id), Math.max(served.get(String(st.athlete_id)) ?? 0, weeks));
      }
    }
    for (const p of players) {
      if (p.injury_status) p.injury_status = futureStatus(p.injury_status, ahead, p.espn_id ? served.get(String(p.espn_id)) ?? null : null);
    }
  }


  // How much of a role each player really has. Depth position inside his own
  // team decides most of it; how recently he actually played adjusts it.
  // The stored season number is always a full-season total, so a backup's 35
  // is 2 points a week, not 35 a week.
  const seasonPrior = (p: (typeof players)[number]) => p.proj_ppr / 17;
  const priorFor = (p: (typeof players)[number]) => prior.get(p.id) ?? seasonPrior(p);
  // Depth order must compare like with like: season-long value for everyone,
  // never a weekly number against a season one.
  const rankScore = (p: (typeof players)[number]) => {
    const season = seasonPrior(p);
    return season > 0 ? season : (prior.get(p.id) ?? 0);
  };
  const depthRank = new Map<string, number>();
  const byUnit = new Map<string, Array<(typeof players)[number]>>();
  for (const p of players) {
    if (!p.nfl_team || !p.position) continue;
    const key = `${p.nfl_team}|${p.position}`;
    const list = byUnit.get(key) ?? [];
    list.push(p);
    byUnit.set(key, list);
  }
  for (const [, list] of byUnit) {
    list.sort((a, b) => rankScore(b) - rankScore(a));
    list.forEach((p, i) => depthRank.set(p.id, i + 1));
  }

  // Quarterbacks: one starter, and who it is decides everything. Use the market's weekly
  // number when posted, else ESPN's depth chart (skipping released/injured players), and
  // only then season projections (pickQbStarter). Backtests keep the old season ranking.
  const qbStarters = new Set<string>();
  const promoted = new Set<string>();
  /** Quarterbacks the market still prices as the starter after their team named someone else. */
  const demoted = new Set<string>();
  /** The starter with the outside weekly number switched off (the shadow model's pick). */
  const ownQbStarters = new Set<string>();
  const ownQbOrder = new Map<string, number>();
  const lastPasser = (list: Array<(typeof players)[number]>) => {
    let best: { id: string; week: number; att: number } | null = null;
    for (const q of list) {
      for (const w of observed.get(q.id) ?? []) {
        const att = Number(w.stats["pass_att"] ?? 0);
        if (att <= 0) continue;
        if (!best || w.week > best.week || (w.week === best.week && att > best.att)) best = { id: q.id, week: w.week, att };
      }
    }
    return best?.id ?? null;
  };
  {
    const depth = live ? await qbDepthOrder().catch(() => new Map<string, string[]>()) : new Map<string, string[]>();
    for (const [unit, list] of byUnit) {
      if (!unit.endsWith("|QB")) continue;
      const team = unit.slice(0, -3);
      const healthy = (id: string | null | undefined) => {
        const q = list.find((x) => x.id === id);
        return q && availabilityMultiplier(q.injury_status) >= 0.5 ? q : null;
      };
      const call = calls?.starters[team];
      const named = call && starterCallCovers(call.at, schedule.get(team)?.kickoff) ? healthy(call.id) : null;
      const espn = (depth.get(team) ?? []).map((id) => healthy(id)).find(Boolean) ?? null;
      const bySeason = [...list].filter((q) => healthy(q.id)).sort((a, b) => seasonPrior(b) - seasonPrior(a))[0] ?? null;
      const own = named ?? espn ?? healthy(lastPasser(list)) ?? bySeason;
      if (own) {
        ownQbStarters.add(own.id);
        [own, ...list.filter((q) => q.id !== own.id).sort((a, b) => rankScore(b) - rankScore(a))].forEach((q, i) => ownQbOrder.set(q.id, i + 1));
      }
    }
  }
  if (!hist) {
    const depth = await qbDepthOrder().catch(() => new Map<string, string[]>());
    const marketStarters: number[] = [];
    for (const [unit, list] of byUnit) {
      if (!unit.endsWith("|QB")) continue;
      const team = unit.slice(0, -3);
      let pick = pickQbStarter(
        list.map((p) => ({ id: p.id, available: availabilityMultiplier(p.injury_status), market: prior.get(p.id) ?? null, seasonPerGame: seasonPrior(p) })),
        depth.get(team) ?? [],
        STARTER_MARKET_FLOOR,
      );
      // The team said who starts: that beats a market number posted before the announcement.
      const call = calls?.starters[team];
      const named = call && starterCallCovers(call.at, schedule.get(team)?.kickoff) ? list.find((q) => q.id === call.id && availabilityMultiplier(q.injury_status) >= 0.5) : undefined;
      if (named && pick.starter !== named.id) {
        for (const q of list) if (q.id !== named.id && (prior.get(q.id) ?? 0) >= STARTER_MARKET_FLOOR) demoted.add(q.id);
        pick = { starter: named.id, order: [named.id, ...pick.order.filter((id) => id !== named.id)], source: "depth" };
      }
      if (!pick.starter) continue;
      pick.order.forEach((id, i) => depthRank.set(id, i + 1));
      qbStarters.add(pick.starter);
      const starter = list.find((p) => p.id === pick.starter);
      // Promoted: the starter has no weekly number, or one priced as a backup (posted before he was named).
      if (starter && (prior.get(starter.id) ?? 0) < STARTER_MARKET_FLOOR) promoted.add(starter.id);
    }
    // Starting point for a starter with no weekly number: never below 85% of a typical starter.
    for (const p of players) if (qbStarters.has(p.id) && !promoted.has(p.id)) marketStarters.push(prior.get(p.id) ?? seasonPrior(p));
    for (const id of promoted) {
      const p = players.find((x) => x.id === id);
      if (p) prior.set(id, newStarterPrior(seasonPrior(p), marketStarters));
    }
  }

  const playedRecently = new Map<string, number>();
  const recentFrom = Math.max(1, dataWeek - 3);
  for (const [playerId, weeks] of observed) {
    playedRecently.set(playerId, weeks.filter((w) => w.week >= recentFrom).length);
  }
  const recentWeeks = Math.max(0, Math.min(3, dataWeek - 1));

  /** Depth chart share of the position's snaps, by rank. */
  const DEPTH_SHARE: Record<string, number[]> = {
    QB: [1, 0.06, 0.02],
    RB: [1, 0.85, 0.5, 0.25, 0.12],
    WR: [1, 0.95, 0.85, 0.55, 0.3, 0.15],
    TE: [1, 0.55, 0.25, 0.12],
    K: [1, 0.05],
    DEF: [1, 0.05],
  };

  const roleFactor = (p: (typeof players)[number]) => {
    // The named starting QB plays the whole game, even if he hasn't played lately (just promoted).
    if (qbStarters.has(p.id)) return 1;
    const ladder = DEPTH_SHARE[p.position] ?? [1, 0.6, 0.3, 0.15];
    const rank = depthRank.get(p.id) ?? 1;
    const depth = ladder[Math.min(rank, ladder.length) - 1] ?? 0.08;
    if (recentWeeks === 0) return depth;
    // Someone who has not seen the field in three weeks is not the guy, whatever
    // the depth chart says; someone playing every week gets full credit.
    const rate = (playedRecently.get(p.id) ?? 0) / recentWeeks;
    return depth * (0.35 + 0.65 * Math.min(1, rate));
  };

  // Styles and defense-by-style edges, from this season's games before `week`.
  const seasonSched = hist
    ? new Map(hist.games.flatMap((g) => [[`${g.home}|${g.week}`, g.away], [`${g.away}|${g.week}`, g.home]] as const))
    : await seasonSchedule(season);
  const positionOf = new Map(players.map((p) => [p.id, p.position]));
  const teamOf = new Map(players.map((p) => [p.id, p.nfl_team]));
  const styles = new Map<string, PlayerStyle | null>();
  const allowedGames: AllowedGame[] = [];
  for (const [playerId, weeks] of observed) {
    const position = positionOf.get(playerId);
    const team = teamOf.get(playerId);
    if (!position || !team || !["QB", "RB", "WR", "TE"].includes(position)) continue;
    const style = playerStyle(position, weeks.map((w) => w.stats));
    styles.set(playerId, style);
    if (weeks.length < 3) continue;
    const pts = weeks.map((w) => neutralPoints(w.stats, position));
    const total = pts.reduce((a, b) => a + b, 0);
    weeks.forEach((w, i) => {
      const defense = seasonSched.get(`${team}|${w.week}`);
      if (!defense) return;
      allowedGames.push({
        defense,
        position,
        style,
        actual: pts[i]!,
        baseline: (total - pts[i]!) / (weeks.length - 1),
      });
    });
  }
  const edges = defenseStyleEdges(allowedGames);

  const teamWeeks = new Map<string, number[]>();
  for (const [key] of seasonSched) {
    const [team, w] = key.split("|");
    const wk = Number(w);
    if (!team || !(wk < dataWeek)) continue;
    const list = teamWeeks.get(team) ?? [];
    list.push(wk);
    teamWeeks.set(team, list);
  }
  for (const list of teamWeeks.values()) list.sort((a, b) => a - b);

  // The shadow model's view of each player (projection-shadow.ts): recent work decides the role.
  const work = (p: (typeof players)[number]) =>
    (observed.get(p.id) ?? []).filter((w) => w.week >= recentFrom).reduce((n, w) => n + Number(w.stats["rush_att"] ?? 0) + Number(w.stats["rec_tgt"] ?? 0) + Number(w.stats["pass_att"] ?? 0) + Number(w.stats["fga"] ?? 0) + Number(w.stats["xpa"] ?? 0), 0);
  const workRank = usageRanks(players.filter((p) => p.nfl_team && p.position).map((p) => ({ id: p.id, unit: `${p.nfl_team}|${p.position}`, usage: work(p), tiebreak: rankScore(p) })));
  const ownPriorOf = (p: (typeof players)[number]) => ownPrior(seasonPrior(p), (observed.get(p.id) ?? []).map((w) => neutralPoints(w.stats, p.position)));
  const ownStarterLevels = players.filter((p) => ownQbStarters.has(p.id) && (observed.get(p.id) ?? []).length >= OWN_PRIOR_GAMES).map(ownPriorOf);
  const ownFor = (p: (typeof players)[number]): OwnInputs => {
    const starter = ownQbStarters.has(p.id);
    const base = ownPriorOf(p);
    return {
      starter,
      // A starter with a backup's history starts from a typical starter, like the live model does.
      prior: starter && (observed.get(p.id) ?? []).length < OWN_PRIOR_GAMES ? newStarterPrior(base, ownStarterLevels) : base,
      role: ownRole({
        position: p.position,
        usageRank: p.position === "QB" ? ownQbOrder.get(p.id) ?? 3 : workRank.get(p.id) ?? 9,
        playedRecent: playedRecently.get(p.id) ?? 0,
        recentWeeks,
        qbStarter: starter,
      }),
    };
  };

  const lookbackFrom = Math.max(1, dataWeek - LOOKBACK_WEEKS);
  const out: WeekInputs["players"] = [];
  for (const player of players) {
    if (!GRADE_POSITIONS.includes(player.position as (typeof GRADE_POSITIONS)[number])) continue;
    const game = player.nfl_team ? schedule.get(player.nfl_team) : undefined;
    const opponent = game?.opponent ?? "";
    const allowed = opponent ? grades.allowed(opponent, player.position) : null;
    const average = averageAllowed.get(player.position) ?? null;
    const teamOdds = player.nfl_team ? odds.get(player.nfl_team) : undefined;
    const teamWeather = player.nfl_team ? weather.get(player.nfl_team) : undefined;
    const style = styles.get(player.id) ?? null;
    const opp = opponent ? (canonicalTeamCode(opponent) ?? opponent) : "";
    const edge = style && opp ? edges.get(`${opp}|${style}`) : undefined;

    out.push({
      id: player.id,
      position: player.position,
      team: player.nfl_team,
      opponent,
      injuryStatus: player.injury_status,
      priorPoints: priorFor(player),
      // A promoted starter's number is our baseline, not the market's, so it never anchors.
      anchorPoints: promoted.has(player.id) || demoted.has(player.id) ? null : prior.get(player.id) ?? null,
      // Sleeper's weekly number already prices in depth chart and role; only
      // players it doesn't project fall back to our own depth-chart guess.
      role: prior.has(player.id) && !promoted.has(player.id) && !demoted.has(player.id) ? 1 : roleFactor(player),
      own: ownFor(player),
      matchupRatio: allowed && average ? allowed / average : null,
      impliedTotal: teamOdds?.implied ?? null,
      spread: teamOdds?.spread ?? null,
      oppImplied: (opponent ? odds.get(canonicalTeamCode(opponent) ?? opponent)?.implied ?? odds.get(opponent)?.implied : null) ?? null,
      windMph: teamWeather?.windMph ?? null,
      precipPct: teamWeather?.precipPct ?? null,
      dome: teamWeather?.dome ?? false,
      bye: !game,
      // Games he left early are judged against his whole season, then dropped.
      observed: dropPartialGames(observed.get(player.id) ?? [], player.position).filter((w) => w.week >= lookbackFrom),
      seasonGames: (observed.get(player.id) ?? []).length,
      style,
      styleEdge: edge && edge.games >= 2 ? edge.edge : null,
    });
  }

  const started = new Set<string>();
  for (const [team, g] of schedule) if (g.started) started.add(team);
  const rbDepth = live ? await depthCharts().then((d) => d.rb).catch(() => new Map<string, string[]>()) : new Map<string, string[]>();
  return { season, week, players: out, seasonObserved: observed, teamWeeks, pbp, started, rbDepth };
}

/** Scale every counting stat in a line (pts_allow and gp untouched). */
function scaleStats(stats: StatLine, mult: number, keys?: string[]): StatLine {
  const out: StatLine = { ...stats };
  for (const [k, v] of Object.entries(stats)) {
    if (typeof v !== "number" || k === "gp" || k === "pts_allow" || k === "yds_allow") continue;
    if (keys && !keys.some((p) => k.startsWith(p))) continue;
    out[k] = Math.round(v * mult * 100) / 100;
  }
  return out;
}

/** Layers that read the opponent (not the player's own role). */
const OPPONENT_LAYERS = new Set<string>(["slot", "pace", "pressure", "trench"]);
/** Largest combined move the style and opponent layers may make, either way. */
export const OPPONENT_CAP = 0.12;
/** All extras together (layers, style, season context) move a market-anchored player at most this much. */
export const ANCHORED_EXTRA_CAP = 0.1;
/** A player with no game all season is projected only when the outside weekly number is at least this. */
export const NO_GAMES_MARKET_FLOOR = 3;

/** Pure replay: run the model over gathered inputs with a given set of dials. */
export function projectFromInputs(
  inputs: WeekInputs,
  params: Map<string, ModelParams> | null,
  opts: { style?: boolean; layers?: Partial<Record<LayerKey, boolean>> } = {},
): ProjectedRow[] {
  const useStyle = opts.style !== false;
  const lg = inputs.pbp ? leagueBaselines(inputs.pbp) : null;
  const rows: ProjectedRow[] = [];
  for (const player of inputs.players) {
    const result = projectPlayerWeek({
      position: player.position,
      priorPoints: player.priorPoints,
      observed: player.observed,
      throughWeek: inputs.week - 1,
      params: params?.get(player.position),
      anchorPoints: player.anchorPoints,
      context: {
        matchupRatio: player.matchupRatio,
        impliedTotal: player.impliedTotal,
        spread: player.spread,
        oppImplied: player.oppImplied,
        windMph: player.windMph,
        precipPct: player.precipPct,
        dome: player.dome,
        bye: player.bye,
        injuryStatus: player.injuryStatus,
        playProbability: player.role,
      },
    });
    let { points, stats } = result;
    const contributions = { ...result.contributions, notes: [...result.contributions.notes] };
    // Combined move from opponent-driven layers (style, slot/outside, pace,
    // pressure, trench). Each is capped on its own; together they are capped
    // too, because they partly measure the same defense the core matchup and
    // the market number already priced in.
    let oppRatio = 1;
    // Style-matched matchup: a slot-type receiver vs slot defense, a running
    // QB vs how this defense handles running QBs — on top of the position view.
    if (useStyle && player.styleEdge && points > 0 && Math.abs(player.styleEdge - 1) >= 0.02 && player.style) {
      const mult = player.styleEdge;
      stats = scaleStats(stats, mult);
      const next = Math.round(points * mult * 100) / 100;
      (contributions as unknown as Record<string, number>)["style"] = Math.round((next - points) * 100) / 100;
      contributions.notes.push(
        `${player.opponent} ${mult > 1 ? "has struggled against" : "has handled"} ${STYLE_LABEL[player.style]}`,
      );
      oppRatio *= points > 0 ? next / points : 1;
      points = next;
      contributions.total = points;
    }
    // Play-by-play layers (slot/outside, pace, red-zone/air share, pressure).
    if (inputs.pbp && lg && points > 0 && player.opponent && ["QB", "RB", "WR", "TE"].includes(player.position)) {
      const recent = player.observed.slice(-4);
      const per = (k: string) => recent.reduce((n, w) => n + Number(w.stats[k] ?? 0), 0) / Math.max(1, recent.length);
      const effects = layerEffects(
        inputs.pbp,
        {
          id: player.id,
          position: player.position,
          team: player.team,
          opponent: canonicalTeamCode(player.opponent) ?? player.opponent,
          touches: per("rush_att") + per("rec_tgt"),
          deep: player.style === "wr_deep",
          targets: per("rec_tgt"),
        },
        lg,
      );
      for (const e of effects) {
        if (opts.layers?.[e.key] === false) continue;
        let next = stats;
        for (const s of e.scale) next = scaleStats(next, s.mult, s.prefixes);
        const before = neutralPoints(stats, player.position);
        const ratio = before > 0 ? neutralPoints(next, player.position) / before : 1;
        const np = Math.round(points * ratio * 100) / 100;
        if (Math.abs(np - points) < 0.05) continue;
        (contributions as unknown as Record<string, number>)[e.key] = Math.round((np - points) * 100) / 100;
        if (e.note) contributions.notes.push(e.note);
        if (OPPONENT_LAYERS.has(e.key) && points > 0) oppRatio *= np / points;
        stats = next;
        points = np;
        contributions.total = points;
      }
    }
    if (points > 0 && (oppRatio > 1 + OPPONENT_CAP || oppRatio < 1 - OPPONENT_CAP)) {
      const allowed = Math.min(1 + OPPONENT_CAP, Math.max(1 - OPPONENT_CAP, oppRatio));
      const fix = allowed / oppRatio;
      stats = scaleStats(stats, fix);
      const np = Math.round(points * fix * 100) / 100;
      (contributions as unknown as Record<string, number>)["oppCap"] = Math.round((np - points) * 100) / 100;
      points = np;
      contributions.total = points;
    }
    rows.push({
      playerId: player.id,
      position: player.position,
      team: player.team,
      opponent: player.opponent,
      points,
      stats,
      confidence: result.confidence,
      contributions,
    });
  }
  return rows;
}

const RUSH_PREFIX = ["rush_"];
const REC_PREFIX = ["rec"];
/** Damping when the market projection may already reflect the news. */
const ANCHORED_HANDOFF = 0.75;

/**
 * Hand a downgraded player's carries and targets to the teammates who have
 * actually absorbed that work for this team. Carries move among RBs (and the
 * QB, if he runs); targets move among all pass catchers.
 */
export function applyHandoffs(inputs: WeekInputs, rows: ProjectedRow[], names: Map<string, string>, opts: { leadOnly?: boolean; rooms?: WatchRoom[] | undefined } = {}): number {
  const rowById = new Map(rows.map((r) => [r.playerId, r]));
  const byTeam = new Map<string, WeekInputs["players"]>();
  for (const p of inputs.players) {
    if (!p.team || p.bye || !["QB", "RB", "WR", "TE"].includes(p.position)) continue;
    const list = byTeam.get(p.team) ?? [];
    list.push(p);
    byTeam.set(p.team, list);
  }
  let touched = 0;
  for (const [team, members] of byTeam) {
    const weeks = inputs.teamWeeks.get(team) ?? [];
    const lastTwo = weeks.slice(-2);
    const games: UsageGame[] = [];
    for (const m of members)
      for (const w of inputs.seasonObserved.get(m.id) ?? [])
        games.push({
          playerId: m.id,
          week: w.week,
          carries: Number(w.stats["rush_att"] ?? 0),
          targets: Number(w.stats["rec_tgt"] ?? 0),
          passAttempts: Number(w.stats["pass_att"] ?? 0),
        });
    const unitFor = (positions: string[]): Array<UnitMember & { recentCarries: number; recentTargets: number }> =>
      members
        .filter((m) => positions.includes(m.position))
        .map((m) => {
          const row = rowById.get(m.id);
          const raw = 1 - availabilityMultiplier(m.injuryStatus);
          // Row already carries the availability cut; recover the healthy line.
          const healthy = raw >= 1 ? null : 1 / Math.max(0.05, 1 - raw);
          const lineCarries = Number(row?.stats["rush_att"] ?? 0) * (healthy ?? 1);
          const lineTargets = Number(row?.stats["rec_tgt"] ?? 0) * (healthy ?? 1);
          // For a ruled-out player the row is zero; fall back to recent usage.
          // Games he didn't finish are left out, so the game he got hurt in doesn't shrink the work he leaves behind.
          const recent = dropPartialGames(inputs.seasonObserved.get(m.id) ?? [], m.position).slice(-3);
          const avg = (k: string) => recent.reduce((n, w) => n + Number(w.stats[k] ?? 0), 0) / Math.max(1, recent.length);
          const mine = new Map((inputs.seasonObserved.get(m.id) ?? []).map((w) => [w.week, w]));
          const lastThree = weeks.slice(-3);
          const teamAvg = (k: string) => (lastThree.length >= 2 ? lastThree.reduce((n, wk) => n + Number(mine.get(wk)?.stats[k] ?? 0), 0) / lastThree.length : null);
          const activeRecently = (inputs.seasonObserved.get(m.id) ?? []).some((w) => lastTwo.includes(w.week));
          // Tagged healthy but not really here (projection-context dormantBack): no workload, old or projected.
          const idle = dormantBack({ lost: raw, activeRecently, anchorPoints: m.anchorPoints, teamGames: weeks.length });
          return {
            playerId: m.id,
            carries: idle ? 0 : lineCarries > 0 ? lineCarries : avg("rush_att"),
            targets: idle ? 0 : lineTargets > 0 ? lineTargets : avg("rec_tgt"),
            lost: raw,
            position: m.position,
            activeRecently,
            idle,
            // What he has really been getting: the team's last three games, a zero for any he missed.
            // (His own last three games would call a man just off IR a 15-carry back from September.)
            recentCarries: idle ? 0 : teamAvg("rush_att") ?? (lineCarries > 0 ? lineCarries : avg("rush_att")),
            recentTargets: idle ? 0 : teamAvg("rec_tgt") ?? (lineTargets > 0 ? lineTargets : avg("rec_tgt")),
          };
        });
    const rushUnit = unitFor(["RB"]).map((m) => ({ ...m, targets: 0, recent: m.recentCarries }));
    const recUnit = unitFor(["RB", "WR", "TE"]).map((m) => ({ ...m, carries: 0, recent: m.recentTargets }));
    const handoffs = [vacatedHandoff(rushUnit, games, weeks), vacatedHandoff(recUnit, games, weeks)];
    // Lead back newly out: the backs behind him get his real workload, not a capped nudge (projection-context handoffScale).
    const gone = leadsGone(rushUnit);
    const outBacks = new Set(rushUnit.filter((m) => m.lost >= 0.5 && m.activeRecently && m.carries >= REAL_WORK_CARRIES).map((m) => m.playerId));
    const recentOf = (id: string, k: string) => {
      const last = (inputs.seasonObserved.get(id) ?? []).slice(-3);
      return last.reduce((n, w) => n + Number(w.stats[k] ?? 0), 0) / Math.max(1, last.length);
    };
    // The team's backfield blueprint when its lead back is out (projection-context backfieldPlan).
    const plan = backfieldPlan(rushUnit, games, weeks, inputs.rbDepth?.get(team) ?? []);
    // The lead back's own production per carry and per target this season, and his usual targets.
    const leadLines = plan ? dropPartialGames(inputs.seasonObserved.get(plan.leadId) ?? [], "RB").map((w) => w.stats) : [];
    const leadRates = plan ? { rush: seasonRates(leadLines, "rush_att"), rec: seasonRates(leadLines, "rec_tgt") } : null;
    const leadTargets = plan ? unitFor(["RB"]).find((m) => m.playerId === plan.leadId)?.targets ?? 0 : 0;
    // A stand-in is never projected above the man he replaces: 95% of the lead's own average over his last five full games.
    const leadRecent = leadLines.slice(-5);
    const leadLevel = leadRecent.length >= 3 ? (leadRecent.reduce((n, l) => n + neutralPoints(l, "RB"), 0) / leadRecent.length) * 0.95 : 0;
    // What the model saw in this backfield, written on every back's card when one of them is newly out,
    // so a missing bump can be read off the card instead of guessed at (Dec 13, 2026).
    const newlyOut = rushUnit.filter((m) => m.lost >= 0.5 && m.activeRecently && m.carries >= 1);
    if (newlyOut.length) {
      const counted = rushUnit.filter((m) => (m.activeRecently || m.lost < 0.5) && !m.idle);
      const load = (m: (typeof rushUnit)[number]) => Math.max(0, m.lost >= 0.5 ? m.carries : m.recent);
      const total = counted.reduce((n, m) => n + load(m), 0);
      const who = (id: string) => names.get(id) || "a back";
      const list = [...counted].sort((a, b) => load(b) - load(a)).filter((m) => load(m) >= 0.5).slice(0, 5)
        .map((m) => `${who(m.playerId)} ${load(m).toFixed(0)}${m.lost >= 0.5 ? " (out)" : ""}`).join(", ");
      const idle = rushUnit.filter((m) => m.idle).map((m) => who(m.playerId));
      const top = [...newlyOut].sort((a, b) => b.carries - a.carries)[0]!;
      const share = total > 0 ? Math.round((top.carries / total) * 100) : 0;
      const verdict = gone.size
        ? `${who(top.playerId)} had ${share}% of them, so his job goes to the next man up.`
        : `${who(top.playerId)} had ${share}% of them and wasn't the clear lead, so his work is shared out among the others.`;
      const line = `Backfield carries a game lately: ${list}. ${verdict}${idle.length ? ` Not counted (no recent game, not expected back): ${idle.join(", ")}.` : ""}`;
      for (const m of rushUnit) {
        const row = rowById.get(m.playerId);
        if (!row || m.lost >= 0.5 || m.idle) continue;
        const c = row.contributions as unknown as { notes?: string[] };
        c.notes = [...(c.notes ?? []), line];
      }
    }
    // The room can't be handed more work than it has (projection-context workBudget). Zero when
    // this week's lines already hold the missing player's work, which is the usual case once the
    // outside feed has caught up with the news. The next man up is served first.
    const budget = { carries: workBudget(rushUnit, "carries"), targets: workBudget(recUnit, "targets") };
    for (const [mapIndex, map] of handoffs.entries()) {
      const ordered = [...map].sort(([a], [b]) => Number(plan?.successorId === b) - Number(plan?.successorId === a));
      for (const [playerId, h] of ordered) {
        const row = rowById.get(playerId);
        const p = members.find((m) => m.id === playerId);
        if (!row || !p || row.points <= 0) continue;
        const damp = p.anchorPoints ? ANCHORED_HANDOFF : 1;
        const before = row.points;
        let stats = row.stats;
        let held = false;
        const carries = Number(stats["rush_att"] ?? 0);
        const targets = Number(stats["rec_tgt"] ?? 0);
        // Extra work is capped at +60% of his own volume: a bigger role than that
        // is a new player, not a bump, and the market will move first.
        const leadGone = p.position === "RB" && h.from.some((f) => gone.has(f.playerId));
        // The accuracy check can switch ordinary bumps off (a questionable tag, a few targets). A back who is
        // ruled out and was getting real carries is not one of those: his work always goes to the backs
        // behind him. Dec 13, 2026: with the switch off and the lead rule a hair short, Ollie Gordon's 11
        // carries a game simply vanished and Jaylen Wright stayed at his backup number.
        const realWork = p.position === "RB" && h.from.some((f) => outBacks.has(f.playerId));
        if (opts.leadOnly && !leadGone && !realWork) continue;
        // In this team's blueprint (its lead back is out and this back is in the plan)?
        const inPlan = leadGone && plan ? plan.carries.get(playerId) : undefined;
        if (mapIndex === 0 && h.carries > 0 && carries > 0.5) {
          const scale = handoffScale({ line: carries, recent: recentOf(playerId, "rush_att"), extra: h.carries, damp, leadGone, kind: "carries" });
          // The carries this back should expect, never fewer than the plain hand-off gives.
          const want = inPlan != null ? Math.min(20, Math.max(carries * scale, inPlan)) : carries * scale;
          const grant = Math.min(Math.max(0, want - carries), budget.carries);
          budget.carries -= grant;
          held = held || want - carries - grant > 0.5;
          const target = carries + grant;
          // In the plan, the extra ones are valued at the job's rate, not his mop-up rate (inheritWork).
          if (grant > 0.05) stats = inPlan != null ? inheritWork(stats, "rush_att", target, leadRates?.rush ?? null) : scaleStats(stats, target / carries, RUSH_PREFIX);
        }
        if (mapIndex === 1 && h.targets > 0 && targets > 0.5) {
          const scale = handoffScale({ line: targets, recent: recentOf(playerId, "rec_tgt"), extra: h.targets, damp, leadGone, kind: "targets" });
          // The next man also takes most of the lead's passing-game role, by the same blueprint.
          const successor = Boolean(plan && leadGone && plan.successorId === playerId);
          const want = successor ? Math.min(7, Math.max(targets * scale, targets + leadTargets * plan!.topShare * SUCCESSOR_KEEP)) : targets * scale;
          const grant = Math.min(Math.max(0, want - targets), budget.targets);
          budget.targets -= grant;
          held = held || want - targets - grant > 0.5;
          const target = targets + grant;
          if (grant > 0.05) stats = successor ? inheritWork(stats, "rec_tgt", target, leadRates?.rec ?? null) : scaleStats(stats, target / targets, REC_PREFIX);
        }
        const oldNeutral = neutralPoints(row.stats, row.position);
        if (inPlan != null && leadLevel > 0) {
          const now = neutralPoints(stats, row.position);
          if (now > leadLevel && now > oldNeutral) stats = scaleStats(stats, Math.max(oldNeutral, leadLevel) / now);
        }
        const lift = oldNeutral > 0 ? neutralPoints(stats, row.position) / oldNeutral : 1;
        const next = Math.round(before * lift * 100) / 100;
        const c = row.contributions as unknown as Record<string, number> & { notes: string[]; total: number };
        const absent = [...h.from].sort((a, b) => b.carries + b.targets - (a.carries + a.targets))[0];
        const heldNote = `His number already includes most of ${absent ? names.get(absent.playerId) ?? "a teammate" : "a teammate"}'s ${mapIndex === 0 ? "carries" : "targets"} (the outside projection moved them), so little or none was added on top`;
        if (held && !(c.notes ?? []).includes(heldNote)) c.notes = [...(c.notes ?? []), heldNote];
        if (next - before < 0.1) continue;
        row.stats = stats;
        row.points = next;
        c["handoff"] = Math.round(((c["handoff"] ?? 0) + next - before) * 100) / 100;
        c.total = next;
        const top = [...h.from].sort((a, b) => b.carries + b.targets - (a.carries + a.targets))[0];
        if (top) {
          const parts = [
            top.carries >= 0.3 ? `${top.carries.toFixed(1)} carries` : "",
            top.targets >= 0.3 ? `${top.targets.toFixed(1)} targets` : "",
          ].filter(Boolean);
          c.notes = [...(c.notes ?? []), leadGone
            ? mapIndex === 0
              ? `+${(next - before).toFixed(1)} stepping in for ${names.get(top.playerId) ?? "the lead back"}: about ${Math.round(Number(stats["rush_att"] ?? 0))} carries, up from ${Math.round(carries)}${plan ? (plan.successorId === playerId ? ` (next man up; this team gives its top back about ${Math.round(plan.topShare * 100)}% of the carries)` : " (relief role behind the next man up)") : ""}`
              : `+${(next - before).toFixed(1)} from ${names.get(top.playerId) ?? "the lead back"}'s passing-game work: about ${Number(stats["rec_tgt"] ?? 0).toFixed(1)} targets, up from ${targets.toFixed(1)}`
            : `+${(next - before).toFixed(1)} from ${names.get(top.playerId) ?? "a teammate"}'s lost work (${parts.join(", ")})`];
        }
        touched += 1;
      }
    }
    // The safety net (projection-context backfieldSafetyNet): whatever the steps above did or didn't
    // do, a newly-out back's carries have to show up on the backs who are playing.
    const carriesNow = new Map(rushUnit.map((m) => [m.playerId, Number(rowById.get(m.playerId)?.stats["rush_att"] ?? 0)]));
    const roomShare = plan?.topShare ?? topBackShare(games, weeks, new Set(rushUnit.map((m) => m.playerId))).share;
    const net = backfieldSafetyNet(rushUnit, carriesNow, roomShare);
    if (net) {
      const outTop = rushUnit.filter((m) => m.lost >= 0.5 && m.activeRecently).sort((a, b) => b.carries - a.carries)[0];
      const outRates = outTop ? seasonRates(dropPartialGames(inputs.seasonObserved.get(outTop.playerId) ?? [], "RB").map((w) => w.stats), "rush_att") : null;
      for (const [playerId, target] of net) {
        const row = rowById.get(playerId);
        if (!row || row.points <= 0) continue;
        const had = Number(row.stats["rush_att"] ?? 0);
        const stats = inheritWork(row.stats, "rush_att", target, outRates);
        const oldNeutral = neutralPoints(row.stats, row.position);
        const lift = oldNeutral > 0 ? neutralPoints(stats, row.position) / oldNeutral : 1;
        const before = row.points;
        const next = Math.round(before * lift * 100) / 100;
        if (next - before < 0.1) continue;
        row.stats = stats;
        row.points = next;
        const c = row.contributions as unknown as Record<string, number> & { notes: string[]; total: number };
        c["handoff"] = Math.round(((c["handoff"] ?? 0) + next - before) * 100) / 100;
        c.total = next;
        c.notes = [...(c.notes ?? []), `+${(next - before).toFixed(1)} carries check: with ${outTop ? names.get(outTop.playerId) || "a back" : "a back"} out, this backfield was projected short of its usual work, so about ${Math.round(target)} carries, up from ${Math.round(had)}`];
        carriesNow.set(playerId, target);
        touched += 1;
      }
    }
    // The finished room, for the watchdog (projection-guard.ts).
    if (opts.rooms && rushUnit.some((m) => m.carries >= 1))
      opts.rooms.push({
        team,
        backs: rushUnit.map((m) => ({
          name: names.get(m.playerId) || "A back",
          usual: m.lost >= 0.5 ? m.carries : m.recent,
          lost: m.lost,
          activeRecently: m.activeRecently,
          idle: Boolean(m.idle),
          projected: Number(rowById.get(m.playerId)?.stats["rush_att"] ?? 0),
        })),
      });
    // The same read for the passing game: flagged for the admin only, no number is changed
    // (the outside feed usually moves a missing receiver's targets itself).
    if (opts.rooms && recUnit.some((m) => m.lost >= 0.5 && m.activeRecently && m.targets >= 4))
      opts.rooms.push({
        team,
        kind: "targets",
        backs: recUnit.map((m) => ({
          name: names.get(m.playerId) || "A pass catcher",
          usual: m.lost >= 0.5 ? m.targets : m.recent,
          lost: m.lost,
          activeRecently: m.activeRecently,
          idle: Boolean(m.idle),
          projected: Number(rowById.get(m.playerId)?.stats["rec_tgt"] ?? 0),
        })),
      });
  }
  return touched;
}

const REC_YARDS = ["rec_yd", "rec_td"];

/**
 * Starter QB downgraded: his receivers are re-scaled by how efficient the
 * backup has actually been per throw (pulled toward a typical backup when he
 * has barely played). Only for a new absence — once the backup has started,
 * the receivers' own recent games already reflect him.
 */
export function applyQbChange(inputs: WeekInputs, rows: ProjectedRow[], names: Map<string, string>): number {
  const rowById = new Map(rows.map((r) => [r.playerId, r]));
  const byTeam = new Map<string, WeekInputs["players"]>();
  for (const p of inputs.players) {
    if (!p.team || p.bye || !["QB", "RB", "WR", "TE"].includes(p.position)) continue;
    const list = byTeam.get(p.team) ?? [];
    list.push(p);
    byTeam.set(p.team, list);
  }
  let touched = 0;
  for (const [team, members] of byTeam) {
    const qbs = members.filter((m) => m.position === "QB").sort((a, b) => b.priorPoints - a.priorPoints);
    const starter = qbs[0];
    if (!starter) continue;
    const lost = 1 - availabilityMultiplier(starter.injuryStatus);
    if (lost < 0.5) continue;
    const lastTwo = (inputs.teamWeeks.get(team) ?? []).slice(-2);
    const starterGames = inputs.seasonObserved.get(starter.id) ?? [];
    if (!starterGames.some((w) => lastTwo.includes(w.week))) continue;
    const backup = qbs.slice(1).find((q) => availabilityMultiplier(q.injuryStatus) >= 0.9);
    if (!backup) continue;
    const factor = backupQbFactor(
      starterGames.map((w) => w.stats),
      (inputs.seasonObserved.get(backup.id) ?? []).map((w) => w.stats),
    );
    if (factor === null) continue;
    // Doubtful counts as Out (availabilityMultiplier is 0 for both), so the whole effect applies.
    const mult = 1 - (1 - factor) * Math.min(1, lost);
    if (Math.abs(mult - 1) < 0.02) continue;
    for (const m of members) {
      if (m.position === "QB") continue;
      const row = rowById.get(m.id);
      if (!row || row.points <= 0) continue;
      const stats = scaleStats(row.stats, mult, REC_YARDS);
      const oldNeutral = neutralPoints(row.stats, row.position);
      const lift = oldNeutral > 0 ? neutralPoints(stats, row.position) / oldNeutral : 1;
      const next = Math.round(row.points * lift * 100) / 100;
      const delta = next - row.points;
      if (Math.abs(delta) < 0.1) continue;
      row.stats = stats;
      row.points = next;
      const c = row.contributions as unknown as Record<string, number> & { notes: string[]; total: number };
      c["qb"] = Math.round(((c["qb"] ?? 0) + delta) * 100) / 100;
      c.total = next;
      const who = names.get(backup.id) || "the backup";
      const pct = Math.round(factor * 100);
      c.notes = [
        ...(c.notes ?? []),
        `${delta > 0 ? "+" : ""}${delta.toFixed(1)} with ${who} at QB for ${names.get(starter.id) || "the starter"} (${pct}% of the starter's efficiency per throw)`,
      ];
      touched += 1;
    }
  }
  return touched;
}

const SWITCH_CATCHERS = ["WR", "TE", "RB"];
/** Sleeper must project a QB at least this high to call him the starter. */
const STARTER_MARKET_FLOOR = 8;

/**
 * New starter at QB — a trade, a signing, a starter back from injury. The team's
 * starter is whoever the market (Sleeper's weekly number) projects as one; when
 * he isn't the QB who took the dropbacks in the team's latest game, each pass
 * catcher's receiving is re-scaled by his own history with the new QB (QB
 * splits), pulled toward "no change" for few games together and filled in by
 * the splits outlook when they've barely played together. Half the move when
 * the market number is in (it prices big QB news fast); capped at ±20%.
 * A hurt starter's backup stays applyQbChange's job.
 */
export async function applyQbSwitch(inputs: WeekInputs, rows: ProjectedRow[], names: Map<string, string>): Promise<number> {
  const rowById = new Map(rows.map((r) => [r.playerId, r]));
  const byTeam = new Map<string, WeekInputs["players"]>();
  for (const p of inputs.players) {
    if (!p.team || p.bye || !["QB", ...SWITCH_CATCHERS].includes(p.position)) continue;
    const team = canonicalTeamCode(p.team) ?? p.team;
    (byTeam.get(team) ?? byTeam.set(team, []).get(team)!).push(p);
  }
  const plans: Array<{ team: string; starter: WeekInputs["players"][number]; members: WeekInputs["players"] }> = [];
  for (const [team, members] of byTeam) {
    const qbs = members.filter((m) => m.position === "QB");
    const starter = qbs
      .filter((q) => availabilityMultiplier(q.injuryStatus) >= 0.9 && (q.anchorPoints ?? 0) >= STARTER_MARKET_FLOOR)
      .sort((a, b) => (b.anchorPoints ?? 0) - (a.anchorPoints ?? 0))[0];
    if (!starter) continue;
    // Exactly the case applyQbChange handles (his usual starter just got hurt after
    // playing the last two weeks): leave it there so the move isn't counted twice.
    const usualTop = [...qbs].sort((a, b) => b.priorPoints - a.priorPoints)[0];
    if (usualTop && usualTop.id !== starter.id && availabilityMultiplier(usualTop.injuryStatus) < 0.5) {
      const lastTwo = (inputs.teamWeeks.get(usualTop.team) ?? []).slice(-2);
      if ((inputs.seasonObserved.get(usualTop.id) ?? []).some((w) => lastTwo.includes(w.week))) continue;
    }
    plans.push({ team, starter, members });
  }
  if (!plans.length) return 0;

  const db = await admin();
  const { data } = await db.from("nfl_players").select("id, espn_id, full_name").in("id", plans.map((p) => p.starter.id));
  const qbRows = (data ?? []) as Array<{ id: string; espn_id: string | null; full_name: string | null }>;
  const espnOf = new Map<string, string | null>(qbRows.map((r) => [r.id, r.espn_id]));
  for (const r of qbRows) if (r.full_name) names.set(r.id, r.full_name);
  const { lastTeamStarters, getQbSplitsView } = await import("./qb-splits.server");
  const { starters: last, gsisByEspn } = await lastTeamStarters(
    inputs.season,
    plans.map((p) => p.team),
    [...espnOf.values()].filter((e): e is string => Boolean(e)),
  );

  let touched = 0;
  for (const plan of plans) {
    const espn = espnOf.get(plan.starter.id);
    const gsis = espn ? gsisByEspn.get(espn) : undefined;
    const thrower = last.get(plan.team);
    // No NFL passing on record for the new starter, stale game lines, or the same QB: nothing to say.
    if (!gsis || !thrower || thrower.week < inputs.week - 3 || thrower.gsis === gsis) continue;
    const who = names.get(plan.starter.id) || "the new starter";
    for (const m of plan.members) {
      if (!SWITCH_CATCHERS.includes(m.position)) continue;
      const row = rowById.get(m.id);
      if (!row || row.points <= 0) continue;
      let view: Awaited<ReturnType<typeof getQbSplitsView>>;
      try {
        view = await getQbSplitsView(m.id, DEFAULT_SCORING, plan.starter.id);
      } catch {
        continue;
      }
      const splits = view?.splits?.splits ?? [];
      const together = splits.find((s) => s.qb.id === gsis) ?? null;
      const withThrower = splits.find((s) => s.qb.id === thrower.gsis) ?? null;
      const usualId = view?.usual?.id ?? null;
      const usual = usualId ? splits.find((s) => s.qb.id === usualId) ?? null : null;
      // Baseline: the QB who has been throwing to him; his usual QB if they've barely played together.
      const recent = withThrower && withThrower.games >= 2 ? withThrower : usual;
      if (!recent || recent.qb.id === gsis) continue;
      const outlook = recent === usual ? view?.choices.find((c) => c.qb.id === gsis)?.outlook ?? null : null;
      const usualValue = usual ? receivingValue(usual.sum) : 0;
      const outlookRatio = outlook && usualValue > 0 ? receivingValue({ rec: outlook.line.rec, recYd: outlook.line.recYd, recTd: outlook.line.recTd }) / usualValue : null;
      const res = qbSwitchMultiplier({
        together: together ? { ...together.sum, games: together.games } : null,
        recent: { ...recent.sum, games: recent.games },
        outlookRatio,
        anchored: m.anchorPoints !== null,
      });
      if (!res) continue;
      const stats = scaleStats(row.stats, res.mult, REC_PREFIX);
      const oldNeutral = neutralPoints(row.stats, row.position);
      const lift = oldNeutral > 0 ? neutralPoints(stats, row.position) / oldNeutral : 1;
      const next = Math.round(row.points * lift * 100) / 100;
      const delta = next - row.points;
      if (Math.abs(delta) < 0.1) continue;
      row.stats = stats;
      row.points = next;
      const c = row.contributions as unknown as Record<string, number> & { notes: string[]; total: number };
      c["qbSwitch"] = Math.round(((c["qbSwitch"] ?? 0) + delta) * 100) / 100;
      c.total = next;
      const basis = together
        ? `${together.games} game${together.games === 1 ? "" : "s"} together: ${together.sum.recYd} rec yds/g vs ${recent.sum.recYd} with ${recent.qb.name}`
        : `from ${who}'s offenses vs ${recent.qb.name}'s`;
      c.notes = [...(c.notes ?? []), `${delta > 0 ? "+" : ""}${delta.toFixed(1)} with ${who} taking over at QB (${basis})`];
      touched += 1;
    }
  }
  return touched;
}

export interface FactorFlags {
  style: boolean;
  handoff: boolean;
  qb: boolean;
  qbSwitch: boolean;
  slot: boolean;
  pace: boolean;
  volume: boolean;
  pressure: boolean;
  routes: boolean;
  trench: boolean;
}
const ALL_ON: FactorFlags = { style: true, handoff: true, qb: true, qbSwitch: true, slot: true, pace: true, volume: true, pressure: true, routes: true, trench: true };

const FACTOR_KEY = "projection_factors";

export async function loadFactorFlags(): Promise<FactorFlags> {
  try {
    const db = await admin();
    const { data } = await db.from("site_settings").select("value").eq("key", FACTOR_KEY).maybeSingle();
    const v = ((data?.value ?? {}) as { flags?: Partial<FactorFlags> }).flags ?? {};
    const out = { ...ALL_ON };
    for (const k of Object.keys(out) as (keyof FactorFlags)[]) out[k] = v[k] !== false;
    return out;
  } catch {
    return { ...ALL_ON };
  }
}

export interface FactorReport {
  checkedAt: string;
  throughWeek: number;
  flags: FactorFlags;
  factors: Array<{ factor: keyof FactorFlags; sample: number; maeWith: number | null; maeWithout: number | null; keep: boolean }>;
}

/**
 * Score each new factor on the last finished weeks: does the projection miss
 * by less with it than without it? Style is replayed from that week's inputs;
 * hand-offs and QB changes are read off what we actually projected then (the
 * injury report of the time can't be replayed). A factor that hurts is off.
 */
export async function checkFactors(season: number, throughWeek: number, opts: { force?: boolean } = {}): Promise<FactorReport> {
  const db = await admin();
  // Once per finished week (re-checked after 20 hours for stat corrections). This used to run in
  // full on every scheduled rebuild: three whole weeks of inputs re-read each time for the same answer.
  if (!opts.force) {
    const last = await factorReport().catch(() => null);
    if (last && last.throughWeek === throughWeek && (last as FactorReport & { season?: number }).season === season && Date.now() - Date.parse(last.checkedAt) < 20 * 3_600_000) return last;
  }
  const weeks = [throughWeek - 2, throughWeek - 1, throughWeek].filter((w) => w >= 2);
  const replayed: Record<"style" | LayerKey, FactorSample[]> = { style: [], slot: [], pace: [], volume: [], pressure: [], routes: [], trench: [] };
  const stored: Record<"handoff" | "qb" | "qbSwitch", FactorSample[]> = { handoff: [], qb: [], qbSwitch: [] };
  for (const week of weeks) {
    const actual = new Map<string, number>();
    for (let page = 0; page < 10; page += 1) {
      const { data } = await db
        .from("player_stats")
        .select("player_id, pts_ppr, stats_json")
        .eq("season", season)
        .eq("week", week)
        .eq("season_type", "regular")
        .order("player_id")
        .range(page * 1000, page * 1000 + 999);
      // Only players who took the field: a row for someone who sat is not a projection miss a factor could fix.
      for (const r of data ?? []) if (playedForReal((r.stats_json ?? {}) as StatLine)) actual.set(r.player_id, Number(r.pts_ppr ?? 0));
      if ((data ?? []).length < 1000) break;
    }
    if (!actual.size) continue;
    // replay: that week as it was, not with today's injury tags (a player hurt since then was being
    // projected at zero for games he played, and dropped out of the check).
    const inputs = await gatherWeekInputs(season, week, undefined, undefined, 0, { replay: true });
    const on = projectFromInputs(inputs, null);
    for (const row of on) {
      const real = actual.get(row.playerId);
      if (real === undefined) continue;
      const c = row.contributions as unknown as Record<string, number>;
      for (const k of ["style", ...LAYER_KEYS] as const) {
        const d = Number(c[k] ?? 0);
        if (d) replayed[k].push({ actual: real, withFactor: row.points, withoutFactor: row.points - d });
      }
    }
    const { data: past } = await pagedQuery(db
      .from("player_projections_app")
      .select("player_id, points_ppr, contributions")
      .eq("season", season)
      .eq("week", week), 5000);
    for (const r of past ?? []) {
      const real = actual.get(r.player_id);
      if (real === undefined) continue;
      const c = (r.contributions ?? {}) as Record<string, number>;
      for (const k of ["handoff", "qb", "qbSwitch"] as const) {
        const d = Number(c[k] ?? 0);
        if (!d) continue;
        const points = Number(r.points_ppr ?? 0);
        stored[k].push({ actual: real, withFactor: points, withoutFactor: points - d });
      }
    }
  }
  const factors: FactorReport["factors"] = [
    { factor: "style", ...judgeFactor(replayed.style) },
    { factor: "handoff", ...judgeFactor(stored.handoff) },
    { factor: "qb", ...judgeFactor(stored.qb) },
    { factor: "qbSwitch", ...judgeFactor(stored.qbSwitch) },
    ...LAYER_KEYS.map((k) => ({ factor: k, ...judgeFactor(replayed[k], PRIOR_EVIDENCE[k]) })),
  ];
  const flags = { ...ALL_ON };
  for (const f of factors) flags[f.factor] = f.keep;
  const report: FactorReport & { season: number } = { checkedAt: new Date().toISOString(), season, throughWeek, flags, factors };
  await db
    .from("site_settings")
    .upsert({ key: FACTOR_KEY, value: report as never, updated_at: report.checkedAt }, { onConflict: "key" });
  return report;
}

export async function factorReport(): Promise<FactorReport | null> {
  const db = await admin();
  const { data } = await db.from("site_settings").select("value").eq("key", FACTOR_KEY).maybeSingle();
  const v = data?.value as FactorReport | undefined;
  return v?.factors ? v : null;
}

/**
 * Recompute and cache our projections for every fantasy-relevant player in a
 * week, using whatever the engine has learned so far.
 */
/** Rows the rebuild would save, for callers that only want to look (projection moves). */
export type RebuiltRow = { playerId: string; position: string; team: string; opponent: string; stats: StatLine; contributions: Record<string, unknown> };

export async function rebuildProjections(season: number, week: number): Promise<RebuildResult> {
  const { rows: _rows, ...result } = await rebuildCore(season, week, {});
  return result;
}

/** The rebuild without saving: rows as they'd stand using only games before `asOf`. */
export async function projectWeekRows(season: number, week: number, asOf: number): Promise<RebuiltRow[]> {
  return (await rebuildCore(season, week, { asOf, write: false })).rows ?? [];
}

/**
 * A week after next, with today's data (games through `asOf − 1`): same model, that week's
 * opponent, injury tags faded by distance (projection-ahead.ts). Nothing is saved here.
 */
export async function projectAheadRows(season: number, week: number, asOf: number): Promise<RebuiltRow[]> {
  return (await rebuildCore(season, week, { asOf, write: false, ahead: Math.max(1, week - asOf) })).rows ?? [];
}

/**
 * Everything between the week's inputs and finished rows: the core model, the season-in-context
 * step, hand-offs, quarterback changes and the no-games rule. Run once for the live projection and
 * once for the shadow (same steps, inputs without the outside weekly number).
 */
async function runModel(
  inputs: WeekInputs,
  params: Map<string, ModelParams> | null,
  flags: FactorFlags,
  season: number,
  dataWeek: number,
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  memo: { rates?: Promise<any>; rooms?: WatchRoom[] | undefined },
): Promise<ProjectedRow[]> {
  const db = await admin();
  const projected = projectFromInputs(inputs, params, { style: flags.style, layers: flags });

  // Season-in-context outlook (cut-short games, TD regression, usage, NGS)
  // moves each weekly level; matchup and availability shape stays intact.
  try {
    const [{ seasonContextRates }, { DEFAULT_SETTINGS }, { contextAdjustedWeekly }] = await Promise.all([
      import("./player-value.server"),
      import("./league-settings"),
      import("./ros-context"),
    ]);
    const rates = await (memo.rates ??= seasonContextRates(DEFAULT_SETTINGS, season, dataWeek));
    const anchorOf = new Map(inputs.players.map((p) => [p.id, p.anchorPoints]));
    for (const row of projected) {
      const ctx = rates.get(row.playerId);
      if (!ctx || row.points <= 0) continue;
      // His job changed (Dec 12, 2026 audit): when the outside weekly number is far from his season
      // level, a backup is starting or a starter lost his job. Pulling him back toward the season
      // (up to 20%) was wrong for exactly those players, so this step sits out.
      if (roleChanged(anchorOf.get(row.playerId), ctx.rate)) continue;
      // Compare healthy level with healthy level: the model's base is before
      // matchup, script and injury, so those cuts survive the context step.
      const next = contextAdjustedWeekly(row.points, ctx.rate, ctx.healthyGames, row.contributions.base);
      const ratio = next / row.points;
      if (Math.abs(ratio - 1) < 0.005) continue;
      const stats: Record<string, number> = {};
      for (const [k, v] of Object.entries(row.stats as Record<string, number>))
        stats[k] = typeof v === "number" && k !== "gp" && k !== "pts_allow" && k !== "yds_allow" ? Math.round(v * ratio * 100) / 100 : v;
      row.stats = stats as never;
      (row.contributions as unknown as Record<string, number>)["context"] = Math.round((next - row.points) * 100) / 100;
      row.points = next;
    }
  } catch (err) {
    console.error("[projections] context blend skipped", err);
  }

  // Extras on top of the market number (Dec 19, 2026, Cory: Tee Higgins at 23, over Ja'Marr Chase). After the
  // model lines up with the outside weekly number, the layers, style edge and season context were added with
  // no overall limit, and much of what they measure the market already priced. Together they now move an
  // anchored player at most ANCHORED_EXTRA_CAP either way. Unanchored players and role changes keep them.
  {
    const anchorOf = new Map(inputs.players.map((p) => [p.id, p.anchorPoints]));
    for (const row of projected) {
      const c = row.contributions as unknown as Record<string, number>;
      const anchor = anchorOf.get(row.playerId);
      if (anchor == null || row.points <= 0 || !Number.isFinite(c["market"])) continue;
      const model = ["base", "matchup", "gameScript", "weather", "market", "availability", "calibration"].reduce((n, k) => n + (Number(c[k]) || 0), 0);
      if (!(model > 0)) continue;
      const lo = model * (1 - ANCHORED_EXTRA_CAP);
      const hi = model * (1 + ANCHORED_EXTRA_CAP);
      if (row.points >= lo && row.points <= hi) continue;
      const next = Math.round(Math.min(hi, Math.max(lo, row.points)) * 100) / 100;
      const ratio = next / row.points;
      const stats: Record<string, number> = {};
      for (const [k, v] of Object.entries(row.stats as Record<string, number>))
        stats[k] = typeof v === "number" && k !== "gp" && k !== "pts_allow" && k !== "yds_allow" ? Math.round(v * ratio * 100) / 100 : v;
      row.stats = stats as never;
      c["extrasCap"] = Math.round((next - row.points) * 100) / 100;
      row.points = next;
      row.contributions.total = next;
    }
  }

  // Downgraded players' work goes to the teammates who really absorb it.
  try {
    // Hurt players and every running back (the backfield note names each back).
    const hurt = inputs.players.filter((p) => availabilityMultiplier(p.injuryStatus) < 0.95 || ["RB", "WR", "TE"].includes(p.position)).map((p) => p.id);
    const names = new Map<string, string>();
    for (let i = 0; i < hurt.length; i += 300) {
      const { data } = await db.from("nfl_players").select("id, full_name").in("id", hurt.slice(i, i + 300));
      for (const r of data ?? []) names.set(r.id, r.full_name ?? "");
    }
    applyHandoffs(inputs, projected, names, { leadOnly: !flags.handoff, rooms: memo.rooms });
    if (flags.qb) {
      const qbs = inputs.players.filter((p) => p.position === "QB").map((p) => p.id);
      for (let i = 0; i < qbs.length; i += 300) {
        const { data } = await db.from("nfl_players").select("id, full_name").in("id", qbs.slice(i, i + 300));
        for (const r of data ?? []) names.set(r.id, r.full_name ?? "");
      }
      applyQbChange(inputs, projected, names);
    }
  } catch (err) {
    console.error("[projections] hand-off skipped", err);
  }
  // A new starter at QB (trade, signing, back from injury) re-scales his pass catchers.
  if (flags.qbSwitch) {
    try {
      await applyQbSwitch(inputs, projected, new Map());
    } catch (err) {
      console.error("[projections] QB switch skipped", err);
    }
  }

  // No sign he'll play (Nov 29, 2026, Cory: Brandon Aiyuk projected after signing mid-season):
  // a player who hasn't logged a game all season, once his team has played a few, gets a
  // projection only when the outside weekly projection expects him to play. Without a game
  // there's no role, target share or snap count for the model to work from, and its fallback
  // (preseason value) would hand him points for a game he probably sits.
  if (dataWeek >= 4) {
    const byId = new Map(inputs.players.map((p) => [p.id, p]));
    for (const row of projected) {
      const p = byId.get(row.playerId);
      if (!p || p.position === "DEF" || p.position === "K" || row.points <= 0) continue;
      if ((p.seasonGames ?? p.observed.length) > 0) continue;
      // The named starting quarterback plays, games this season or not (a third-stringer promoted
      // by injury, a rookie getting his first start). Only a starter has a full QB role.
      if (p.position === "QB" && p.role >= 1) continue;
      // "Expects him to play" means a real part (3+), not a token number: a 0.6 kept Aiyuk on the board
      // after the Commanders said he'd sit until at least Week 14 (Nov 30, 2026).
      if (p.anchorPoints != null && p.anchorPoints >= NO_GAMES_MARKET_FLOOR) continue;
      const zero: Record<string, number> = {};
      for (const [k, v] of Object.entries(row.stats as Record<string, number>)) zero[k] = k === "gp" ? 0 : typeof v === "number" ? 0 : v;
      row.stats = zero as never;
      (row.contributions as unknown as Record<string, unknown>)["noRole"] = -Math.round(row.points * 100) / 100;
      row.points = 0;
    }
  }

  return projected;
}

async function rebuildCore(
  season: number,
  week: number,
  opts: { asOf?: number | undefined; write?: boolean | undefined; ahead?: number | undefined },
): Promise<RebuildResult & { rows?: RebuiltRow[] }> {
  const db = await admin();
  const { loadParams } = await import("./projection-params.server");
  const dataWeek = opts.asOf && opts.asOf < week ? opts.asOf : week;
  const [inputs, params] = await Promise.all([gatherWeekInputs(season, week, undefined, opts.asOf, opts.ahead ?? 0), loadParams(season, week)]);
  const flags = await loadFactorFlags();
  const memo: Parameters<typeof runModel>[5] = { rooms: [] };
  const projected = await runModel(inputs, params, flags, season, dataWeek, memo);
  // Only the real run feeds the watchdog; the shadow runs below reuse memo for its cached rates.
  const rooms = memo.rooms ?? [];
  memo.rooms = undefined;

  if (opts.write === false) {
    return {
      season, week, players: projected.length, modelVersion: PROJECTION_MODEL_VERSION,
      rows: projected.map((row) => ({ playerId: row.playerId, position: row.position, team: row.team, opponent: row.opponent, stats: row.stats as StatLine, contributions: row.contributions as unknown as Record<string, unknown> })),
    };
  }

  const now = new Date().toISOString();
  const rows = projected.map((row) => ({
    player_id: row.playerId,
    season,
    week,
    position: row.position,
    team: row.team,
    opponent: row.opponent,
    stats_json: row.stats as never,
    points_ppr: row.points,
    confidence: row.confidence,
    model_version: PROJECTION_MODEL_VERSION,
    contributions: row.contributions as never,
    updated_at: now,
  }));

  // A game that has kicked off keeps the numbers it had at kickoff (Nov 30, 2026). Rebuilds kept
  // running through the week, so a player hurt in his game was re-projected at zero for that same
  // game afterwards: not a projection any more, and it made our accuracy grade look better than it was.
  const started = inputs.started ?? new Set<string>();
  const frozen = new Set<string>();
  if (started.size) {
    for (let page = 0; page < 10; page += 1) {
      const { data } = await db.from("player_projections_app").select("player_id").eq("season", season).eq("week", week).in("team", [...started]).range(page * 1000, page * 1000 + 999);
      for (const r of data ?? []) frozen.add(r.player_id);
      if ((data ?? []).length < 1000) break;
    }
  }
  const writable = rows.filter((r) => !(started.has(r.team) && frozen.has(r.player_id)));

  for (let i = 0; i < writable.length; i += 500) {
    await db
      .from("player_projections_app")
      .upsert(writable.slice(i, i + 500) as never, { onConflict: "player_id,season,week" });
  }

  // Watchdog (projection-guard.ts): read the finished numbers for anything broken, whatever broke it.
  // Never fails a rebuild; weeks further ahead are skipped (their tags are faded on purpose).
  if (!opts.ahead && !opts.asOf) {
    await runProjectionWatch(season, week, rooms, projected.filter((r) => !(started.has(r.team) && frozen.has(r.playerId))), inputs).catch((err) => console.error("[projections] watchdog skipped", err));
  }

  // The shadow: the same run with the outside weekly number switched off, saved beside the real
  // one for the accuracy check. Never shown to members; a failure here never fails the rebuild.
  try {
    const shadow = await runModel({ ...inputs, players: shadowPlayers(inputs.players) }, params, flags, season, dataWeek, memo);
    const store = await import("./projection-shadow.server");
    await store.saveShadow(season, week, shadow.map((r) => ({ playerId: r.playerId, team: r.team, points: r.points })), started);
    // Version 2, built from the team down, with its safeguards. Kickers and defenses keep version 1.
    const cal = await store.topDownCalibration(season, week).catch(() => ({}));
    const v2 = topDownRows(inputs, cal);
    const skill = new Set(v2.map((r) => r.playerId));
    await store.saveTopDown(season, week, {
      rows: [
        ...v2.map((r) => ({ playerId: r.playerId, team: r.team, position: r.position, points: r.points, raw: r.raw, sig: r.sig, shareScale: r.shareScale })),
        ...shadow.filter((r) => !skill.has(r.playerId)).map((r) => ({ playerId: r.playerId, team: r.team, position: r.position, points: r.points, raw: r.points, sig: "", shareScale: 1 })),
      ],
      cal,
      gamePoints: new Map(inputs.players.map((p) => [p.id, (inputs.seasonObserved.get(p.id) ?? []).map((w) => neutralPoints(w.stats, p.position))])),
      market: new Map(inputs.players.filter((p) => p.anchorPoints != null).map((p) => [p.id, p.anchorPoints as number])),
      teamsWithStats: new Set(inputs.players.filter((p) => (inputs.seasonObserved.get(p.id) ?? []).some((w) => w.week === dataWeek - 1)).map((p) => p.team)),
      started,
    });
  } catch (err) {
    console.error("[projections] shadow run skipped", err);
  }

  return { season, week, players: rows.length, modelVersion: PROJECTION_MODEL_VERSION };
}


export interface AppProjection {
  playerId: string;
  stats: StatLine;
  position: string;
  opponent: string;
  confidence: ProjectionResult["confidence"];
  contributions: ProjectionResult["contributions"] | null;
  /** Points under the requesting league's own scoring rules. */
  points: number;
  /** When this number was built, and by which model version. */
  builtAt?: string | null;
  version?: string | null;
}

/**
 * Our projections for a week, already scored with the league's rules.
 * Returns an empty map when the engine has nothing cached yet, so callers can
 * fall back to the feed without any special casing.
 */
export async function appProjections(
  season: number,
  week: number,
  scoring: ScoringRules = DEFAULT_SCORING,
  playerIds?: string[],
): Promise<Map<string, AppProjection>> {
  const db = await admin();
  const map = new Map<string, AppProjection>();
  const ids = playerIds && playerIds.length ? playerIds : null;

  for (let page = 0; page < 20; page += 1) {
    let query = db
      .from("player_projections_app")
      .select("player_id, position, opponent, stats_json, confidence, contributions, updated_at, model_version")
      .eq("season", season)
      .eq("week", week);
    if (ids) query = query.in("player_id", ids);
    const { data, error } = await query.order("player_id").range(page * 1000, page * 1000 + 999);
    if (error) throw new Error(`Unable to load BB projections: ${error.message}`);
    const batch = data ?? [];
    for (const row of batch) {
      const stats = (row.stats_json ?? {}) as StatLine;
      map.set(row.player_id, {
        playerId: row.player_id,
        stats,
        position: row.position,
        opponent: row.opponent,
        confidence: (row.confidence as ProjectionResult["confidence"]) ?? "low",
        contributions: (row.contributions as ProjectionResult["contributions"] | null) ?? null,
        points: Math.round(scoreProjection(stats, row.position, scoring) * 100) / 100,
        builtAt: (row as { updated_at?: string | null }).updated_at ?? null,
        version: (row as { model_version?: string | null }).model_version ?? null,
      });
    }
    if (batch.length < 1000 || ids) break;
  }
  return map;
}

/** Does this league use our engine? */
export async function leagueUsesAppProjections(leagueId: string | null): Promise<boolean> {
  if (!leagueId) return true;
  const db = await admin();
  const { data } = await db.from("league_settings").select("projection_source").eq("league_id", leagueId).maybeSingle();
  return (data?.projection_source ?? "app") !== "feed";
}

const WATCH_KEY = "projection_guard";
export interface ProjectionWatchReport { at: string; version: string; flags: WatchFlag[] }
type WatchStore = { weeks?: Record<string, ProjectionWatchReport & { seen: Record<string, WatchSeen> }>; alerted?: Record<string, string> };

/** After a rebuild: flag broken-looking results, keep them for the admin panel, push the admin about new ones. */
async function runProjectionWatch(season: number, week: number, rooms: WatchRoom[], rows: ProjectedRow[], inputs: WeekInputs) {
  const db = await admin();
  const key = `${season}:${week}`;
  const { data } = await db.from("site_settings").select("value").eq("key", WATCH_KEY).maybeSingle();
  const store = (data?.value ?? {}) as WatchStore;
  const byId = new Map(inputs.players.map((p) => [p.id, p]));
  const now: WatchPlayer[] = rows
    .filter((r) => ["QB", "RB", "WR", "TE"].includes(r.position))
    .map((r) => ({ id: r.playerId, name: "", position: r.position, team: r.team, points: r.points, anchor: byId.get(r.playerId)?.anchorPoints ?? null, tag: byId.get(r.playerId)?.injuryStatus ?? "" }));
  const drops = dropFlags(now, store.weeks?.[key]?.seen ?? {});
  // Names for the few players flagged (ids only until here).
  const dropIds = drops.map((f) => f.key.split(":")[1]!).filter(Boolean);
  if (dropIds.length) {
    const { data: named } = await db.from("nfl_players").select("id, full_name").in("id", dropIds);
    const nameOf = new Map(((named ?? []) as Array<{ id: string; full_name: string | null }>).map((r) => [r.id, r.full_name ?? "A player"]));
    for (const f of drops) f.text = `${nameOf.get(f.key.split(":")[1]!) ?? "A player"}${f.text}`;
  }
  const flags = [...roomFlags(rooms), ...drops];
  const { fresh, alerted } = newFlags(flags, store.alerted ?? {}, Date.now());
  // Keep this week and the next only.
  const weeks = Object.fromEntries(Object.entries(store.weeks ?? {}).filter(([k]) => k === `${season}:${week - 1}` || k === `${season}:${week + 1}`));
  weeks[key] = { at: new Date().toISOString(), version: PROJECTION_MODEL_VERSION, flags, seen: seenFrom(now) };
  await db.from("site_settings").upsert({ key: WATCH_KEY, value: { weeks, alerted } as never, updated_at: new Date().toISOString() }, { onConflict: "key" });
  if (fresh.length) {
    const { adminIds } = await import("./admin-alerts.server");
    const { notify } = await import("./notify.server");
    const to = await adminIds();
    if (to.length)
      await notify(to, "league_announcements", {
        title: fresh.length === 1 ? "Projection check: 1 thing looks off" : `Projection check: ${fresh.length} things look off`,
        body: fresh.slice(0, 3).map((f) => f.text).join(" ") + (fresh.length > 3 ? ` And ${fresh.length - 3} more in Admin.` : ""),
        path: "/admin",
      }).catch((e) => console.error("[projections] watchdog alert failed", e));
  }
}

export interface ModelHealth {
  season: number;
  week: number;
  modelVersion: string;
  projectedPlayers: number;
  withOdds: number;
  withWeather: number;
  usageWeeks: number;
  lastBuiltAt: string | null;
  /** The watchdog's read of the last build of this week (null before the first one). */
  watch: ProjectionWatchReport | null;
}

/** Owner-facing snapshot of what the engine currently has to work with. */
export async function projectionHealth(season: number, week: number): Promise<ModelHealth> {
  const db = await admin();
  const [projected, odds, weather, usage, latest, watchRow] = await Promise.all([
    db.from("player_projections_app").select("player_id", { count: "exact", head: true }).eq("season", season).eq("week", week),
    db.from("game_odds").select("home_team", { count: "exact", head: true }).eq("season", season).eq("week", week),
    db.from("game_weather").select("home_team", { count: "exact", head: true }).eq("season", season).eq("week", week),
    db.from("player_usage_weekly").select("player_id", { count: "exact", head: true }).eq("season", season),
    db
      .from("player_projections_app")
      .select("updated_at")
      .eq("season", season)
      .eq("week", week)
      .order("updated_at", { ascending: false })
      .limit(1)
      .maybeSingle(),
    db.from("site_settings").select("value").eq("key", WATCH_KEY).maybeSingle(),
  ]);
  const seenWatch = ((watchRow.data?.value ?? {}) as WatchStore).weeks?.[`${season}:${week}`];

  return {
    season,
    week,
    watch: seenWatch ? { at: seenWatch.at, version: seenWatch.version, flags: seenWatch.flags } : null,
    modelVersion: PROJECTION_MODEL_VERSION,
    projectedPlayers: projected.count ?? 0,
    withOdds: odds.count ?? 0,
    withWeather: weather.count ?? 0,
    usageWeeks: usage.count ?? 0,
    lastBuiltAt: latest.data?.updated_at ?? null,
  };
}

/**
 * Backtest: compare our projection with what actually happened, for a week that
 * has already been played. Mean absolute error, in neutral PPR points.
 */
export async function backtestWeek(season: number, week: number) {
  const db = await admin();
  const [{ data: projections }, { data: actuals }] = await Promise.all([
    db.from("player_projections_app").select("player_id, position, points_ppr").eq("season", season).eq("week", week),
    db.from("player_stats").select("player_id, pts_ppr").eq("season", season).eq("week", week).eq("season_type", "regular"),
  ]);

  const actual = new Map<string, number>();
  for (const row of actuals ?? []) actual.set(row.player_id, Number(row.pts_ppr ?? 0));

  const byPosition = new Map<string, { n: number; absError: number; bias: number }>();
  let n = 0;
  let absError = 0;
  for (const row of projections ?? []) {
    const real = actual.get(row.player_id);
    if (real === undefined) continue;
    const projected = Number(row.points_ppr ?? 0);
    if (projected <= 0 && real <= 0) continue;
    const error = projected - real;
    n += 1;
    absError += Math.abs(error);
    const bucket = byPosition.get(row.position) ?? { n: 0, absError: 0, bias: 0 };
    bucket.n += 1;
    bucket.absError += Math.abs(error);
    bucket.bias += error;
    byPosition.set(row.position, bucket);
  }

  return {
    season,
    week,
    sample: n,
    meanAbsoluteError: n ? Math.round((absError / n) * 100) / 100 : null,
    byPosition: [...byPosition.entries()].map(([position, b]) => ({
      position,
      sample: b.n,
      meanAbsoluteError: Math.round((b.absError / b.n) * 100) / 100,
      bias: Math.round((b.bias / b.n) * 100) / 100,
    })),
  };
}


/**
 * A finished week's shadow, rebuilt after the fact for weeks from before the shadow was being
 * saved. Rougher than a saved week: it assumes everyone who has a result was available, and uses
 * the quarterback who threw last for each team. Core model only (no hand-off or QB-change steps).
 */
export type ReplayRow = { playerId: string; team: string; position: string; points: number; raw: number };
export async function replayShadowRows(season: number, week: number, cal: Record<string, TdCalibration> = {}): Promise<{ v1: ReplayRow[]; v2: ReplayRow[] }> {
  const { loadParams } = await import("./projection-params.server");
  const [inputs, params, flags] = await Promise.all([gatherWeekInputs(season, week, undefined, undefined, 0, { replay: true }), loadParams(season, week), loadFactorFlags()]);
  const rows = projectFromInputs({ ...inputs, players: shadowPlayers(inputs.players) }, params, { style: flags.style, layers: flags });
  const v1 = rows.map((r) => ({ playerId: r.playerId, team: r.team, position: r.position, points: r.points, raw: r.points }));
  const td = topDownRows(inputs, cal);
  const skill = new Set(td.map((r) => r.playerId));
  return { v1, v2: [...td.map((r) => ({ playerId: r.playerId, team: r.team, position: r.position, points: r.points, raw: r.raw })), ...v1.filter((r) => !skill.has(r.playerId))] };
}

/**
 * Version 2 of the no-Sleeper model for a gathered week (projection-topdown.ts), with its learned
 * per-position correction (fitted on earlier weeks only) applied on top. `raw` is the number
 * before the correction, kept so the next fit learns from the model itself, not from its last fix.
 */
function topDownRows(inputs: WeekInputs, cal: Record<string, TdCalibration> = {}): Array<TdRow & { raw: number }> {
  const rows = topDownRaw(inputs);
  return rows.map((r) => {
    const c = cal[r.position];
    const points = c && (c.stretch !== 1 || c.bias !== 0) ? Math.round(calibratePoints(r.points, c.stretch, c.bias) * 100) / 100 : r.points;
    return { ...r, raw: r.points, points };
  });
}

function topDownRaw(inputs: WeekInputs): TdRow[] {
  const teams = new Map<string, TdTeam>();
  for (const p of inputs.players) {
    if (!p.team || teams.has(p.team)) continue;
    teams.set(p.team, {
      weeks: inputs.teamWeeks.get(p.team) ?? [],
      impliedTotal: p.impliedTotal, spread: p.spread, windMph: p.windMph, precipPct: p.precipPct, dome: p.dome, bye: p.bye,
    });
  }
  return projectTopDown({
    week: inputs.week,
    teams,
    players: inputs.players.map((p) => ({
      id: p.id, position: p.position, team: p.team, injuryStatus: p.injuryStatus,
      qbStarter: Boolean(p.own?.starter),
      games: dropPartialGames(inputs.seasonObserved.get(p.id) ?? [], p.position),
      matchupRatio: p.matchupRatio,
    })),
  });
}
