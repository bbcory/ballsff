/**
 * Projection moves: snapshots, the Monday 12 AM update, the Tuesday finish,
 * the alert and the per-team read. Rules and wording live in pure
 * projection-moves.ts. Tables: projection_move_snaps / projection_move_runs (0278).
 *
 * - "before": taken on every reminders run (every 15 min) while the current
 *   week hasn't kicked off, only when next week's projections changed since the
 *   last copy. The last copy before the first kickoff is the one compared against.
 * - "after": Monday 12 AM ET once every game before Monday is final. Rebuilds
 *   next week's projections with this week's usage first. Teams still to play
 *   (Monday night) are pending.
 * - Tuesday rollover: re-copies "after" for everyone (Monday night players
 *   included) right after its own projection rebuild.
 */
import type { SupabaseClient } from "@supabase/supabase-js";
import type { StatLine } from "./scoring";
import { scoreProjection, scoreStatLine } from "./scoring";
import type { ScoringRules } from "./league-settings";
import { selectWeeklyProjection } from "./projection-selection";
import { canonicalTeamCode } from "./nfl-team-codes";
import { beforeOpen, mondayDue, moveSummary, netMove, sortMoves, lastName, type GameTime, type MoveFacts, type MovePlayer, type ProjectionMoves, type WeekLine } from "./projection-moves";

const POSITIONS = new Set(["QB", "RB", "WR", "TE", "K", "DEF"]);

async function admin() {
  return (await import("@/integrations/supabase/client.server")).supabaseAdmin;
}
/** The 0278 tables aren't in the generated types until Lovable regenerates them. */
async function raw() {
  return (await admin()) as unknown as SupabaseClient;
}

const code = (t: string | null | undefined) => canonicalTeamCode(t ?? "") ?? String(t ?? "").toUpperCase();

interface SnapRow {
  player_id: string;
  position: string;
  team: string;
  opponent: string;
  injury: string;
  app_known: boolean;
  app_stats: StatLine | null;
  feed_stats: StatLine | null;
  contributions: Record<string, unknown> | null;
}

interface RunRow {
  season: number;
  week: number;
  before_at: string | null;
  before_source: string | null;
  after_at: string | null;
  pending_teams: string[] | null;
  final_at: string | null;
  notified_at: string | null;
}

/** Supabase hands back at most 1,000 rows a read; page through everything. */
async function pageAll<T>(read: (from: number, to: number) => PromiseLike<{ data: unknown; error: { message: string } | null }>): Promise<T[]> {
  const out: T[] = [];
  for (let page = 0; page < 30; page++) {
    const { data, error } = await read(page * 1000, page * 1000 + 999);
    if (error) throw new Error(error.message);
    const rows = (data ?? []) as T[];
    out.push(...rows);
    if (rows.length < 1000) break;
  }
  return out;
}

async function weekGames(season: number, week: number): Promise<GameTime[]> {
  const db = await admin();
  const { data } = await db.from("nfl_games").select("home_team, away_team, status, kickoff").eq("season", season).eq("week", week);
  return (data ?? []).map((g) => ({ home: code(g.home_team), away: code(g.away_team), status: g.status, kickoff: g.kickoff }));
}

async function readRun(season: number, week: number): Promise<RunRow | null> {
  const db = await raw();
  const { data, error } = await db.from("projection_move_runs").select("*").eq("season", season).eq("week", week).maybeSingle();
  if (error) throw new Error(error.message);
  return (data as RunRow | null) ?? null;
}

async function saveRun(row: Partial<RunRow> & { season: number; week: number }) {
  const db = await raw();
  const { error } = await db.from("projection_move_runs").upsert(row, { onConflict: "season,week" });
  if (error) throw new Error(error.message);
}

