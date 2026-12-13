/**
 * Background automation: warm the trade value boards, alert managers when a
 * player's projection falls sharply, send each manager a waiver pick the night
 * before waivers run, save and grade Lab prediction calls, report how well the
 * win-chance bar is calibrated, and send the admin a daily digest of app errors.
 * Each job is idempotent and works inside a time budget so repeat runs are safe.
 */
import { pagedQuery } from "@/lib/paged-read";
import type { SupabaseClient } from "@supabase/supabase-js";

import { mergeBaseline, projectionDrops } from "./projection-watch";

async function admin() {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  return supabaseAdmin;
}

/** For tables newer than the generated types. */
async function untyped() {
  return (await admin()) as unknown as SupabaseClient;
}

const ACTIVE = ["in_season", "playoffs", "active"];

async function activeNflLeagues() {
  const db = await admin();
  const { data } = await db.from("leagues").select("id, name, sport, status, is_test_league, league_format").in("status", ACTIVE);
  return (data ?? []).filter((l) => (l.sport ?? "nfl") === "nfl" && !l.is_test_league && l.league_format !== "playoff").map((l) => ({ id: l.id as string, name: l.name as string }));
}

async function siteAdminIds() {
  const db = await admin();
  const { data } = await db.from("user_roles").select("user_id").eq("role", "admin");
  return (data ?? []).map((r) => r.user_id as string);
}

/* ------------------------------ Value boards ------------------------------ */

const WARM_BUDGET_MS = 100_000;
const WARM_OLDER_THAN_MS = 3 * 3600_000;

/** Rebuild each active league's trade value board when its saved copy is 3+ hours old. */
export async function warmValueBoards() {
  const started = Date.now();
  const { valueBoardKey, buildLabBoard } = await import("./admin-trade-lab.server");
  const { labCacheBuiltAt, primeLab } = await import("./lab-cache.server");
  const leagues = await activeNflLeagues();
  let warmed = 0, fresh = 0, failed = 0, left = 0;
  for (const l of leagues) {
    if (Date.now() - started > WARM_BUDGET_MS) { left++; continue; }
    const key = await valueBoardKey(l.id);
    const at = await labCacheBuiltAt(key);
    if (at && Date.now() - at < WARM_OLDER_THAN_MS) { fresh++; continue; }
    try { await primeLab(key, () => buildLabBoard(l.id)); warmed++; } catch (e) { failed++; console.error("[value-board-warm]", l.id, e); }
  }
  return { leagues: leagues.length, warmed, fresh, failed, left };
}

/* --------------------------- Projection drops ----------------------------- */

const WATCH_KEY = (season: number, week: number) => `projection-watch:${season}:${week}`;

/**
 * Compare this week's projections with where they opened. A rostered player
 * who opened at 8+ points and lost 35%+ (and 4+ points) before his game gets
 * one alert per week to every manager who rosters him.
 */
