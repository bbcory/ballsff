/**
 * Lab server helpers: the public player pool and league importers
 * (app leagues, Sleeper, ESPN public leagues, manual teams).
 *
 * Never imports the private Site Admin Trade Lab model — Lab runs on public
 * app projections and season production only.
 */
import { canonicalTeamCode } from "./nfl-team-codes";
import { availability } from "./player-context";
import { labProjectionRules, selectWeeklyProjection } from "./projection-selection";
import { scoreStatLine, type StatLine } from "./scoring";
import type { ScoringRules } from "./league-settings";
import {
  DEFAULT_SLOTS,
  anchorPoolToMarket,
  assignValues,
  easeScore,
  matchupFactor,
  normalizeScoring,
  normalizePlayoffWeeks,
  espnPlayoffWeeks,
  sleeperPlayoffWeeks,
  pointsFor,
  rosRate,
  round1,
  scoringKey,
  type LabLeague,
  type LabPlayer,
  type LabPool,
  type LabScoring,
  type LabTeam,
} from "./lab";

const POSITIONS = ["QB", "RB", "WR", "TE", "K", "DEF"];
export const PLAYOFF_WEEKS = [15, 16, 17];
const LAST_WEEK = 17;
/** Schedules are loaded through week 18 so leagues whose playoffs run late still get matchups. */
const LAST_SCHEDULE_WEEK = 18;
const UA = { accept: "application/json", "user-agent": "Mozilla/5.0 (compatible; BBSports/1.0)" };

export async function admin() {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  return supabaseAdmin;
}

export async function pageAll<T>(build: (from: number, to: number) => PromiseLike<{ data: T[] | null; error: unknown }>) {
  // Pages are fetched 5 at a time (server allows 6 open requests) — sequential paging cost seconds per screen.
  const out: T[] = [];
  for (let start = 0; start < 50; start += 5) {
    const res = await Promise.all([0, 1, 2, 3, 4].map((i) => build((start + i) * 1000, (start + i) * 1000 + 999)));
    let done = false;
    for (const { data, error } of res) {
      if (error) throw error instanceof Error ? error : new Error(String((error as { message?: string }).message ?? error));
      if (done) continue;
      out.push(...(data ?? []));
      if (!data || data.length < 1000) done = true;
    }
    if (done) break;
  }
  return out;
}

const espnCache = new Map<string, { at: number; games: { home: string; away: string; kickoff: string }[] }>();
export async function espnWeek(season: number, week: number) {
  const key = `${season}:${week}`;
  const hit = espnCache.get(key);
  if (hit && Date.now() - hit.at < 6 * 3600_000) return hit.games;
  try {
    const res = await fetch(`https://site.api.espn.com/apis/site/v2/sports/football/nfl/scoreboard?seasontype=2&week=${week}&dates=${season}`, { headers: UA });
    if (!res.ok) return [];
    const body = (await res.json()) as { events?: { date: string; competitions?: { competitors?: { homeAway: string; team?: { abbreviation?: string } }[] }[] }[] };
    const games = (body.events ?? []).flatMap((e) => {
      const c = e.competitions?.[0]?.competitors ?? [];
      const home = canonicalTeamCode(c.find((x) => x.homeAway === "home")?.team?.abbreviation);
      const away = canonicalTeamCode(c.find((x) => x.homeAway === "away")?.team?.abbreviation);
      return home && away ? [{ home, away, kickoff: e.date }] : [];
    });
    espnCache.set(key, { at: Date.now(), games });
    return games;
  } catch {
    return [];
  }
}

const n = (v: unknown) => (typeof v === "number" && Number.isFinite(v) ? v : Number(v) || 0);

/* ------------------------------ Player pool ------------------------------ */

const poolCache = new Map<string, { at: number; pool: LabPool }>();
const POOL_TTL = 10 * 60_000;

export async function nflState() {
  // The app's Tuesday-midnight fantasy week — never the lagging feed week.
  const { currentWeek } = await import("./lineup.server");
  return currentWeek();
}

type PoolContext = { rules?: Partial<ScoringRules> | null; useApp?: boolean; playoffWeeks?: number[] | null };

/** The season-level pool (values, schedule, playoff cells) without the per-request weekly refresh. */
/** Which pool a request means, without reading one. */
async function poolKey(raw: Partial<LabScoring> | null | undefined, context?: PoolContext) {
  const scoring = normalizeScoring(raw);
  const rules = labProjectionRules(scoring, context?.rules ?? null);
  const useApp = context?.useApp ?? true;
  const playoffWeeks = normalizePlayoffWeeks(context?.playoffWeeks ?? null);
  const st = await nflState();
  const po = playoffWeeks.join("-") === "15-16-17" ? "" : `:po${playoffWeeks.join("-")}`;
  return { scoring, rules, useApp, playoffWeeks, key: `v2:${st.season}:${st.week}:${scoringKey(scoring)}:${useApp ? "app" : "feed"}:${JSON.stringify(rules)}${po}` };
}

async function basePool(raw: Partial<LabScoring> | null | undefined, context?: PoolContext) {
  const { scoring, rules, useApp, playoffWeeks, key } = await poolKey(raw, context);
  const hit = poolCache.get(key);
  const { durableLab } = await import("./lab-cache.server");
  const built = hit && Date.now() - hit.at < POOL_TTL ? hit.pool : await durableLab<LabPool>("pool:" + key, 10 * 60_000, STALE_OK, () => buildPoolFresh(scoring, rules, useApp, playoffWeeks));
  if (!hit || Date.now() - hit.at >= POOL_TTL) poolCache.set(key, { at: Date.now(), pool: built });
  return { built, rules, useApp, key };
}

/**
 * Player list only (ids, positions, values, schedule) for background boards
 * like the intel build, which never read this week's points. Skips the weekly
 * refresh, so it costs nothing when the season pool is cached.
 */
export async function buildBasePool(raw: Partial<LabScoring> | null | undefined, context?: PoolContext): Promise<LabPool> {
  return (await basePool(raw, context)).built;
}

/** Weekly-points refresh results, kept briefly per isolate so the 60-second client refresh doesn't re-read every row. */
const weeklyCache = new Map<string, { at: number; pool: LabPool }>();
const WEEKLY_TTL = 45_000;