/** Next week's projections as they stand now (ours + the feed + injury tags). */
async function currentProjections(season: number, week: number) {
  const db = await admin();
  type AppRow = { player_id: string; position: string; opponent: string | null; stats_json: unknown; contributions: unknown; updated_at: string };
  type FeedRow = { player_id: string; stats_json: unknown; updated_at: string };
  const [app, feed] = await Promise.all([
    pageAll<AppRow>((a, b) => db.from("player_projections_app").select("player_id, position, opponent, stats_json, contributions, updated_at").eq("season", season).eq("week", week).range(a, b)),
    pageAll<FeedRow>((a, b) => db.from("player_projections").select("player_id, stats_json, updated_at").eq("season", season).eq("week", week).range(a, b)),
  ]);
  const ids = [...new Set([...app.map((r) => r.player_id), ...feed.map((r) => r.player_id)])];
  const players = new Map<string, { position: string; nfl_team: string; injury_status: string }>();
  for (let i = 0; i < ids.length; i += 300) {
    const { data } = await db.from("nfl_players").select("id, position, nfl_team, injury_status").in("id", ids.slice(i, i + 300));
    for (const p of data ?? []) players.set(p.id, p);
  }
  const appBy = new Map(app.map((r) => [r.player_id, r]));
  const feedBy = new Map(feed.map((r) => [r.player_id, r]));
  const rows: SnapRow[] = [];
  for (const id of ids) {
    const p = players.get(id);
    const a = appBy.get(id);
    const position = p?.position ?? a?.position ?? "";
    if (!POSITIONS.has(position)) continue;
    rows.push({
      player_id: id,
      position,
      team: code(p?.nfl_team),
      opponent: code(a?.opponent),
      injury: p?.injury_status ?? "",
      app_known: Boolean(a),
      app_stats: (a?.stats_json as StatLine | null) ?? null,
      feed_stats: (feedBy.get(id)?.stats_json as StatLine | null) ?? null,
      contributions: (a?.contributions as Record<string, unknown> | null) ?? null,
    });
  }
  const latest = (xs: { updated_at: string }[]) => xs.reduce((m, r) => (r.updated_at > m ? r.updated_at : m), "");
  // Injury tags are part of the copy too: a status change alone counts as a change.
  const tags = rows.reduce((h, r) => (h * 31 + [...r.injury].reduce((t, c) => t + c.charCodeAt(0), 0)) >>> 0, 7);
  return { rows, source: `${latest(app)}|${latest(feed)}|${app.length}|${feed.length}|${tags}` };
}

async function saveStage(season: number, week: number, stage: "before" | "after", rows: SnapRow[]) {
  const db = await raw();
  const now = new Date().toISOString();
  const payload = rows.map((r) => ({ season, week, stage, ...r, saved_at: now }));
  for (let i = 0; i < payload.length; i += 500) {
    const { error } = await db.from("projection_move_snaps").upsert(payload.slice(i, i + 500), { onConflict: "season,week,stage,player_id" });
    if (error) throw new Error(error.message);
  }
}

/** ET calendar date (YYYY-MM-DD) of a moment. */
function etDate(ms: number): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "America/New_York", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date(ms));
}

/**
 * Injury tags as they stood on `day` (before the week's first kickoff), from the
 * injury history (ESPN ids). Players with no history keep today's tag: we can't
 * tell, and guessing healthy would invent a move.
 */
async function injuryTagsOn(day: string, players: Map<string, { espn_id: string | null; injury_status: string }>) {
  const db = await admin();
  const byEspn = new Map<string, string>();
  for (const [id, p] of players) if (p.espn_id) byEspn.set(String(p.espn_id), id);
  const espnIds = [...byEspn.keys()];
  const stints = new Map<string, Array<{ started_on: string; returned_on: string | null; worst_level: string }>>();
  for (let i = 0; i < espnIds.length; i += 300) {
    const { data } = await db.from("injury_stints").select("athlete_id, started_on, returned_on, worst_level").eq("sport", "nfl").in("athlete_id", espnIds.slice(i, i + 300));
    for (const r of data ?? []) {
      const list = stints.get(r.athlete_id) ?? [];
      list.push({ started_on: r.started_on, returned_on: r.returned_on, worst_level: r.worst_level ?? "" });
      stints.set(r.athlete_id, list);
    }
  }
  const word = (level: string) => (!level ? "" : /^ir$/i.test(level) ? "IR" : level.charAt(0).toUpperCase() + level.slice(1).toLowerCase());
  const out = new Map<string, string>();
  for (const [id, p] of players) {
    const list = p.espn_id ? stints.get(String(p.espn_id)) : undefined;
    if (!list?.length) { out.set(id, p.injury_status ?? ""); continue; }
    const open = list.find((st) => st.started_on <= day && (!st.returned_on || st.returned_on > day));
    out.set(id, open ? word(open.worst_level) : "");
  }
  return out;
}