export async function runProjectionWatch() {
  const db = await admin();
  const raw = await untyped();
  const { currentWeek } = await import("./lineup.server");
  const { season, week } = await currentWeek();

  const [{ data: rows }, { data: games }, { data: saved }] = await Promise.all([
    pagedQuery(db.from("player_projections_app").select("player_id, points_ppr, team").eq("season", season).eq("week", week), 5000),
    db.from("nfl_games").select("home_team, away_team, kickoff, status").eq("season", season).eq("week", week),
    raw.from("lab_cache").select("payload").eq("key", WATCH_KEY(season, week)).maybeSingle(),
  ]);
  if (!rows?.length) return { season, week, players: 0, drops: 0, sent: 0 };

  // Players whose game has started are left alone.
  const started = new Set<string>();
  for (const g of games ?? []) {
    if (g.status !== "pre" || (g.kickoff && Date.parse(g.kickoff) <= Date.now())) { started.add(g.home_team); started.add(g.away_team); }
  }
  const now = new Map<string, number>();
  const teamOf = new Map<string, string>();
  for (const r of rows) { now.set(r.player_id, Number(r.points_ppr ?? 0)); teamOf.set(r.player_id, r.team); }

  const base = ((saved?.payload as { base?: Record<string, number> } | null)?.base) ?? {};
  const firstRun = Object.keys(base).length === 0;
  const nextBase = mergeBaseline(base, now);
  await raw.from("lab_cache").upsert({ key: WATCH_KEY(season, week), payload: { base: nextBase }, built_at: new Date().toISOString() }, { onConflict: "key" });
  if (firstRun) return { season, week, players: now.size, drops: 0, sent: 0, baseline: true };

  const drops = projectionDrops(base, now).filter((d) => !started.has(teamOf.get(d.id) ?? ""));
  if (!drops.length) return { season, week, players: now.size, drops: 0, sent: 0 };

  const ids = drops.map((d) => d.id);
  const leagues = new Set((await activeNflLeagues()).map((l) => l.id));
  // Leagues set to the outside feed don't show our number, so a drop in ours isn't their news (Dec 13, 2026).
  if (leagues.size) {
    const { data: feedLeagues } = await db.from("league_settings").select("league_id").eq("projection_source", "feed").in("league_id", [...leagues].slice(0, 1000));
    for (const l of feedLeagues ?? []) leagues.delete(l.league_id as string);
  }
  const [{ data: spots }, { data: names }] = await Promise.all([
    db.from("roster_spots").select("player_id, league_id, team_id").in("player_id", ids),
    db.from("nfl_players").select("id, full_name").in("id", ids),
  ]);
  const teamIds = [...new Set((spots ?? []).filter((s) => leagues.has(s.league_id)).map((s) => s.team_id))];
  if (!teamIds.length) return { season, week, players: now.size, drops: drops.length, sent: 0 };
  const { data: teams } = await db.from("teams_v2").select("id, owner_user_id").in("id", teamIds);
  const ownerOf = new Map<string, string | null>((teams ?? []).map((t) => [t.id as string, t.owner_user_id as string | null]));
  const nameOf = new Map<string, string>((names ?? []).map((p) => [p.id as string, p.full_name as string]));

  const { notifyDigest, once } = await import("./notify.server");
  const entries: Array<{ users: string[]; item: { title: string; body: string; path: string } }> = [];
  for (const d of drops) {
    if (!(await once(`projection-drop:${season}:${week}:${d.id}`))) continue;
    const users = [...new Set<string>((spots ?? []).filter((s) => s.player_id === d.id && leagues.has(s.league_id)).map((s) => ownerOf.get(s.team_id)).filter((u): u is string => Boolean(u)))];
    if (!users.length) continue;
    const name = nameOf.get(d.id) ?? "A player on your roster";
    entries.push({ users, item: { title: `${name}'s projection fell ${d.pct}%`, body: `His Week ${week} projection is down from ${d.before} to ${d.after} in PPR scoring since the week opened. Likely a role or depth chart change. Check your lineup before kickoff.`, path: "/lineup" } });
  }
  if (!entries.length) return { season, week, players: now.size, drops: drops.length, sent: 0 };
  const res = await notifyDigest("player_news", entries, "Projection drops");
  return { season, week, players: now.size, drops: drops.length, alerted: entries.length, sent: res.sent };
}

/* ------------------------------ Waiver digest ----------------------------- */

const DIGEST_BUDGET_MS = 100_000;

/**
 * The night before waivers: one push per manager with the free agent that
 * helps their best lineup most, a FAAB bid range and who to drop.
 */