/** How old a saved Lab build may be and still be shown instantly while a new one builds (keys change every week anyway). */
const STALE_OK = 3 * 86_400_000;

export async function buildPool(raw: Partial<LabScoring> | null | undefined, context?: PoolContext): Promise<LabPool> {
  // The season pool is only read when this week's copy has to be made (Dec 30, 2026). It used to be read first on
  // every request, half a megabyte, and then this week's copy, the same size again, straight after it.
  const { rules, useApp, key } = await poolKey(raw, context);
  // Heavy season/schedule intel may be cached; weekly points may not. Refresh
  // directly from the same rows matchups read, even on a durable-cache hit —
  // at most once every 45 seconds per pool.
  const hit = weeklyCache.get(key);
  if (hit && Date.now() - hit.at < WEEKLY_TTL) return hit.pool;
  // The in-memory copy above only helps the same server copy, and the app runs on many short-lived
  // ones, so most Lab opens used to redo this whole refresh (three weeks of app projections plus
  // paging every projection row) before showing anything. Now the last refresh is saved: a copy
  // under 45 s old is served as-is, an older one (up to 30 min) instantly while a new one builds.
  // Any saved copy from this week is shown at once (STALE_OK) while a new one builds after the
  // reply; `refreshing` tells the screen to ask again in a few seconds. Only a week with no
  // copy at all (first open after the Tuesday rollover) waits for a build.
  const { durableLabMeta } = await import("./lab-cache.server");
  const { value: pool, rebuilding } = await durableLabMeta<LabPool>(`weekly:${key}`, WEEKLY_TTL, STALE_OK, async () => refreshWeeklyPoints((await basePool(raw, context)).built, rules, useApp, key));
  if (rebuilding) return { ...pool, refreshing: true };
  weeklyCache.set(key, { at: Date.now(), pool });
  if (weeklyCache.size > 40) for (const k of [...weeklyCache.keys()].slice(0, 10)) weeklyCache.delete(k);
  return pool;
}

async function refreshWeeklyPoints(pool: LabPool, rules: ScoringRules, useApp: boolean, key: string): Promise<LabPool> {
  const db = await admin();
  const { appProjections } = await import("./projection.server");
  const weeks = [pool.week, pool.week + 1, pool.week - 1];
  type Row = { player_id: string; week: number; stats_json: unknown };
  const [apps, feeds, history] = await Promise.all([
    Promise.all(weeks.map((week) => useApp && week >= 1 ? appProjections(pool.season, week, rules) : Promise.resolve(new Map()))),
    pageAll<Row>((a, b) => db.from("player_projections").select("player_id, week, stats_json").eq("season", pool.season).in("week", weeks).range(a, b)),
    import("./lab-cache.server").then(({ durableLab }) => durableLab<Row[]>(`weekly-history:${pool.season}:${pool.week}`, 10 * 60_000, 7 * 86_400_000,
      () => pageAll<Row>((a, b) => db.from("player_stats").select("player_id, week, stats_json").eq("season", pool.season).lt("week", pool.week).order("week").range(a, b)))),
  ]);
  const feedBy = new Map(feeds.map((r) => [`${r.week}:${r.player_id}`, r.stats_json as StatLine]));
  const priorBy = new Map<string, Row[]>();
  for (const r of history) {
    const rows = priorBy.get(r.player_id) ?? [];
    rows.push(r);
    priorBy.set(r.player_id, rows);
  }
  const players = pool.players.map((p) => {
    const valueAt = (index: number) => {
      const week = weeks[index];
      if (week === undefined || week < 1) return 0;
      const prior = (priorBy.get(p.id) ?? []).filter((r) => r.week < week).map((r) => scoreStatLine(r.stats_json as StatLine, p.pos, rules));
      return round1(selectWeeklyProjection({ position: p.pos, team: p.team ?? "", injury: p.injury, onBye: index === 0 && !p.opp, appPoints: apps[index]?.get(p.id)?.points, appKnown: apps[index]?.has(p.id) ?? false, feedStats: feedBy.get(`${week}:${p.id}`), scoring: rules, prior }));
    };
    const week = valueAt(0);
    return { ...p, week, next: valueAt(1), trend: round1(week - valueAt(2)), why: whyFrom(apps[0]?.get(p.id)?.contributions) };
  });
  await applyMovement(players, key);
  const kick = { fg_0_39: rules.fg_0_39, fg_40_49: rules.fg_40_49, fg_50_plus: rules.fg_50_plus, fg_miss: rules.fg_miss, xp: rules.xp, xp_miss: rules.xp_miss ?? 0 };
  return { ...pool, players, kick, rules };
}