/**
 * Catch-up for a missed "before" copy (the feature shipped after Week 12's games;
 * also covers a job that didn't run). Rebuilds `target` week's projection the way
 * it stood before the previous week's games: only games before that week, injury
 * tags from the injury history as of its first kickoff. Our projection only; the
 * outside feed keeps today's number in both copies (we never stored its old one).
 */
export async function rebuildBeforeCopy(season: number, target: number) {
  const prevGames = await weekGames(season, target - 1);
  const kicks = prevGames.flatMap((g) => (g.kickoff ? [Date.parse(g.kickoff)] : [])).filter(Number.isFinite);
  if (!kicks.length) return { skipped: "no games for the week before" };
  const day = etDate(Math.min(...kicks));
  const { rebuildProjections } = await import("./projection.server");
  const rebuilt = await rebuildProjections(season, target, { asOf: target - 1, write: false });
  const { rows: now } = await currentProjections(season, target);
  const appBy = new Map((rebuilt.rows ?? []).map((r) => [r.playerId, r]));
  const db = await admin();
  const players = new Map<string, { espn_id: string | null; injury_status: string }>();
  const ids = now.map((r) => r.player_id);
  for (let i = 0; i < ids.length; i += 300) {
    const { data } = await db.from("nfl_players").select("id, espn_id, injury_status").in("id", ids.slice(i, i + 300));
    for (const p of data ?? []) players.set(p.id, { espn_id: p.espn_id ?? null, injury_status: p.injury_status ?? "" });
  }
  const tags = await injuryTagsOn(day, players);
  const rows: SnapRow[] = now.map((r) => {
    const a = appBy.get(r.player_id);
    return {
      ...r,
      injury: tags.get(r.player_id) ?? r.injury,
      app_known: Boolean(a),
      app_stats: a ? a.stats : null,
      contributions: a ? a.contributions : null,
      opponent: a?.opponent ? code(a.opponent) : r.opponent,
    };
  });
  if (!rows.length) return { skipped: "no projections" };
  await saveStage(season, target, "before", rows);
  await saveRun({ season, week: target, before_at: new Date().toISOString(), before_source: `rebuilt:asOf${target - 1}` });
  return { before: rows.length, rebuilt: true, asOfDay: day };
}

/** Reminders job (every 15 minutes): keeps "before" current and runs Monday's update. */
export async function projectionMovesTick(now = new Date()) {
  const { currentWeek } = await import("./lineup.server");
  const { season, week } = await currentWeek();
  if (week >= 18) return { skipped: "regular season over" };
  const next = week + 1;
  const [games, run] = await Promise.all([weekGames(season, week), readRun(season, next)]);

  // Catch-up, one step per run (each step rebuilds projections, so they don't share a run):
  // - this week's games are underway or done and next week never got a "before" copy;
  // - or the week turned over (Tue/Wed) and this week's moves never finished.
  if (!beforeOpen(games, now) && !run?.before_at) {
    return { catchUp: await rebuildBeforeCopy(season, next) };
  }
  if (beforeOpen(games, now) && week > 1) {
    const thisRun = await readRun(season, week);
    if (!thisRun?.before_at) return { catchUp: await rebuildBeforeCopy(season, week) };
    if (!thisRun.final_at) return { catchUp: await finishProjectionMoves(season, week) };
  }

  if (beforeOpen(games, now)) {
    const { rows, source } = await currentProjections(season, next);
    if (!rows.length) return { skipped: "no projections for next week yet" };
    if (run?.before_source === source) return { before: "unchanged" };
    await saveStage(season, next, "before", rows);
    await saveRun({ season, week: next, before_at: now.toISOString(), before_source: source });
    return { before: rows.length };
  }

  const due = mondayDue(games, now);
  if (!due) return { skipped: "not Monday's update yet" };
  if (!run?.before_at) return { skipped: "no before copy for this week" };
  if (run.after_at) return { skipped: "already updated" };

  // This week's usage first, so the rebuild sees Sunday's roles.
  await (await import("./usage.server")).buildUsageWeek(season, week).catch(() => 0);
  await (await import("./projection.server")).rebuildProjections(season, next);
  const { rows } = await currentProjections(season, next);
  await saveStage(season, next, "after", rows);
  await saveRun({ season, week: next, after_at: new Date().toISOString(), pending_teams: due.pending });
  const notified = await notifyProjectionMoves(season, next).catch((e) => ({ error: String(e) }));
  return { after: rows.length, pending: due.pending.length, notified };
}