export async function runWaiverDigest() {
  const started = Date.now();
  const db = await admin();
  const { appLeagueCore, buildPool } = await import("./lab.server");
  const { buildIntel } = await import("./lab-intel.server");
  const { bestPickups, faabRange } = await import("./lab");
  const { depthChart, positionRanks } = await import("./player-context");
  const { notify, once } = await import("./notify.server");
  const { currentWeek } = await import("./lineup.server");
  const { season, week } = await currentWeek();

  const leagues = await activeNflLeagues();
  let sent = 0, managers = 0, skipped = 0, left = 0;
  for (const l of leagues) {
    if (Date.now() - started > DIGEST_BUDGET_MS) { left++; continue; }
    if (!(await once(`waiver-digest:${l.id}:${season}:${week}`))) { skipped++; continue; }
    try {
      const [league, { data: settings }, { data: owners }] = await Promise.all([
        appLeagueCore(l.id),
        db.from("league_settings").select("scoring_json, projection_source, waiver_json").eq("league_id", l.id).maybeSingle(),
        db.from("teams_v2").select("id, owner_user_id").eq("league_id", l.id),
      ]);
      const waiverType = (settings?.waiver_json as { type?: string } | null)?.type;
      if (waiverType === "none") continue;
      const pool = await buildPool(league.scoring, { rules: settings?.scoring_json as unknown as import("./league-settings").ScoringRules | null, useApp: settings?.projection_source !== "feed" });
      const intel = await buildIntel(league.scoring).catch(() => null);
      const roles = depthChart(pool.players, intel?.usage);
      const ranks = positionRanks(pool.players);
      const byId = new Map(pool.players.map((p) => [p.id, p]));
      const rostered = new Set(league.teams.flatMap((t) => t.playerIds));
      const free = pool.players.filter((p) => !rostered.has(p.id));
      const ownerOf = new Map<string, string | null>((owners ?? []).map((t) => [t.id as string, t.owner_user_id as string | null]));
      for (const team of league.teams) {
        const owner = ownerOf.get(team.id);
        if (!owner) continue;
        const roster = team.playerIds.map((id) => byId.get(id)).filter((p): p is NonNullable<typeof p> => Boolean(p));
        const pick = bestPickups(roster, free, league.slots, 1, { roles, ranks, scoring: league.scoring })[0];
        if (!pick) continue;
        managers++;
        const bid = league.faabBudget !== null && team.faabLeft !== null ? faabRange(pick.gain, team.faabLeft, pool.weeksLeft) : null;
        const parts = [`Adds about ${pick.gain} pts/week to your best lineup.`];
        if (bid && bid.high > 0) parts.push(`Bid ${bid.low}–${bid.high} of your ${team.faabLeft} FAAB.`);
        if (pick.drop) parts.push(`Drop ${pick.drop.name}.`);
        const res = await notify([owner], "waivers", { title: `Waiver pick: ${pick.player.name}`, body: parts.join(" "), path: "/waivers" });
        sent += res.sent ?? 0;
      }
    } catch (e) {
      console.error("[waiver-digest]", l.id, e);
    }
  }
  return { season, week, leagues: leagues.length, managers, sent, skipped, left };
}

/* ---------------------------- Lab call grading ---------------------------- */

const CALL_DEPTHS = ["starter", "deeper", "sleeper"] as const;
const CALLS_PER_BOARD = 15;

/** Save this week's Breakout / Buy low / Sell high boards (default PPR) so later weeks can grade them. */
export async function recordForecastCalls() {
  const raw = await untyped();
  const { buildPool, admin: labAdmin, pageAll } = await import("./lab.server");
  const { buildIntel } = await import("./lab-intel.server");
  const { buildForecasts, forecastBoard } = await import("./prediction-engine");
  const { rateBefore } = await import("./call-grades");
  const [pool, intel] = await Promise.all([buildPool(null), buildIntel(null)]);
  const all = buildForecasts(pool.players, intel);

  const picked: Array<{ call: "breakout" | "buy_low" | "sell_high"; depth: string; f: (typeof all)[number] }> = [];
  for (const call of ["breakout", "buy_low", "sell_high"] as const) {
    for (const depth of CALL_DEPTHS) for (const f of forecastBoard(all, call, "ALL", CALLS_PER_BOARD, depth)) picked.push({ call, depth, f });
  }
  if (!picked.length) return { season: pool.season, week: pool.week, saved: 0 };

  // The rate the call is graded against: his actual PPR per game before this week.
  const ids = [...new Set(picked.map((p) => p.f.id))];
  const weekly = await actualPprByWeek(pool.season, ids, labAdmin, pageAll);
  const rows = picked.map(({ call, depth, f }) => ({
    season: pool.season, week: pool.week, call, depth, player_id: f.id, name: f.player.name, pos: f.pos, team: f.player.team || null,
    rating: f.scores[call], confidence: f.confidence,
    rate_at_call: rateBefore(weekly.get(f.id) ?? new Map(), pool.week) ?? f.metrics.season ?? 0,
  }));
  await raw.from("forecast_calls").delete().eq("season", pool.season).eq("week", pool.week);
  const { error } = await raw.from("forecast_calls").upsert(rows, { onConflict: "season,week,call,player_id" });
  if (error) throw new Error(error.message);
  return { season: pool.season, week: pool.week, saved: rows.length };
}