async function buildPoolFresh(scoring: ReturnType<typeof normalizeScoring>, rules: ScoringRules, useApp: boolean, playoffWeeks: number[] = PLAYOFF_WEEKS): Promise<LabPool> {

  const db = await admin();
  const { season, week } = await nflState();

  type PRow = { id: string; full_name: string; position: string; nfl_team: string | null; headshot_url: string | null; injury_status: string | null; status: string | null; external_source: string | null; external_id: string | null; espn_id: string | null; search_rank: number | null };
  type ProjRow = { player_id: string; week: number; proj_std: number | null; rec: unknown; ptd: unknown; stats_json: unknown };
  type StatRow = { player_id: string; week: number; pts_std: number | null; rec: unknown; ptd: unknown; stats_json: unknown };

  const [players, projections, stats, gamesRes, gradesMod] = await Promise.all([
    pageAll<PRow>((a, b) => db.from("nfl_players").select("id, full_name, position, nfl_team, headshot_url, injury_status, status, external_source, external_id, espn_id, search_rank").eq("is_fantasy", true).eq("is_active", true).in("position", POSITIONS).range(a, b)),
    pageAll<ProjRow>((a, b) => db.from("player_projections").select("player_id, week, proj_std, stats_json, rec:stats_json->rec, ptd:stats_json->pass_td").eq("season", season).in("week", [week - 1, week, week + 1]).range(a, b) as never),
    pageAll<StatRow>((a, b) => db.from("player_stats").select("player_id, week, pts_std, stats_json, rec:stats_json->rec, ptd:stats_json->pass_td").eq("season", season).lte("week", week).or("source.is.null,source.neq.live").range(a, b) as never),
    db.from("nfl_games").select("week, home_team, away_team, kickoff").eq("season", season).gte("week", week).lte("week", LAST_SCHEDULE_WEEK),
    import("./matchup-grade.server"),
  ]);
  // Season-in-context per-game outlook (the same model behind member player
  // values): preseason baseline, cut-short games ignored, TD luck regressed,
  // usage and efficiency signals. PPR; rescaled per player below.
  const ctxRates = await Promise.all([import("./player-value.server"), import("./league-settings")])
    .then(([pv, ls]) => pv.seasonContextRates(ls.DEFAULT_SETTINGS, season, week + 1))
    .catch(() => null);

  // Schedule: our game table first, ESPN for weeks not synced yet.
  const sched: Record<string, Record<number, { opp: string; home: boolean; kickoff: string | null }>> = {};
  const put = (w: number, home: string, away: string, kickoff: string | null) => {
    const h = canonicalTeamCode(home), a = canonicalTeamCode(away);
    if (!h || !a) return;
    (sched[h] ??= {})[w] = { opp: a, home: true, kickoff };
    (sched[a] ??= {})[w] = { opp: h, home: false, kickoff };
  };
  const synced = new Set<number>();
  for (const g of gamesRes.data ?? []) { put(g.week, g.home_team, g.away_team, g.kickoff); synced.add(g.week); }
  const missing: number[] = [];
  for (let w = week; w <= Math.max(LAST_WEEK, ...playoffWeeks); w++) if (!synced.has(w)) missing.push(w);
  for (const { w, gs } of await Promise.all(missing.map((w) => espnWeek(season, w).then((gs) => ({ w, gs }))))) for (const g of gs) put(w, g.home, g.away, g.kickoff);
  const scheduleKnown = Object.keys(sched).length > 0;

  const table = await gradesMod.getGradeTable(season, rules, week).catch(() => null);
  const gradeOf = (opp: string, pos: string) => (table ? table.grade(opp, pos) : null);

  // BB's own engine first, scored with these exact rules (TE premium, PPR,
  // pass TD) — the same numbers leagues see. The outside feed only fills gaps.
  const { appProjections } = await import("./projection.server");
  const [appNow = new Map(), appNext = new Map(), appPrev = new Map()] = await Promise.all([week, week + 1, week - 1].map((w) => (useApp && w >= 1 ? appProjections(season, w, rules) : Promise.resolve(new Map()))));
  const appBy: Record<number, Map<string, { points: number; contributions: unknown }>> = { [week]: appNow, [week + 1]: appNext, [week - 1]: appPrev };
  const projBy = new Map<string, Record<number, number>>();
  const positionBy = new Map(players.map((p) => [p.id, p.position]));
  for (const r of projections) {
    const pos = positionBy.get(r.player_id) ?? "";
    const values = projBy.get(r.player_id) ?? {};
    values[r.week] = scoreStatLine(r.stats_json as StatLine, pos, rules);
    projBy.set(r.player_id, values);
    (projBy.get(r.player_id) as Record<string, unknown>)[`s${r.week}`] = { rec: n(r.rec), pass_td: n(r.ptd) };
  }
  const statBy = new Map<string, { week: number; std: number; rec: number; ptd: number }[]>();
  for (const r of stats) (statBy.get(r.player_id) ?? statBy.set(r.player_id, []).get(r.player_id)!).push({ week: r.week, std: n(r.pts_std), rec: n(r.rec), ptd: n(r.ptd) });

  const out: LabPlayer[] = [];
  for (const p of players) {
    const pos = p.position;
    const team = canonicalTeamCode(p.nfl_team) ?? (p.nfl_team ?? "");
    const pr = projBy.get(p.id) as (Record<number, number> & Record<string, { rec: number; pass_td: number }>) | undefined;
    const projAt = (w: number) => {
      const a = appBy[w]?.get(p.id);
      if (a) return round1(a.points);
      return pr && pr[w] !== undefined ? round1(pr[w] ?? 0) : null;
    };
    const thisWeekRaw = projAt(week);
    const slotNow = sched[team]?.[week] ?? null;
    const onBye = scheduleKnown && !slotNow;
    const thisWeek = onBye ? 0 : Math.max(0, thisWeekRaw ?? 0);
    const nextRaw = projAt(week + 1);
    const prev = projAt(week - 1);
    const games = (statBy.get(p.id) ?? []).map((g) => round1(pointsFor(g.std, { rec: g.rec, pass_td: g.ptd }, pos, scoring))).filter((v, _i) => v !== 0 || pos === "DEF");
    const played = games.filter((g) => g > 0.5 || pos === "DEF");
    const ppg = played.length ? round1(played.reduce((s, g) => s + g, 0) / played.length) : 0;
    if (thisWeek <= 0 && (nextRaw ?? 0) <= 0 && ppg <= 0) continue;
    const sorted = [...played].sort((a, b) => a - b);
    const q = (f: number) => (sorted.length ? sorted[Math.min(sorted.length - 1, Math.floor(f * (sorted.length - 1)))]! : 0);
    const baseRate = thisWeek > 0 ? thisWeek : Math.max(0, nextRaw ?? 0);
    const ctx = ctxRates?.get(p.id);
    const statRows = statBy.get(p.id) ?? [];
    const pprSum = statRows.reduce((a, g) => a + g.std + g.rec, 0);
    const mySum = statRows.reduce((a, g) => a + pointsFor(g.std, { rec: g.rec, pass_td: g.ptd }, pos, scoring), 0);
    const ratio = pprSum > 5 ? Math.min(1.3, Math.max(0.5, mySum / pprSum)) : 1;
    const ctxRate = ctx && ctx.rate > 0 ? ctx.rate * ratio : null;
    let perWeek = ctxRate !== null
      ? round1(baseRate > 0 ? ctxRate * 0.6 + baseRate * 0.4 : ctxRate * 0.85)
      : rosRate(baseRate, ppg, played.length);
    // Long-term injuries (IR/PUP/suspended) miss a big chunk of what's left.
    if (availability(p.injury_status) === "long") perWeek = round1(perWeek * Math.max(0, (LAST_WEEK - week + 1 - 6) / (LAST_WEEK - week + 1)));
    const cells = playoffWeeks.map((w) => {
      const slot = sched[team]?.[w] ?? null;
      const grade = slot ? gradeOf(slot.opp, pos) : null;
      const bye = scheduleKnown && !slot;
      return { week: w, opp: slot?.opp ?? null, home: slot?.home ?? false, grade, proj: bye ? 0 : round1(perWeek * matchupFactor(grade)) };
    });
    const graded = cells.filter((c) => c.opp);
    out.push({
      id: p.id,
      name: p.full_name,
      pos,
      team,
      headshot: p.headshot_url,
      injury: p.injury_status ?? "",
      sleeperId: p.external_source === "sleeper" ? p.external_id : null,
      espnId: p.espn_id,
      week: thisWeek,
      next: Math.max(0, nextRaw ?? 0),
      trend: prev !== null && thisWeekRaw !== null && !onBye ? round1(thisWeekRaw - prev) : 0,
      ppg,
      games: played.length,
      floor: round1(q(0.2)),
      ceiling: round1(q(0.8)),
      boom: played.length ? Math.round((played.filter((g) => g >= ppg * 1.5 && g >= 10).length / played.length) * 100) : 0,
      perWeek,
      ros: 0,
      vor: 0,
      value: 1,
      opp: slotNow?.opp ?? null,
      kickoff: slotNow?.kickoff ?? null,
      matchup: slotNow ? gradeOf(slotNow.opp, pos) : null,
      playoff: cells,
      playoffTotal: round1(cells.reduce((s, c) => s + c.proj, 0)),
      schedule: graded.length ? Math.round(graded.reduce((s, c) => s + easeScore(c.grade), 0) / graded.length) : 50,
      why: whyFrom(appNow.get(p.id)?.contributions),
    });
  }
  const weeksLeft = Math.max(1, LAST_WEEK - week + 1);
  assignValues(out, scoring);
  // Same market anchor as the league value board, so the Lab calculator and the
  // league Trade Calculator read players the same way.
  try {
    const { marketValuesByPlayer } = await import("./player-value.server");
    const market = await marketValuesByPlayer();
    anchorPoolToMarket(out, new Map([...market].map(([id, m]) => [id, m.value])), scoring);
  } catch {
    /* market feed unavailable: model values stand */
  }
  for (const p of out) p.ros = round1(p.perWeek * weeksLeft);
  out.sort((a, b) => b.value - a.value || b.perWeek - a.perWeek);
  await applyMovement(out, `${season}:${week}:${scoringKey(scoring)}`);

  const pool: LabPool = { season, week, weeksLeft, playoffWeeks, scoring, players: out, builtAt: new Date().toISOString() };
  return pool;
}