/** Tuesday rollover, after its projection rebuild: the full copy, Monday night players included. */
export async function finishProjectionMoves(season: number, week: number) {
  const run = await readRun(season, week);
  if (!run?.before_at) return { skipped: "no before copy" };
  if (run.final_at) return { skipped: "already finished" };
  const { rows } = await currentProjections(season, week);
  if (!rows.length) return { skipped: "no projections" };
  await saveStage(season, week, "after", rows);
  const at = new Date().toISOString();
  await saveRun({ season, week, after_at: run.after_at ?? at, final_at: at, pending_teams: [] });
  const notified = await notifyProjectionMoves(season, week).catch((e) => ({ error: String(e) }));
  return { after: rows.length, notified };
}

// ---------------------------------------------------------------------------
// League-scored numbers
// ---------------------------------------------------------------------------

function leagueNumber(snap: SnapRow, scoring: ScoringRules, useApp: boolean, onBye: boolean, prior: number[]): number {
  const appPoints = useApp && snap.app_stats ? Math.round(scoreProjection(snap.app_stats, snap.position, scoring) * 100) / 100 : undefined;
  const value = selectWeeklyProjection({
    position: snap.position,
    injury: snap.injury,
    onBye,
    appPoints,
    appKnown: useApp && snap.app_known,
    feedStats: snap.feed_stats,
    scoring,
    prior,
  });
  return Math.round(value * 10) / 10;
}

async function snapsFor(season: number, week: number, ids: string[]) {
  const db = await raw();
  const out = { before: new Map<string, SnapRow>(), after: new Map<string, SnapRow>() };
  for (let i = 0; i < ids.length; i += 300) {
    const { data, error } = await db.from("projection_move_snaps").select("stage, player_id, position, team, opponent, injury, app_known, app_stats, feed_stats, contributions").eq("season", season).eq("week", week).in("player_id", ids.slice(i, i + 300));
    if (error) throw new Error(error.message);
    for (const r of (data ?? []) as (SnapRow & { stage: "before" | "after" })[]) out[r.stage].set(r.player_id, r);
  }
  return out;
}

function byeTeams(games: GameTime[]): ((team: string) => boolean) {
  const playing = new Set(games.flatMap((g) => [g.home, g.away]));
  // Only trust a bye when the week is really loaded (10+ games).
  return (team) => games.length >= 10 && Boolean(team) && !playing.has(team);
}

const numberKeys = (c: Record<string, unknown> | null) => {
  const out: Record<string, number> = {};
  for (const [k, v] of Object.entries(c ?? {})) if (typeof v === "number" && !["total", "priorWeight", "games"].includes(k)) out[k] = v;
  return out;
};
const notesOf = (c: Record<string, unknown> | null) => (Array.isArray(c?.["notes"]) ? (c!["notes"] as unknown[]).map(String) : []);

// ---------------------------------------------------------------------------
// The alert
// ---------------------------------------------------------------------------