type LabAdmin = Awaited<ReturnType<typeof import("./lab.server")["admin"]>>;
type PageAll = typeof import("./lab.server")["pageAll"];

async function actualPprByWeek(season: number, ids: string[], labAdmin: () => Promise<LabAdmin>, pageAll: PageAll) {
  const db = await labAdmin();
  const out = new Map<string, Map<number, number>>();
  for (let i = 0; i < ids.length; i += 200) {
    const chunk = ids.slice(i, i + 200);
    type Row = { player_id: string; week: number; pts_std: number | null; rec: number | null };
    const rows = await pageAll<Row>((a, b) => db.from("player_stats").select("player_id, week, pts_std, rec:stats_json->rec").eq("season", season).eq("season_type", "regular").in("player_id", chunk).or("source.is.null,source.neq.live").range(a, b) as never);
    for (const r of rows) {
      const m = out.get(r.player_id) ?? out.set(r.player_id, new Map()).get(r.player_id)!;
      m.set(r.week, Math.round((Number(r.pts_std ?? 0) + Number(r.rec ?? 0)) * 10) / 10);
    }
  }
  return out;
}

export interface CallTrackRecord {
  season: number;
  summary: Record<"breakout" | "buy_low" | "sell_high", { hits: number; graded: number; pending: number; hitRate: number | null }>;
  recent: Array<{ call: string; week: number; name: string; pos: string; before: number; since: number | null; result: string }>;
}

/** Hit rates for every saved call this season, graded against actual PPR scoring. */
export async function callTrackRecord(): Promise<CallTrackRecord> {
  const { durableFeed } = await import("./lab-cache.server");
  const { currentWeek } = await import("./lineup.server");
  const { season, week } = await currentWeek();
  return durableFeed(`call-track:${season}:${week}`, 30 * 60_000, 12 * 3600_000, () => gradeSeason(season, week));
}

async function gradeSeason(season: number, week: number): Promise<CallTrackRecord> {
  const raw = await untyped();
  const { admin: labAdmin, pageAll } = await import("./lab.server");
  const { gradeForecastCall, rateSince, summarizeCalls } = await import("./call-grades");
  const { data } = await pagedQuery(raw.from("forecast_calls").select("call, week, player_id, name, pos, rate_at_call").eq("season", season).lt("week", week), 5000);
  const calls = (data ?? []) as Array<{ call: "breakout" | "buy_low" | "sell_high"; week: number; player_id: string; name: string; pos: string; rate_at_call: number }>;
  const weekly = await actualPprByWeek(season, [...new Set(calls.map((c) => c.player_id))], labAdmin, pageAll);
  const graded = calls.map((c) => {
    const since = rateSince(weekly.get(c.player_id) ?? new Map(), c.week);
    const before = Number(c.rate_at_call);
    return { ...c, before, since: since.rate, result: gradeForecastCall(c.call, before, since, week - c.week) };
  });
  const summary = summarizeCalls(graded);
  const recent = graded
    .filter((g) => g.result === "hit" || g.result === "miss")
    .sort((a, b) => b.week - a.week || a.name.localeCompare(b.name))
    .slice(0, 60)
    .map((g) => ({ call: g.call, week: g.week, name: g.name, pos: g.pos, before: g.before, since: g.since, result: g.result }));
  return { season, summary, recent };
}