/** Plain-language drivers from the engine's stage-by-stage contributions. */
function whyFrom(c: unknown): string[] {
  const k = c as { matchup?: number; gameScript?: number; weather?: number; availability?: number; notes?: string[]; games?: number } | null | undefined;
  if (!k) return [];
  const out: string[] = [];
  const sign = (v: number) => (v > 0 ? `+${v.toFixed(1)}` : v.toFixed(1));
  if (Math.abs(k.availability ?? 0) >= 0.3) out.push(`Health ${sign(k.availability!)}`);
  if (Math.abs(k.matchup ?? 0) >= 0.3) out.push(`Matchup ${sign(k.matchup!)}`);
  if (Math.abs(k.gameScript ?? 0) >= 0.3) out.push(`Game script ${sign(k.gameScript!)}`);
  if (Math.abs(k.weather ?? 0) >= 0.3) out.push(`Weather ${sign(k.weather!)}`);
  for (const n of k.notes ?? []) if (out.length < 5 && !out.includes(n)) out.push(n);
  return out.slice(0, 5);
}

/**
 * Rank and projection movement since the week's opening board. The first build
 * of each week saves the board; later builds compare against it.
 */
async function applyMovement(players: LabPlayer[], key: string) {
  const byPos = new Map<string, LabPlayer[]>();
  for (const p of players) (byPos.get(p.pos) ?? byPos.set(p.pos, []).get(p.pos)!).push(p);
  for (const list of byPos.values()) {
    list.sort((a, b) => b.week - a.week || b.value - a.value);
    list.forEach((p, i) => (p.posRank = i + 1));
  }
  try {
    const db = await admin();
    const k = "open:" + key;
    const { data } = await (db as any).from("lab_cache").select("payload").eq("key", k).maybeSingle();
    const open = (data?.payload ?? null) as Record<string, [number, number]> | null;
    if (!open) {
      const snap: Record<string, [number, number]> = {};
      for (const p of players) if (p.posRank) snap[p.id] = [p.posRank, p.week];
      await (db as any).from("lab_cache").upsert({ key: k, payload: snap, built_at: new Date().toISOString() }, { onConflict: "key" });
      return;
    }
    for (const p of players) {
      const o = open[p.id];
      if (!o || !p.posRank) continue;
      p.rankMove = o[0] - p.posRank;
      p.projMove = round1(p.week - o[1]);
    }
  } catch {
    /* movement is a nice-to-have */
  }
}

/* ------------------------------ Player matching ------------------------------ */

export async function idMaps() {
  const db = await admin();
  const rows = await pageAll<{ id: string; external_source: string | null; external_id: string | null; espn_id: string | null; position: string; nfl_team: string | null }>((a, b) =>
    db.from("nfl_players").select("id, external_source, external_id, espn_id, position, nfl_team").eq("is_fantasy", true).range(a, b),
  );
  const sleeper = new Map<string, string>();
  const espn = new Map<string, string>();
  const defense = new Map<string, string>();
  for (const r of rows) {
    if (r.external_source === "sleeper" && r.external_id) sleeper.set(r.external_id, r.id);
    if (r.espn_id) espn.set(r.espn_id, r.id);
    if (r.position === "DEF" && r.nfl_team) defense.set(canonicalTeamCode(r.nfl_team) ?? r.nfl_team, r.id);
  }
  return { sleeper, espn, defense };
}

/* --------------------------------- Sleeper -------------------------------- */