/** Once per week: an in-app entry for every manager (push for those who switched it on). */
export async function notifyProjectionMoves(season: number, week: number) {
  const db = await raw();
  const { data: claimed } = await db.from("projection_move_runs").update({ notified_at: new Date().toISOString() }).eq("season", season).eq("week", week).is("notified_at", null).select("week");
  if (!claimed?.length) return { skipped: "already sent" };

  const adb = await admin();
  const { data: leagues } = await adb.from("leagues").select("id, name, league_format, status").eq("sport", "nfl").eq("season_year", season);
  const live = (leagues ?? []).filter((l) => l.league_format !== "playoff" && !["setup", "drafting", "complete"].includes(l.status));
  const [{ scoringFor }, { leagueUsesAppProjections }, nextGames] = await Promise.all([
    import("./matchup-grade.server"),
    import("./projection.server"),
    weekGames(season, week),
  ]);
  const isBye = byeTeams(nextGames);
  const run = await readRun(season, week);
  const pending = new Set(run?.pending_teams ?? []);
  const entries: { userId: string; leagueId: string; title: string; body: string }[] = [];
  for (const league of live) {
    try {
      const [{ data: teams }, { data: spots }, scoring, useApp] = await Promise.all([
        adb.from("teams_v2").select("id, owner_user_id").eq("league_id", league.id),
        adb.from("roster_spots").select("team_id, player_id").eq("league_id", league.id),
        scoringFor(league.id),
        leagueUsesAppProjections(league.id),
      ]);
      const ids = [...new Set((spots ?? []).map((s) => s.player_id))];
      if (!ids.length) continue;
      const [snaps, names] = await Promise.all([
        snapsFor(season, week, ids),
        adb.from("nfl_players").select("id, full_name").in("id", ids).then((r) => new Map((r.data ?? []).map((p) => [p.id, p.full_name]))),
      ]);
      for (const team of teams ?? []) {
        if (!team.owner_user_id) continue;
        const rows = (spots ?? []).filter((s) => s.team_id === team.id).flatMap((s) => {
          const after = snaps.after.get(s.player_id);
          if (!after) return [];
          const before = snaps.before.get(s.player_id);
          const bye = isBye(after.team);
          return [{
            id: s.player_id,
            pending: pending.has(after.team),
            before: before ? leagueNumber(before, scoring, useApp, bye, []) : null,
            after: leagueNumber(after, scoring, useApp, bye, []),
          }];
        });
        const sorted = sortMoves(rows);
        const top = sorted[0];
        if (!top || top.before === null || top.pending) continue;
        const move = top.after - top.before;
        const net = netMove(rows);
        entries.push({
          userId: team.owner_user_id,
          leagueId: league.id,
          title: `Week ${week} projection moves are in`,
          body: `Biggest: ${lastName(names.get(top.id) ?? "a player")} ${move >= 0 ? "+" : "−"}${Math.abs(move).toFixed(1)} · ${net >= 0 ? "+" : "−"}${Math.abs(net).toFixed(1)} across your roster · ${league.name}`,
        });
      }
    } catch (e) {
      console.error("[projection-moves] league", league.id, e);
    }
  }
  const { notifyProjectionMovesReady } = await import("./notify.server");
  await notifyProjectionMovesReady(entries);
  return { managers: entries.length };
}

// ---------------------------------------------------------------------------
// Per-team read
// ---------------------------------------------------------------------------