/* --------------------------- Win-chance accuracy -------------------------- */

/** Calibration of the matchup win-chance bar over the last ~4 months of finished matchups. */
export async function winCalibration() {
  const { durableFeed } = await import("./lab-cache.server");
  return durableFeed("win-calibration:v1", 6 * 3600_000, 48 * 3600_000, async () => {
    const db = await admin();
    const { calibrate } = await import("./win-calibration");
    const since = new Date(Date.now() - 120 * 86_400_000).toISOString();
    const points: Array<{ key: string; at: number; pct: number }> = [];
    for (let from = 0; from < 200_000; from += 1000) {
      const { data } = await db
        .from("matchup_win_history")
        .select("league_id, week, home_team_id, captured_at, home_win_pct")
        .gte("captured_at", since)
        .order("captured_at")
        .range(from, from + 999);
      for (const r of data ?? []) points.push({ key: `${r.league_id}:${r.week}:${r.home_team_id}`, at: Date.parse(r.captured_at), pct: Number(r.home_win_pct) });
      if (!data || data.length < 1000) break;
    }
    return { ...calibrate(points), builtAt: new Date().toISOString() };
  });
}

/* ------------------------------- App errors ------------------------------- */

export async function recordClientError(input: { message: string; stack: string | null; route: string; userAgent: string | null }) {
  const { errorFingerprint, normalizeMessage, shouldReport } = await import("./client-errors");
  if (!shouldReport(input.message, input.stack)) return { saved: false };
  const raw = await untyped();
  const day = new Date().toISOString().slice(0, 10);
  const { error } = await raw.rpc("record_client_error", {
    p_day: day,
    p_fingerprint: errorFingerprint(input.message, input.route),
    p_message: normalizeMessage(input.message),
    p_stack: input.stack ? input.stack.slice(0, 2000) : null,
    p_route: input.route.slice(0, 200),
    p_user_agent: input.userAgent ? input.userAgent.slice(0, 200) : null,
  });
  if (error) console.error("[client-errors] save failed", error.message);
  return { saved: !error };
}

export interface ClientErrorRow { message: string; route: string; count: number; last_seen: string; stack: string | null; user_agent: string | null }

export async function recentClientErrors(hours = 24): Promise<ClientErrorRow[]> {
  const raw = await untyped();
  const since = new Date(Date.now() - hours * 3600_000).toISOString();
  const { data } = await raw.from("client_errors").select("message, route, count, last_seen, stack, user_agent").gte("last_seen", since).order("count", { ascending: false }).limit(50);
  return (data ?? []) as ClientErrorRow[];
}

/** Daily: push the site admin a summary of yesterday's app errors, and clear rows older than 30 days. */
export async function runErrorDigest() {
  const raw = await untyped();
  const cutoff = new Date(Date.now() - 30 * 86_400_000).toISOString().slice(0, 10);
  await raw.from("client_errors").delete().lt("day", cutoff);
  const rows = await recentClientErrors(24);
  const total = rows.reduce((s, r) => s + r.count, 0);
  if (!total) return { errors: 0, sent: 0 };
  const ids = await siteAdminIds();
  if (!ids.length) return { errors: total, sent: 0 };
  const { notify } = await import("./notify.server");
  const top = rows.slice(0, 3).map((r) => `${r.count}× ${r.message.slice(0, 60)} (${r.route})`).join(" · ");
  const res = await notify(ids, "league_announcements", { title: `${total} app error${total === 1 ? "" : "s"} in the last day`, body: top, path: "/admin/health" });
  return { errors: total, kinds: rows.length, sent: res.sent };
}