export async function sleeperJson<T>(path: string): Promise<T> {
  const res = await fetch(`https://api.sleeper.app/v1${path}`, { headers: UA });
  if (!res.ok) throw new Error(res.status === 404 ? "Sleeper couldn't find that." : `Sleeper is unavailable right now (${res.status}).`);
  const body = (await res.json()) as T | null;
  if (body === null) throw new Error("Sleeper couldn't find that.");
  return body;
}

export async function sleeperLeaguesFor(username: string) {
  const name = username.trim().replace(/^@/, "");
  if (!/^[A-Za-z0-9_.-]{2,40}$/.test(name)) throw new Error("Enter a Sleeper username.");
  const user = await sleeperJson<{ user_id: string; display_name: string }>(`/user/${encodeURIComponent(name)}`);
  const { season } = await nflState();
  const leagues = await sleeperJson<{ league_id: string; name: string; total_rosters: number; settings?: { type?: number } }[]>(`/user/${user.user_id}/leagues/nfl/${season}`);
  return { userId: user.user_id, displayName: user.display_name, leagues: leagues.map((l) => ({ id: l.league_id, name: l.name, teams: l.total_rosters, dynasty: l.settings?.type === 2 })) };
}

export async function fetchSleeperLeague(leagueId: string, sleeperUserId: string | null): Promise<Omit<LabLeague, "key" | "myTeamId"> & { suggestedTeamId: string | null }> {
  if (!/^\d{6,25}$/.test(leagueId)) throw new Error("That doesn't look like a Sleeper league ID.");
  type SL = { name: string; total_rosters: number; roster_positions: string[]; scoring_settings: Record<string, number>; settings: { waiver_budget?: number; waiver_type?: number; playoff_week_start?: number; playoff_teams?: number; playoff_round_type?: number } };
  type SR = { roster_id: number; owner_id: string | null; players: string[] | null; starters: string[] | null; settings?: { waiver_budget_used?: number } };
  type SU = { user_id: string; display_name: string; metadata?: { team_name?: string } };
  const [league, rosters, users, maps] = await Promise.all([
    sleeperJson<SL>(`/league/${leagueId}`),
    sleeperJson<SR[]>(`/league/${leagueId}/rosters`),
    sleeperJson<SU[]>(`/league/${leagueId}/users`),
    idMaps(),
  ]);
  const ss = league.scoring_settings ?? {};
  const slots = (league.roster_positions ?? DEFAULT_SLOTS).map((s) => (s === "SUPER_FLEX" ? "SUPERFLEX" : s === "REC_FLEX" ? "WRTE" : s === "WRRB_FLEX" ? "WRRB" : s));
  const scoring = normalizeScoring({
    rec: n(ss['rec']),
    tePrem: n(ss['bonus_rec_te']),
    passTd: n(ss['pass_td']) || 4,
    superflex: slots.includes("SUPERFLEX") || slots.filter((s) => s === "QB").length > 1,
    teams: league.total_rosters,
  });
  const faabBudget = league.settings?.waiver_type === 2 ? n(league.settings.waiver_budget) || 100 : null;
  let unmatched = 0;
  const map = (ids: string[] | null) =>
    (ids ?? []).flatMap((sid) => {
      const id = maps.sleeper.get(sid) ?? (/^[A-Z]{2,3}$/.test(sid) ? maps.defense.get(canonicalTeamCode(sid) ?? sid) : undefined);
      if (!id) { if (sid !== "0") unmatched++; return []; }
      return [id];
    });
  const userBy = new Map(users.map((u) => [u.user_id, u]));
  const teams: LabTeam[] = rosters.map((r) => {
    const u = r.owner_id ? userBy.get(r.owner_id) : undefined;
    return {
      id: String(r.roster_id),
      name: u?.metadata?.team_name || u?.display_name || `Team ${r.roster_id}`,
      owner: u?.display_name ?? "",
      playerIds: map(r.players),
      starters: map(r.starters),
      faabLeft: faabBudget !== null ? Math.max(0, faabBudget - n(r.settings?.waiver_budget_used)) : null,
    };
  });
  const mine = sleeperUserId ? rosters.find((r) => r.owner_id === sleeperUserId) : undefined;
  const playoffWeeks = sleeperPlayoffWeeks(league.settings?.playoff_week_start, league.settings?.playoff_teams, league.settings?.playoff_round_type);
  return { provider: "sleeper", name: league.name, sport: "nfl", scoring, slots, teams, faabBudget, unmatched, refreshedAt: new Date().toISOString(), playoffWeeks, suggestedTeamId: mine ? String(mine.roster_id) : null };
}

/* ---------------------------------- ESPN ---------------------------------- */

const ESPN_SLOTS: Record<number, string> = { 0: "QB", 2: "RB", 4: "WR", 6: "TE", 23: "FLEX", 3: "WRRB", 5: "WRTE", 7: "SUPERFLEX", 16: "DEF", 17: "K", 20: "BN", 21: "IR" };
const ESPN_DEF: Record<number, string> = { [-16001]: "ATL", [-16002]: "BUF", [-16003]: "CHI", [-16004]: "CIN", [-16005]: "CLE", [-16006]: "DAL", [-16007]: "DEN", [-16008]: "DET", [-16009]: "GB", [-16010]: "TEN", [-16011]: "IND", [-16012]: "KC", [-16013]: "LV", [-16014]: "LAR", [-16015]: "MIA", [-16016]: "MIN", [-16017]: "NE", [-16018]: "NO", [-16019]: "NYG", [-16020]: "NYJ", [-16021]: "PHI", [-16022]: "ARI", [-16023]: "PIT", [-16024]: "LAC", [-16025]: "SF", [-16026]: "SEA", [-16027]: "TB", [-16028]: "WSH", [-16029]: "CAR", [-16030]: "JAX", [-16033]: "BAL", [-16034]: "HOU" };

export function parseEspnLeagueId(input: string) {
  const s = input.trim();
  const m = s.match(/leagueId=(\d+)/i) ?? s.match(/^(\d{3,12})$/);
  return m ? m[1]! : null;
}

export const ESPN_PRIVATE_MESSAGE = "This ESPN league is private. Add your ESPN login cookies (SWID and espn_s2) below, or have the league manager turn on \"Make league viewable to public\" in ESPN under League → Settings → Basic Settings.";