export async function readProjectionMoves(leagueId: string, userId: string, teamIdArg?: string | null): Promise<ProjectionMoves> {
  const [{ leagueNow }, { myTeamInLeague }] = await Promise.all([import("./lineup.server"), import("./team-access.server")]);
  const { season, week: cw } = await leagueNow(leagueId);
  let run: RunRow | null = null;
  for (const w of [cw + 1, cw]) {
    const r = await readRun(season, w).catch(() => null);
    if (r?.after_at) { run = r; break; }
  }
  if (!run) {
    const pendingRun = await readRun(season, cw + 1).catch(() => null);
    return { ready: false, week: cw + 1, waitingFor: pendingRun?.before_at ? "monday" : "before" };
  }
  const week = run.week;
  const played = week - 1;
  const adb = await admin();
  const team = teamIdArg
    ? (await adb.from("teams_v2").select("id, name").eq("id", teamIdArg).eq("league_id", leagueId).maybeSingle()).data
    : await myTeamInLeague<{ id: string; name: string }>(leagueId, userId, "id, name");
  if (!team) return { ready: true, week, afterAt: run.after_at!, final: Boolean(run.final_at), teamId: null, players: [], net: 0 };

  const { data: spots } = await adb.from("roster_spots").select("player_id").eq("team_id", team.id);
  const ids = [...new Set((spots ?? []).map((s) => s.player_id))];
  const [{ scoringFor }, { leagueUsesAppProjections }] = await Promise.all([import("./matchup-grade.server"), import("./projection.server")]);
  type UsageRow = { player_id: string; week: number; played: boolean; targets: number; carries: number; pass_attempts: number; snap_share: number; stats_json: unknown };
  const [snaps, people, usage, scoring, useApp, playedGames, nextGames] = await Promise.all([
    snapsFor(season, week, ids),
    ids.length ? adb.from("nfl_players").select("id, full_name, position, nfl_team, headshot_url, injury_status").in("id", ids).then((r) => r.data ?? []) : Promise.resolve([]),
    ids.length
      ? pageAll<UsageRow>((a, b) => adb.from("player_usage_weekly").select("player_id, week, played, targets, carries, pass_attempts, snap_share, stats_json").eq("season", season).lte("week", played).in("player_id", ids).range(a, b)).catch(() => [] as UsageRow[])
      : Promise.resolve([] as UsageRow[]),
    scoringFor(leagueId),
    leagueUsesAppProjections(leagueId),
    weekGames(season, played),
    weekGames(season, week),
  ]);
  const teamPlayed = new Set(playedGames.flatMap((g) => [g.home, g.away]));
  const isBye = byeTeams(nextGames);
  const pending = new Set(run.pending_teams ?? []);
  const byPlayer = new Map<string, WeekLine[]>();
  const meta = new Map(people.map((p) => [p.id, p]));
  for (const u of usage) {
    const pos = meta.get(u.player_id)?.position ?? "";
    const stats = (u.stats_json ?? {}) as StatLine;
    const line: WeekLine = {
      week: u.week,
      played: Boolean(u.played),
      points: Math.round(scoreStatLine(stats, pos, scoring) * 10) / 10,
      targets: Number(u.targets) || 0,
      carries: Number(u.carries) || 0,
      passAttempts: Number(u.pass_attempts) || 0,
      snapShare: Number(u.snap_share) || 0,
      stats,
    };
    const list = byPlayer.get(u.player_id) ?? [];
    list.push(line);
    byPlayer.set(u.player_id, list);
  }

  const rows: (MovePlayer & { facts: MoveFacts })[] = [];
  for (const id of ids) {
    const after = snaps.after.get(id);
    const p = meta.get(id);
    if (!after || !p) continue;
    const before = snaps.before.get(id) ?? null;
    const weeks = (byPlayer.get(id) ?? []).sort((a, b) => a.week - b.week);
    const earlier = weeks.filter((w) => w.week < played);
    const game = weeks.find((w) => w.week === played) ?? null;
    const bye = isBye(after.team);
    const priorAfter = weeks.filter((w) => w.played).map((w) => w.points);
    const priorBefore = earlier.filter((w) => w.played).map((w) => w.points);
    const bNum = before ? leagueNumber(before, scoring, useApp, bye, priorBefore) : null;
    const aNum = leagueNumber(after, scoring, useApp, bye, priorAfter);
    const bc = numberKeys(before?.contributions ?? null);
    const ac = numberKeys(after.contributions);
    const drivers: Record<string, number> = {};
    for (const k of new Set([...Object.keys(bc), ...Object.keys(ac)])) drivers[k] = (ac[k] ?? 0) - (bc[k] ?? 0);
    const oldNotes = new Set(notesOf(before?.contributions ?? null));
    const facts: MoveFacts = {
      id,
      name: p.full_name,
      position: p.position,
      week: played,
      before: bNum,
      after: aNum,
      pending: pending.has(after.team),
      byeNext: bye,
      opponent: after.opponent,
      injuryBefore: before?.injury ?? "",
      injuryAfter: after.injury,
      teamPlayed: playedGames.length < 10 || teamPlayed.has(code(p.nfl_team)),
      game,
      earlier,
      drivers,
      newNotes: notesOf(after.contributions).filter((n) => !oldNotes.has(n)),
    };
    rows.push({
      id,
      name: p.full_name,
      position: p.position,
      team: code(p.nfl_team),
      opponent: after.opponent,
      headshot: p.headshot_url,
      before: bNum,
      after: aNum,
      pending: facts.pending,
      bye,
      injury: p.injury_status ?? "",
      why: [],
      facts,
    });
  }
  // Wording is chosen biggest move first, so the lines that matter most get first pick of the openings.
  const used = new Set<string>();
  const sorted = sortMoves(rows).map(({ facts, ...row }) => ({ ...row, why: moveSummary(facts, used) }));
  const firstKick = Math.min(...nextGames.flatMap((g) => (g.kickoff ? [Date.parse(g.kickoff)] : [])));
  return {
    ready: true,
    week,
    afterAt: run.after_at!,
    final: Boolean(run.final_at),
    fresh: Number.isFinite(firstKick) ? Date.now() < firstKick : true,
    teamId: team.id,
    teamName: team.name,
    net: netMove(sorted),
    players: sorted,
  };
}