/** ESPN cookie header from the two login cookies; null when either is missing. */
export function espnCookie(cred: { swid?: string | null | undefined; espnS2?: string | null | undefined } | null | undefined) {
  const swid = cred?.swid?.trim(), s2 = cred?.espnS2?.trim();
  if (!swid || !s2) return null;
  const wrapped = swid.startsWith("{") ? swid : `{${swid.replace(/[{}]/g, "")}}`;
  return `SWID=${wrapped}; espn_s2=${s2}`;
}

export async function fetchEspnLeague(leagueId: string, cookie: string | null = null): Promise<Omit<LabLeague, "key" | "myTeamId"> & { suggestedTeamId: string | null }> {
  const { season } = await nflState();
  const url = `https://lm-api-reads.fantasy.espn.com/apis/v3/games/ffl/seasons/${season}/segments/0/leagues/${leagueId}?view=mTeam&view=mRoster&view=mSettings`;
  const res = await fetch(url, { headers: cookie ? { ...UA, cookie } : UA });
  if (res.status === 401 || res.status === 403) throw new Error(cookie ? "ESPN turned down those cookies. Copy SWID and espn_s2 again from a browser where you're signed in to ESPN." : ESPN_PRIVATE_MESSAGE);
  if (res.status === 404) throw new Error("ESPN couldn't find that league for this season.");
  if (!res.ok) throw new Error(`ESPN is unavailable right now (${res.status}).`);
  type ET = { id: number; name?: string; location?: string; nickname?: string; abbrev?: string; owners?: string[]; transactionCounter?: { acquisitionBudgetSpent?: number }; roster?: { entries?: { lineupSlotId: number; playerId: number; playerPoolEntry?: { player?: { defaultPositionId?: number } } }[] } };
  type EL = { settings?: { name?: string; size?: number; scheduleSettings?: { matchupPeriodCount?: number; playoffTeamCount?: number; playoffMatchupPeriodLength?: number }; rosterSettings?: { lineupSlotCounts?: Record<string, number> }; scoringSettings?: { scoringItems?: { statId: number; points: number; pointsOverrides?: Record<string, number> }[] }; acquisitionSettings?: { acquisitionBudget?: number; isUsingAcquisitionBudget?: boolean } }; teams?: ET[]; members?: { id: string; displayName?: string }[] };
  const body = (await res.json()) as EL;
  const maps = await idMaps();
  const counts = body.settings?.rosterSettings?.lineupSlotCounts ?? {};
  const slots: string[] = [];
  for (const [id, c] of Object.entries(counts)) { const s = ESPN_SLOTS[Number(id)]; if (s) for (let i = 0; i < c; i++) slots.push(s); }
  const items = body.settings?.scoringSettings?.scoringItems ?? [];
  const recItem = items.find((i) => i.statId === 53);
  const ptd = items.find((i) => i.statId === 4);
  const scoring = normalizeScoring({
    rec: recItem?.points ?? 0,
    tePrem: recItem?.pointsOverrides?.["6"] !== undefined ? n(recItem.pointsOverrides["6"]) - n(recItem.points) : 0,
    passTd: ptd?.points ?? 4,
    superflex: slots.includes("SUPERFLEX"),
    teams: body.settings?.size ?? body.teams?.length ?? 10,
  });
  const acq = body.settings?.acquisitionSettings;
  const faabBudget = acq?.isUsingAcquisitionBudget ? n(acq.acquisitionBudget) || 100 : null;
  const members = new Map((body.members ?? []).map((m) => [m.id, m.displayName ?? ""]));
  let unmatched = 0;
  const teams: LabTeam[] = (body.teams ?? []).map((t) => {
    const entries = t.roster?.entries ?? [];
    const ids: string[] = [], starters: string[] = [];
    for (const e of entries) {
      const id = e.playerId < 0 ? maps.defense.get(ESPN_DEF[e.playerId] ?? "") : maps.espn.get(String(e.playerId));
      if (!id) { unmatched++; continue; }
      ids.push(id);
      if (e.lineupSlotId !== 20 && e.lineupSlotId !== 21) starters.push(id);
    }
    return {
      id: String(t.id),
      name: t.name || [t.location, t.nickname].filter(Boolean).join(" ") || t.abbrev || `Team ${t.id}`,
      owner: members.get(t.owners?.[0] ?? "") ?? "",
      playerIds: ids,
      starters,
      faabLeft: faabBudget !== null ? Math.max(0, faabBudget - n(t.transactionCounter?.acquisitionBudgetSpent)) : null,
    };
  });
  if (!teams.length) throw new Error("ESPN returned no teams for that league.");
  const sched = body.settings?.scheduleSettings;
  const playoffWeeks = espnPlayoffWeeks(sched?.matchupPeriodCount, sched?.playoffTeamCount, sched?.playoffMatchupPeriodLength);
  return { provider: "espn", name: body.settings?.name ?? `ESPN league ${leagueId}`, sport: "nfl", scoring, slots: slots.length ? slots : DEFAULT_SLOTS, teams, faabBudget, unmatched, refreshedAt: new Date().toISOString(), playoffWeeks, suggestedTeamId: null };
}

/* ------------------------------ MyFantasyLeague ------------------------------ */

const MFL_IDS_URL = "https://raw.githubusercontent.com/dynastyprocess/data/master/files/db_playerids.csv";

/** Split one CSV line (quoted fields allowed). */
function csvCells(line: string) {
  const out: string[] = [];
  let cur = "", quoted = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i]!;
    if (quoted) {
      if (ch === '"' && line[i + 1] === '"') { cur += '"'; i++; }
      else if (ch === '"') quoted = false;
      else cur += ch;
    } else if (ch === '"') quoted = true;
    else if (ch === ",") { out.push(cur); cur = ""; }
    else cur += ch;
  }
  out.push(cur);
  return out;
}

/**
 * MFL player id → Sleeper / ESPN ids from the public DynastyProcess id table,
 * kept for a day. Players are matched by id through it, never by name.
 */
async function mflIdTable(): Promise<Record<string, { sleeper: string | null; espn: string | null }>> {
  const { durableFeed } = await import("./lab-cache.server");
  return durableFeed("mfl-id-table", 24 * 3600_000, 7 * 24 * 3600_000, async () => {
    const res = await fetch(MFL_IDS_URL, { headers: { "user-agent": UA["user-agent"] } });
    if (!res.ok) throw new Error("The MyFantasyLeague player list is unavailable right now. Try again in a few minutes.");
    const lines = (await res.text()).split(/\r?\n/).filter(Boolean);
    const head = csvCells(lines[0] ?? "");
    const at = (k: string) => head.indexOf(k);
    const iM = at("mfl_id"), iS = at("sleeper_id"), iE = at("espn_id");
    if (iM < 0) throw new Error("The MyFantasyLeague player list changed format.");
    const out: Record<string, { sleeper: string | null; espn: string | null }> = {};
    for (const line of lines.slice(1)) {
      const c = csvCells(line);
      const m = c[iM]?.trim();
      if (!m || m === "NA") continue;
      const clean = (v: string | undefined) => (v && v !== "NA" ? v.trim().replace(/\.0$/, "") : null);
      out[m] = { sleeper: iS >= 0 ? clean(c[iS]) : null, espn: iE >= 0 ? clean(c[iE]) : null };
    }
    return out;
  });
}

async function mflJson<T>(season: number, query: string): Promise<T> {
  const res = await fetch(`https://api.myfantasyleague.com/${season}/export?${query}&JSON=1`, { headers: UA });
  if (res.status === 404) throw new Error("MyFantasyLeague couldn't find that league for this season.");
  if (!res.ok) throw new Error(`MyFantasyLeague is unavailable right now (${res.status}).`);
  const body = (await res.json()) as T & { error?: { $t?: string } | string };
  const err = typeof body.error === "string" ? body.error : body.error?.$t;
  if (err) throw new Error(/private|password|login/i.test(err) ? "This MyFantasyLeague league is private. Ask the commissioner to make it public, or type your team in instead." : `MyFantasyLeague: ${err}`);
  return body;
}

export function parseMflLeagueId(input: string) {
  const s = input.trim();
  const m = s.match(/[?&]L=(\d{4,6})/i) ?? s.match(/\/home\/(\d{4,6})/i) ?? s.match(/^(\d{4,6})$/);
  return m ? m[1]! : null;
}

const list = <T,>(v: T | T[] | undefined | null): T[] => (Array.isArray(v) ? v : v ? [v] : []);

export async function fetchMflLeague(leagueId: string, scoringIn?: Partial<LabScoring> | null): Promise<Omit<LabLeague, "key" | "myTeamId"> & { suggestedTeamId: string | null }> {
  if (!/^\d{4,6}$/.test(leagueId)) throw new Error("That doesn't look like a MyFantasyLeague league ID.");
  const { season } = await nflState();
  type MflLeague = { league?: { name?: string; lastRegularSeasonWeek?: string; franchises?: { franchise?: { id: string; name?: string; owner_name?: string }[] | { id: string; name?: string; owner_name?: string } }; starters?: { count?: string; position?: { name: string; limit: string }[] | { name: string; limit: string } } } };
  type MflRosters = { rosters?: { franchise?: { id: string; player?: { id: string; status?: string }[] | { id: string; status?: string } }[] | { id: string; player?: { id: string; status?: string }[] | { id: string; status?: string } } } };
  type MflPlayers = { players?: { player?: { id: string; position?: string; team?: string }[] } };
  const [lg, rs, ids, maps, mflPlayers] = await Promise.all([
    mflJson<MflLeague>(season, `TYPE=league&L=${leagueId}`),
    mflJson<MflRosters>(season, `TYPE=rosters&L=${leagueId}`),
    mflIdTable(),
    idMaps(),
    import("./lab-cache.server").then(({ durableFeed }) => durableFeed(`mfl-defenses:${season}`, 24 * 3600_000, 7 * 24 * 3600_000, async () => {
      const body = await mflJson<MflPlayers>(season, "TYPE=players");
      return Object.fromEntries((body.players?.player ?? []).filter((p) => p.position === "Def" && p.team).map((p) => [p.id, p.team!]));
    })).catch(() => ({} as Record<string, string>)),
  ]);
  const league = lg.league;
  if (!league) throw new Error("MyFantasyLeague returned no league.");
  // Starting lineup: each position's minimum, the rest as flex spots.
  const starters = league.starters;
  const total = Math.round(Number(starters?.count)) || 9;
  const slots: string[] = [];
  let qbMax = 1;
  for (const pos of list(starters?.position)) {
    const [lo, hi] = String(pos.limit).split("-").map((x) => Math.round(Number(x)) || 0);
    const name = pos.name === "Def" ? "DEF" : pos.name === "PK" ? "K" : pos.name.toUpperCase();
    if (name === "QB") qbMax = hi ?? lo ?? 1;
    for (let i = 0; i < (lo ?? 0); i++) slots.push(name);
  }
  const superflex = qbMax > 1;
  while (slots.length < total) slots.push(superflex && !slots.includes("SUPERFLEX") ? "SUPERFLEX" : "FLEX");
  const teamsList = list(league.franchises?.franchise);
  const scoring = normalizeScoring({ ...(scoringIn ?? {}), superflex: superflex || Boolean(scoringIn?.superflex), teams: teamsList.length || 12 });
  let unmatched = 0;
  const rosterBy = new Map(list(rs.rosters?.franchise).map((f) => [f.id, list(f.player)]));
  const teams: LabTeam[] = teamsList.map((f) => {
    const playerIds: string[] = [];
    for (const pl of rosterBy.get(f.id) ?? []) {
      const def = mflPlayers[pl.id];
      const x = ids[pl.id];
      const id = def ? maps.defense.get(canonicalTeamCode(def) ?? def) : (x?.sleeper ? maps.sleeper.get(x.sleeper) : undefined) ?? (x?.espn ? maps.espn.get(x.espn) : undefined);
      if (id) playerIds.push(id);
      else unmatched++;
    }
    return { id: f.id, name: f.name || `Team ${f.id}`, owner: f.owner_name ?? "", playerIds, starters: [], faabLeft: null };
  });
  if (!teams.length) throw new Error("MyFantasyLeague returned no teams for that league.");
  const last = Math.round(Number(league.lastRegularSeasonWeek));
  const playoffWeeks = Number.isFinite(last) && last > 0 ? normalizePlayoffWeeks([last + 1, last + 2, last + 3].filter((w) => w <= 17)) : normalizePlayoffWeeks(null);
  return { provider: "mfl", name: league.name ?? `MFL league ${leagueId}`, sport: "nfl", scoring, slots, teams, faabBudget: null, unmatched, refreshedAt: new Date().toISOString(), playoffWeeks, suggestedTeamId: null };
}

/* ------------------------------- App leagues ------------------------------ */

export async function appLeaguesFor(userId: string) {
  const db = await admin();
  const { data } = await db.from("league_members").select("league_id, leagues!inner(id, name, sport)").eq("user_id", userId).eq("status", "active");
  return (data ?? [])
    .map((r) => (r as unknown as { leagues: { id: string; name: string; sport: string | null } }).leagues)
    .filter((l) => (l.sport ?? "nfl") === "nfl")
    .map((l) => ({ id: l.id, name: l.name }));
}

/**
 * What the pool needs to know about a BB league, and nothing else: that the person is in it, its scoring rules,
 * whether it uses our projections, and its playoff weeks. Two reads side by side. (The pool request used to load
 * the whole league first: membership, then every team and roster spot, then who manages what, then the settings
 * again, one after another.) The Lab scoring is worked out by the same function `appLeagueCore` uses.
 */
export async function appLeaguePoolContext(userId: string, leagueId: string): Promise<{ scoring: LabScoring; rules: ScoringRules | null; useApp: boolean; playoffWeeks: number[] }> {
  const db = await admin();
  const [{ data: member }, { data: settings, error }] = await Promise.all([
    db.from("league_members").select("role").eq("league_id", leagueId).eq("user_id", userId).eq("status", "active").maybeSingle(),
    db.from("league_settings").select("roster_slots_json, scoring_json, team_count, schedule_json, projection_source").eq("league_id", leagueId).maybeSingle(),
  ]);
  if (!member) throw new Error("You are not in this league.");
  if (error) throw new Error("Unable to load your league's scoring rules.");
  const { scoring, playoffWeeks } = await labShapeOf(settings, async () => {
    const { count } = await db.from("teams_v2").select("id", { count: "exact", head: true }).eq("league_id", leagueId);
    return count ?? 10;
  });
  return { scoring, rules: (settings?.scoring_json ?? null) as unknown as ScoringRules | null, useApp: settings?.projection_source !== "feed", playoffWeeks };
}

/** A league's settings as the Lab reads them: lineup spots, Lab scoring and playoff weeks. `teamCount` is only asked when the settings don't say. */
async function labShapeOf(settings: { roster_slots_json?: unknown; scoring_json?: unknown; team_count?: number | null; schedule_json?: unknown } | null | undefined, teamCount: () => number | Promise<number>) {
  const slotDefs = (Array.isArray(settings?.roster_slots_json) ? settings!.roster_slots_json : []) as { slot: string; count: number }[];
  const slots: string[] = [];
  for (const s of slotDefs) for (let i = 0; i < n(s.count); i++) slots.push(s.slot);
  const sc = (settings?.scoring_json ?? {}) as Record<string, unknown>;
  const scoring = normalizeScoring({ rec: sc['rec'] === undefined ? 1 : n(sc['rec']), tePrem: n(sc['rec_te_bonus']), passTd: sc['pass_td'] === undefined ? 4 : n(sc['pass_td']), superflex: slots.includes("SUPERFLEX") || slots.includes("OP"), teams: settings?.team_count ?? (await teamCount()) });
  const sched = (settings?.schedule_json ?? {}) as { playoff_weeks?: unknown };
  return { slots, scoring, playoffWeeks: normalizePlayoffWeeks(sched.playoff_weeks) };
}

export async function fetchAppLeague(userId: string, leagueId: string): Promise<LabLeague> {
  const db = await admin();
  const { data: member } = await db.from("league_members").select("role").eq("league_id", leagueId).eq("user_id", userId).eq("status", "active").maybeSingle();
  if (!member) throw new Error("You are not in this league.");
  const league = await appLeagueCore(leagueId);
  const mineIds = new Set(await (await import("./team-access.server")).managedTeamIds(userId, leagueId));
  return { ...league, myTeamId: league.teams.find((t) => mineIds.has(t.id))?.id ?? null };
}

/** A BB league as the Lab sees it, with no viewer (background jobs). */
export async function appLeagueCore(leagueId: string): Promise<LabLeague> {
  const db = await admin();
  const [{ data: league }, { data: settings }, { data: teams }, { data: spots }] = await Promise.all([
    db.from("leagues").select("name, sport").eq("id", leagueId).maybeSingle(),
    db.from("league_settings").select("roster_slots_json, scoring_json, waiver_json, team_count, schedule_json").eq("league_id", leagueId).maybeSingle(),
    db.from("teams_v2").select("id, name, owner_user_id, faab_balance").eq("league_id", leagueId),
    db.from("roster_spots").select("team_id, player_id").eq("league_id", leagueId),
  ]);
  const { slots, scoring, playoffWeeks } = await labShapeOf(settings, () => teams?.length ?? 10);
  const w = (settings?.waiver_json ?? {}) as { type?: string; faab_budget?: number };
  const faabBudget = w.type === "faab" ? n(w.faab_budget) || 100 : null;
  const byTeam = new Map<string, string[]>();
  for (const s of spots ?? []) (byTeam.get(s.team_id) ?? byTeam.set(s.team_id, []).get(s.team_id)!).push(s.player_id);
  const labTeams: LabTeam[] = (teams ?? []).map((t) => ({ id: t.id, name: t.name, owner: "", playerIds: byTeam.get(t.id) ?? [], starters: [], faabLeft: faabBudget !== null ? n(t.faab_balance) : null }));
  return { key: `app:${leagueId}`, provider: "app", name: league?.name ?? "My league", sport: "nfl", scoring, slots: slots.length ? slots : DEFAULT_SLOTS, teams: labTeams, myTeamId: null, faabBudget, unmatched: 0, refreshedAt: new Date().toISOString(), playoffWeeks };
}
