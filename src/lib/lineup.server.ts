import { nflSlotAccepts, nflSlotBreadth } from "./nfl-slots";
import { canonicalTeamCode } from "./nfl-team-codes";
import { liveInjuryCode, situationalLiveProjection, LIVE_SCRIPT_LABEL } from "./live-projection";
import { footballShareLeft } from "./win-probability";
/**
 * Lineups, schedule and weekly scoring.
 * Our database owns all of this; Sleeper only supplies player stats.
 */
import { syncNflState, syncWeekProjections, syncWeekStats } from "./sleeper.server";
import { notPlaying } from "./injury-status";
import { anyGameLive, gameStateByTeam, liveHealth, LIVE_STALE_MS } from "./nfl-live.server";
import { DEFAULT_SCORING, type ScoringRules } from "./league-settings";
import { scoreBreakdown, scoreStatLine, type PointPart, type StatLine } from "./scoring";
import { playingQbProjection, projectionFallback, selectWeeklyProjection } from "./projection-selection";
import { ensureDvp, getGradeTable, type MatchupGradeDetail } from "./matchup-grade.server";
import { formatStatLine } from "./stat-line";
import { gameStillPending, resolveFantasyWeek, seasonForDate, weekForDate } from "./season-week";



import { keepsSeat } from "./lineup-fill";

async function admin() {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  return supabaseAdmin;
}

export interface SlotDef {
  slot: string;
  count: number;
}

export const FLEX_POSITIONS = ["RB", "WR", "TE"];

export const DEFAULT_SLOTS: SlotDef[] = [
  { slot: "QB", count: 1 },
  { slot: "RB", count: 2 },
  { slot: "WR", count: 2 },
  { slot: "TE", count: 1 },
  { slot: "FLEX", count: 1 },
  { slot: "DEF", count: 1 },
  { slot: "K", count: 1 },
  { slot: "BN", count: 6 },
  { slot: "IR", count: 1 },
];

/** NFL slot rule (nfl-slots.ts): superflex/OP take QB/RB/WR/TE, flex RB/WR/TE. */
export function slotAccepts(slot: string, position: string) {
  return nflSlotAccepts(slot, position);
}

/** Starting slots in display order (everything that is not bench or IR). */
export function startingSlots(slots: SlotDef[]) {
  return slots.filter((s) => s.slot !== "BN" && s.slot !== "IR");
}

/**
 * League settings and past weeks' stats barely change during a game, but every
 * screen build read them again (docs/fantasy-speed-plan.md, Phase 4). Cached
 * per server: settings 30 s (a commissioner's edit shows within that), past
 * weeks' stats 10 min (they only change with the nightly corrections).
 */
const SETTINGS_TTL_MS = 30_000;
const slotsMemo = new Map<string, { at: number; value: Promise<SlotDef[]> }>();
const scoringMemo = new Map<string, { at: number; value: Promise<ScoringRules> }>();
function cachedFor<T>(store: Map<string, { at: number; value: Promise<T> }>, key: string, ttl: number, load: () => Promise<T>): Promise<T> {
  const hit = store.get(key);
  if (hit && Date.now() - hit.at < ttl) return hit.value;
  const value = load();
  value.catch(() => store.delete(key));
  store.set(key, { at: Date.now(), value });
  if (store.size > 500) store.delete(store.keys().next().value!);
  return value;
}

type PriorRow = { player_id: string; week: number; stats_json: unknown };
const PRIOR_TTL_MS = 10 * 60_000;
const priorMemo = new Map<string, { at: number; rows: Map<string, PriorRow[]> }>();
/** Every earlier week's stat lines for these players this season, cached per player. */
async function priorStatRows(season: number, week: number, ids: string[]): Promise<PriorRow[]> {
  if (!ids.length || week <= 1) return [];
  const key = `${season}:${week}`;
  let entry = priorMemo.get(key);
  if (!entry || Date.now() - entry.at > PRIOR_TTL_MS) {
    entry = { at: Date.now(), rows: new Map() };
    priorMemo.set(key, entry);
    if (priorMemo.size > 8) priorMemo.delete(priorMemo.keys().next().value!);
  }
  const missing = ids.filter((id) => !entry!.rows.has(id));
  if (missing.length) {
    const db = await admin();
    const fetched: PriorRow[] = [];
    for (let i = 0; i < missing.length; i += 300) {
      const { data, error } = await db.from("player_stats").select("player_id, week, stats_json").eq("season", season).lt("week", week).in("player_id", missing.slice(i, i + 300));
      // A failed lookup only loses the backup projection, as before; nothing is cached from it.
      if (error) return ids.flatMap((id) => entry!.rows.get(id) ?? []).concat(fetched);
      fetched.push(...((data ?? []) as PriorRow[]));
    }
    for (const id of missing) entry.rows.set(id, []);
    for (const r of fetched) entry.rows.get(r.player_id)?.push(r);
  }
  return ids.flatMap((id) => entry!.rows.get(id) ?? []);
}

/** The league's lineup spots (QB 1, RB 2, …), cached like everything else in settings. */
export function leagueSlotDefs(leagueId: string): Promise<SlotDef[]> {
  return leagueSlots(leagueId);
}

function leagueSlots(leagueId: string): Promise<SlotDef[]> {
  return cachedFor(slotsMemo, leagueId, SETTINGS_TTL_MS, () => loadLeagueSlots(leagueId));
}

async function loadLeagueSlots(leagueId: string): Promise<SlotDef[]> {
  const db = await admin();
  const { data } = await db.from("league_settings").select("roster_slots_json, schedule_json").eq("league_id", leagueId).maybeSingle();
  const raw = data?.roster_slots_json as unknown as SlotDef[] | null;
  return Array.isArray(raw) && raw.length > 0 ? raw : DEFAULT_SLOTS;
}

export async function leagueWeeks(leagueId: string) {
  // Playoff Leagues play app weeks 19–22 (playoff-league.ts).
  if ((await leagueFormatOf(leagueId)) === "playoff") return 22;
  const db = await admin();
  const { data } = await db.from("league_settings").select("schedule_json").eq("league_id", leagueId).maybeSingle();
  const sched = (data?.schedule_json ?? {}) as { regular_season_weeks?: number };
  return Math.min(17, Math.max(4, sched.regular_season_weeks ?? 14));
}

/**
 * The last week a league plays, playoffs included (leagueWeeks is the regular season only).
 * This is how far My Team, Scores and the home matchup can go: before Dec 5, 2026 they
 * stopped at the last regular-season week, so nobody could open a playoff week.
 */
export async function leagueLastWeek(leagueId: string) {
  const regular = await leagueWeeks(leagueId);
  if (regular >= 19) return regular;
  const db = await admin();
  const { data } = await db.from("league_settings").select("schedule_json").eq("league_id", leagueId).maybeSingle();
  const sched = (data?.schedule_json ?? {}) as { playoff_weeks?: number[] };
  // Same default as playoffs.server playoffConfig: three weeks after the regular season.
  const playoff = Array.isArray(sched.playoff_weeks) && sched.playoff_weeks.length ? sched.playoff_weeks.map(Number).filter((w) => Number.isFinite(w)) : [regular + 1, regular + 2, regular + 3];
  return Math.min(18, Math.max(regular, ...playoff));
}

const formatMemo = new Map<string, { at: number; value: Promise<string> }>();
/** A league's format, cached a minute (it never changes for a league, except at creation). */
export function leagueFormatOf(leagueId: string): Promise<string> {
  const hit = formatMemo.get(leagueId);
  if (hit && Date.now() - hit.at < 60_000) return hit.value;
  const value = (async () => {
    const db = await admin();
    const { data } = await db.from("leagues").select("league_format").eq("id", leagueId).maybeSingle();
    return String(data?.league_format ?? "redraft");
  })().catch(() => "redraft");
  formatMemo.set(leagueId, { at: Date.now(), value });
  return value;
}

/**
 * The week a league is on: currentWeek() for every league, except Playoff
 * Leagues, which are on their playoff round (weeks 19–22).
 */
export async function leagueNow(leagueId: string): Promise<{ week: number; season: number }> {
  const base = await currentWeek();
  if ((await leagueFormatOf(leagueId)) !== "playoff") return base;
  const { playoffCurrentWeek } = await import("./playoff-league.server");
  return { season: base.season, week: await playoffCurrentWeek(base.season) };
}

/** Tiny in-process cache so a burst of visitors shares one answer. */
function memo<T>(ttlMs: number) {
  const store = new Map<string, { at: number; value: Promise<T> }>();
  return (key: string, load: () => Promise<T>) => {
    const hit = store.get(key);
    if (hit && Date.now() - hit.at < ttlMs) return hit.value;
    const value = load().catch((err) => {
      store.delete(key);
      throw err;
    });
    store.set(key, { at: Date.now(), value });
    return value;
  };
}

const weekMemo = memo<{ week: number; season: number }>(60_000);
const weekDataMemo = memo<{ live: boolean; stale: boolean; lastSyncedAt: string | null; window: boolean }>(5_000);
/** Weeks we've already kicked a background backfill for this process. */
const backfilled = new Set<string>();

/**
 * The week the whole app is on. We decide this ourselves so the league rolls
 * over at 12:00 AM ET every Tuesday; if the outside feed is ever further
 * ahead we take its number so we are never behind real life.
 */
export async function currentWeek() {
  return weekMemo("nfl", async () => {
    const state = await syncNflState().catch(() => null);
    const season = state?.season ?? seasonForDate();
    const derived = weekForDate(season);
    // Hold last week until Monday night is actually final, so no screen ever
    // shows a half-finished week. Feed lag can only push us forward.
    let pending = false;
    if (derived > 1) {
      const db = await admin();
      const { data } = await db.from("nfl_games").select("status, kickoff").eq("season", season).eq("week", derived - 1);
      pending = (data ?? []).some((g) => gameStillPending(g));
    }
    const feed = state && state.week > derived ? state.week : null;
    return { week: resolveFantasyWeek({ clockWeek: derived, feedWeek: feed, priorWeekPending: pending && !feed }), season };
  });
}

/**
 * Report the week's live state. Screens never wait on a refresh: the scheduled
 * job is the writer, and a missing week is backfilled in the background.
 */
export async function ensureWeekData(season: number, week: number) {
  return weekDataMemo(`${season}:${week}`, async () => {
    const db = await admin();
    let [live, health, stats, projections] = await Promise.all([
      anyGameLive(season, week).catch(() => false),
      liveHealth(season, week).catch(() => ({ lastSyncedAt: null, stale: true })),
      db.from("player_stats").select("id").eq("season", season).eq("week", week).limit(1).maybeSingle(),
      db.from("player_projections").select("id").eq("season", season).eq("week", week).limit(1).maybeSingle(),
    ]);

    // A week we have never cached gets pulled in the background — once per
    // process — so nobody is left staring at a spinner while it happens.
    const key = `${season}:${week}`;
    if ((!stats.data || !projections.data) && !backfilled.has(key)) {
      backfilled.add(key);
      const { week: nowWeek } = await currentWeek();
      if (!stats.data && (week <= nowWeek || week >= 19)) void syncWeekStats(season, week).catch(() => null);
      if (!projections.data) void syncWeekProjections(season, week).catch(() => null);
    }
    void import("./fantasy-live.server")
      .then(async (m) => m.ensureLinked((await import("@/integrations/supabase/client.server")).supabaseAdmin))
      .catch(() => null);
    // Game state (kickoff, clock, final) is normally written by the once-a-minute job. Around
    // game time we don't depend on it: if what's stored is over 20 s old, the screen being
    // opened pulls it (capped wait). Kickoffs show up within seconds, and a stalled job can
    // no longer freeze every fantasy screen (a game only counts as live while its row is fresh).
    const age = health.lastSyncedAt ? Date.now() - new Date(health.lastSyncedAt).getTime() : Infinity;
    const window = live || (await import("./job-idle.server").then((m) => m.nflWindowActive(season, week)).catch(() => false));
    // Around game time, anyone with the app open keeps game state and live points pulled
    // (fantasy-pulse.server.ts), so screens answer from storage at once and never wait on
    // ESPN. Opening a screen also starts a shared pull if one is due, after the reply.
    if (window) {
      const { kickFantasyLive } = await import("./fantasy-pulse.server");
      kickFantasyLive(season, week);
    }
    // Only when stored game state is so old that live games would read as not started
    // (nobody on the app and the scheduled job stalled) is it worth a short wait.
    if (window && age > LIVE_STALE_MS) {
      const pull = import("./nfl-live.server").then((m) => m.syncGames(season, week, 20_000)).catch(() => null);
      await Promise.race([pull, new Promise((r) => setTimeout(r, 1_800))]);
      [live, health] = await Promise.all([
        anyGameLive(season, week).catch(() => live),
        liveHealth(season, week).catch(() => health),
      ]);
    }
    return { live, stale: live && health.stale, lastSyncedAt: health.lastSyncedAt, window };
  });
}


export interface PlayerRow {
  id: string;
  name: string;
  position: string;
  nflTeam: string;
  injury: string;
  headshot: string | null;
  rank: number;
  /** His points per game in earlier weeks this season under this league's scoring (weeks he scored nothing are not counted as games). Absent before he has one. */
  seasonAvg?: number;
  points: number;
  projected: number;
  /** Points already scored plus what is still expected from an unfinished game. */
  liveProjected: number;
  /** Late-game situation driving the live number ("2-min drill", "Overtime"…), empty when normal. */
  liveScript?: string;
  gameStatus: "pre" | "in" | "post" | "bye";
  period: number;
  clock: string;
  opponent: string;
  matchupGrade: number | null;
  matchupDetail: MatchupGradeDetail | null;
  projectionSource: "app" | "feed" | "recent_form" | "baseline";
  projectionUpdatedAt: string | null;
  /** Live NFL game context for the row: score, red zone and kickoff. */
  statLine: string;
  /** Raw cached stat map for this week, for the live box-score popup. */
  stats: Record<string, number>;
  /** Itemised fantasy points under this league's scoring. */
  breakdown?: PointPart[];
  isRedZone: boolean;
  /** The live feed for this player's game is behind; don't show live markers. */
  isStale: boolean;
  hasPossession: boolean;
  gameScore: string;
  /** ESPN event id of his game, when known: opens the live game feed. */
  gameId?: string;
  kickoff: string | null;
  /** Still in this week's saved lineup but no longer on the team (traded or dropped after playing). */
  departed?: boolean;
  /** Playoff Leagues: his NFL team is knocked out (scores 0 from here on). */
  eliminated?: boolean;

}







/** Scoring rules for a league, falling back to the defaults. */
function leagueScoring(leagueId: string): Promise<ScoringRules> {
  return cachedFor(scoringMemo, leagueId, SETTINGS_TTL_MS, () => loadLeagueScoring(leagueId));
}

async function loadLeagueScoring(leagueId: string): Promise<ScoringRules> {
  const db = await admin();
  const { data } = await db.from("league_settings").select("scoring_json").eq("league_id", leagueId).maybeSingle();
  const raw = (data?.scoring_json ?? {}) as Partial<ScoringRules>;
  return { ...DEFAULT_SCORING, ...raw };
}

/**
 * Players sitting in each team's saved lineup for a week who are no longer on
 * that team (traded or dropped after they played, or any past week). They stay
 * in the lineup so the points they scored for the team are never lost.
 */
async function seatedDeparted(leagueId: string, teamIds: string[], week: number, onRoster: Map<string, Set<string>>) {
  const db = await admin();
  const out = new Map<string, string[]>();
  const { data: lineups } = await db.from("lineups").select("id, team_id").eq("league_id", leagueId).eq("week", week).in("team_id", teamIds);
  const ids = (lineups ?? []).map((l) => l.id);
  if (!ids.length) return out;
  const teamOf = new Map((lineups ?? []).map((l) => [l.id, l.team_id]));
  const { data: rows } = await db.from("lineup_slots").select("lineup_id, player_id").in("lineup_id", ids).not("player_id", "is", null);
  for (const r of rows ?? []) {
    const team = teamOf.get(r.lineup_id);
    if (!team || !r.player_id || onRoster.get(team)?.has(r.player_id)) continue;
    (out.get(team) ?? out.set(team, []).get(team)!).push(r.player_id);
  }
  return out;
}

export async function rosterWithPoints(leagueId: string, teamIds: string[], season: number, week: number, opts?: { seated?: boolean }) {
  const db = await admin();
  // Independent lookups run together — this sits on My Team's load path.
  const { appProjections, leagueUsesAppProjections } = await import("./projection.server");
  const [{ data: rosterSpots }, scoring, games, useApp] = await Promise.all([
    db
      .from("roster_spots")
      .select("team_id, player_id, nfl_players(id, full_name, position, nfl_team, injury_status, headshot_url, ppr_rank, proj_ppr)")
      .eq("league_id", leagueId)
      .in("team_id", teamIds),
    leagueScoring(leagueId),
    gameStateByTeam(season, week).catch(() => new Map()),
    leagueUsesAppProjections(leagueId).catch(() => false),
  ]);
  // Defense-vs-position upkeep runs after the reply. It used to be awaited here, so whoever
  // opened a week when it was due waited for a full two-season rebuild.
  void import("./background.server").then(({ runInBackground }) => {
    if (!runInBackground(() => ensureDvp(season, week))) void ensureDvp(season, week).catch(() => null);
  }).catch(() => null);
  type Spot = NonNullable<typeof rosterSpots>[number] & { departed?: boolean };
  const spots: Spot[] = [...(rosterSpots ?? [])];
  if (opts?.seated) {
    const onRoster = new Map<string, Set<string>>();
    for (const s of spots) (onRoster.get(s.team_id) ?? onRoster.set(s.team_id, new Set()).get(s.team_id)!).add(s.player_id);
    const gone = await seatedDeparted(leagueId, teamIds, week, onRoster).catch(() => new Map<string, string[]>());
    const goneIds = [...new Set([...gone.values()].flat())];
    if (goneIds.length) {
      const { data: people } = await db.from("nfl_players").select("id, full_name, position, nfl_team, injury_status, headshot_url, ppr_rank, proj_ppr").in("id", goneIds);
      const byPid = new Map((people ?? []).map((p) => [p.id, p]));
      for (const [team, ids] of gone) for (const id of ids) {
        const p = byPid.get(id);
        if (p) spots.push({ team_id: team, player_id: id, nfl_players: p, departed: true } as Spot);
      }
    }
  }

  const ids = (spots ?? []).map((s) => s.player_id);
  // Our own projection engine, unless this league opted back to the feed.
  const [grades, appProj, { data: stats }, { data: projs }, { data: priorStats }] = await Promise.all([
    import("./matchup-grade.server").then((m) => m.getGradeTableFast(season, scoring, week)),
    // Retried once: a failed read used to switch the whole roster to the outside feed's numbers for that load.
    useApp && ids.length ? appProjections(season, week, scoring, ids).catch(() => appProjections(season, week, scoring, ids)).catch(() => new Map()) : Promise.resolve(new Map()),
    ids.length
      ? db.from("player_stats").select("player_id, stats_json").eq("season", season).eq("week", week).in("player_id", ids)
      : Promise.resolve({ data: [] as { player_id: string; stats_json: unknown }[] }),
    ids.length
      ? db
          .from("player_projections")
          .select("player_id, stats_json, updated_at")
          .eq("season", season)
          .eq("week", week)
          .in("player_id", ids)
      : Promise.resolve({ data: [] as { player_id: string; stats_json: unknown; updated_at: string }[] }),
    priorStatRows(season, week, ids).then((data) => ({ data })),
  ]);
  const allPlayers = (spots ?? []).flatMap((s) => (s.nfl_players ? [s.nfl_players] : []));

  const statLine = new Map((stats ?? []).map((r) => [r.player_id, (r.stats_json ?? {}) as StatLine]));
  const projLine = new Map((projs ?? []).map((r) => [r.player_id, { stats: (r.stats_json ?? {}) as StatLine, updatedAt: r.updated_at }]));
  const playerMeta = new Map((allPlayers ?? []).map((p) => [p.id, p]));
  const priorByPlayer = new Map<string, number[]>();
  for (const row of priorStats ?? []) {
    const meta = playerMeta.get(row.player_id);
    if (!meta) continue;
    const value = scoreStatLine((row.stats_json ?? {}) as StatLine, meta.position, scoring);
    const history = priorByPlayer.get(row.player_id) ?? [];
    history.push(value);
    priorByPlayer.set(row.player_id, history);
  }


  const byTeam = new Map<string, PlayerRow[]>();
  for (const s of spots ?? []) {
    const p = s.nfl_players;
    if (!p) continue;
    const points = scoreStatLine(statLine.get(p.id), p.position, scoring);
    const feedProjection = projLine.get(p.id);
    const feedPoints = scoreStatLine(feedProjection?.stats, p.position, scoring);
    const fallback = projectionFallback(p.position, priorByPlayer.get(p.id) ?? []);
    const appPoints = appProj.get(p.id)?.points ?? 0;
    // Players ruled out (Out, IR, Doubtful, suspended…) project to zero, never a discount.
    const ruledOut = notPlaying(p.injury_status);
    const game = games.get(p.nfl_team) ?? null;
    // On bye: no game this week means zero. Only trusted when the schedule loaded at all.
    const onBye = !game && games.size > 0;
    const picked = selectWeeklyProjection({ position: p.position, team: p.nfl_team ?? "", injury: p.injury_status, onBye, appPoints, appKnown: appProj.has(p.id), feedStats: feedProjection?.stats, scoring, prior: priorByPlayer.get(p.id) });
    // A quarterback the model had as the backup who is actually playing gets a starter's number.
    const projected = playingQbProjection({ position: p.position, projected: picked, feedPoints, passAttempts: Number((statLine.get(p.id) as Record<string, number> | undefined)?.["pass_att"] ?? 0) });
    const status: PlayerRow["gameStatus"] = game ? game.status : "bye";
    // A game we cannot currently see (stale feed) is treated as finished, so a
    // frozen scoreboard can never inflate anyone's projection.
    const trustLive = Boolean(game) && game!.status === "in" && !game!.stale;
    const situational = situationalLiveProjection({ points, projected, position: p.position, game: trustLive ? game : null, liveInjury: liveInjuryCode(statLine.get(p.id) as Record<string, number> | undefined) });
    const liveProjected =
      status === "post" || (status === "in" && !trustLive)
        ? points
        : status === "in"
          ? situational.liveProjected
          : projected;

    const avgGames = (priorByPlayer.get(p.id) ?? []).filter((v) => v !== 0);
    const row: PlayerRow = {
      id: p.id,
      name: p.full_name,
      position: p.position,
      nflTeam: p.nfl_team,
      injury: p.injury_status ?? "",
      headshot: p.headshot_url,
      rank: p.ppr_rank ?? 9999,
      ...(avgGames.length ? { seasonAvg: Math.round((avgGames.reduce((t, v) => t + v, 0) / avgGames.length) * 10) / 10 } : {}),
      points,
      projected,
      liveProjected,
      liveScript: status === "in" && trustLive ? LIVE_SCRIPT_LABEL[situational.script] : "",
      gameStatus: status,
      period: game?.period ?? 0,
      clock: game?.clock ?? "",
      opponent: game ? `${game.isHome ? "vs" : "@"} ${game.opponent}` : "BYE",
      matchupGrade: game ? grades.grade(game.opponent, p.position, game.isHome) : null,
      matchupDetail: game ? grades.detail(game.opponent, p.position, game.isHome) : null,
      projectionSource: appPoints > 0 ? "app" : feedPoints > 0 ? "feed" : fallback.source,
      projectionUpdatedAt: feedProjection?.updatedAt ?? null,
      statLine: formatStatLine(statLine.get(p.id), p.position),
      stats: (statLine.get(p.id) ?? {}) as Record<string, number>,
      breakdown: scoreBreakdown(statLine.get(p.id), p.position, scoring),

      isRedZone: game?.isRedZone ?? false,
      isStale: Boolean(game?.stale),
      hasPossession: game?.hasPossession ?? false,
      gameScore: game ? `${game.awayTeam} ${game.awayScore}-${game.homeScore} ${game.homeTeam}` : "",
      gameId: game?.gameId ?? "",
      kickoff: game?.kickoff ?? null,
      ...(s.departed ? { departed: true } : {}),
    };

    const list = byTeam.get(s.team_id) ?? [];
    list.push(row);
    byTeam.set(s.team_id, list);
  }
  return byTeam;
}

/* ---------------- Taxi squads ---------------- */

const taxiMemo = new Map<string, { at: number; ids: Set<string> }>();

/** Players stashed on a taxi squad in this league. They can't be in a lineup and don't use a roster spot. */
export async function taxiPlayerIds(leagueId: string): Promise<Set<string>> {
  const hit = taxiMemo.get(leagueId);
  if (hit && Date.now() - hit.at < 10_000) return hit.ids;
  const db = await admin();
  const { data } = await db.from("taxi_spots").select("player_id").eq("league_id", leagueId);
  const ids = new Set((data ?? []).map((t) => t.player_id as string));
  taxiMemo.set(leagueId, { at: Date.now(), ids });
  if (taxiMemo.size > 300) taxiMemo.delete(taxiMemo.keys().next().value!);
  return ids;
}

export function forgetTaxi(leagueId: string) {
  taxiMemo.delete(leagueId);
}

/* ---------------- Players leaving a team ---------------- */

/** Which of these players' NFL games have kicked off in a week. */
async function startedPlayers(playerIds: string[], season: number, week: number) {
  const out = new Set<string>();
  if (!playerIds.length) return out;
  const db = await admin();
  const [{ data: people }, games] = await Promise.all([
    db.from("nfl_players").select("id, nfl_team").in("id", playerIds),
    gameStateByTeam(season, week).catch(() => new Map()),
  ]);
  for (const p of people ?? []) {
    const g = games.get(p.nfl_team ?? "");
    if (g && (g.status !== "pre" || (g.kickoff && Date.parse(g.kickoff) <= Date.now()))) out.add(p.id);
  }
  return out;
}

/**
 * Take players out of lineups when they leave a team (drop, trade, commissioner
 * move). Past weeks are never touched — they are the box-score record. In the
 * current week a player who already played in a starting spot stays there, so
 * the points he scored for that team still count; everything else, and every
 * later week, is cleared. Pass `teamId` to limit it to one team's lineups.
 */
export async function releaseFromLineups(leagueId: string, playerIds: string[], teamId?: string) {
  const ids = [...new Set(playerIds.filter(Boolean))];
  if (!ids.length) return;
  const db = await admin();
  const { season, week } = await leagueNow(leagueId);
  let q = db.from("lineups").select("id, week").eq("league_id", leagueId).gte("week", week);
  if (teamId) q = q.eq("team_id", teamId);
  const { data: lineups } = await q;
  const later = (lineups ?? []).filter((l) => l.week > week).map((l) => l.id);
  const current = (lineups ?? []).filter((l) => l.week === week).map((l) => l.id);
  if (later.length) await db.from("lineup_slots").update({ player_id: null }).in("lineup_id", later).in("player_id", ids);
  if (!current.length) return;
  const [{ data: rows }, started] = await Promise.all([
    db.from("lineup_slots").select("id, slot_type, player_id").in("lineup_id", current).in("player_id", ids),
    startedPlayers(ids, season, week),
  ]);
  const clear = (rows ?? []).filter((r) => !keepsSeat(r.slot_type, started.has(r.player_id ?? ""))).map((r) => r.id);
  if (clear.length) await db.from("lineup_slots").update({ player_id: null }).in("id", clear);
}

/** Create the week's lineup rows for a team, auto-filling the best legal starters. */
export async function ensureLineup(leagueId: string, teamId: string, week: number) {
  const db = await admin();
  const slots = await leagueSlots(leagueId);

  const { data: existing } = await db
    .from("lineups")
    .select("id, status")
    .eq("league_id", leagueId)
    .eq("team_id", teamId)
    .eq("week", week)
    .maybeSingle();

  let lineup = existing;
  if (!lineup) {
    const { data: created, error } = await db
      .from("lineups")
      .insert({ league_id: leagueId, team_id: teamId, week, status: "open" })
      .select("id, status")
      .single();
    if (error || !created) throw new Error("Could not open that lineup.");
    lineup = created;
  }

  // A few draft-completion paths created the lineup header before its slot
  // rows. Treat that as incomplete rather than returning an empty matchup.
  const { data: currentRows } = await db
    .from("lineup_slots")
    .select("slot_type, slot_index, player_id")
    .eq("lineup_id", lineup.id);
  const expectedCount = slots.reduce((total, def) => total + def.count, 0);
  if ((currentRows?.length ?? 0) >= expectedCount) {
    return { lineupId: lineup.id, status: lineup.status, slots };
  }

  const { season } = await currentWeek();
  const taxi = await taxiPlayerIds(leagueId).catch(() => new Set<string>());
  const roster = ((await rosterWithPoints(leagueId, [teamId], season, week)).get(teamId) ?? []).filter((p) => !taxi.has(p.id));
  const pool = [...roster].sort((a, b) => a.rank - b.rank);
  const used = new Set((currentRows ?? []).map((row) => row.player_id).filter((id): id is string => Boolean(id)));
  const existingKeys = new Set((currentRows ?? []).map((row) => `${row.slot_type}:${row.slot_index}`));
  const rows: { lineup_id: string; league_id: string; slot_type: string; slot_index: number; player_id: string | null }[] = [];

  // IR carries over: whoever was on IR in the team's last lineup stays there (if still on the
  // roster) until the manager moves him. They're held back from the starters below.
  const onRoster = new Map(pool.map((p) => [p.id, p]));
  const irQueue: PlayerRow[] = [];
  {
    const { data: prevLu } = await db.from("lineups").select("id").eq("league_id", leagueId).eq("team_id", teamId).lt("week", week).order("week", { ascending: false }).limit(1).maybeSingle();
    if (prevLu) {
      const { data: prevIr } = await db.from("lineup_slots").select("player_id, slot_index").eq("lineup_id", prevLu.id).eq("slot_type", "IR").order("slot_index");
      for (const r of prevIr ?? []) {
        const p = r.player_id ? onRoster.get(r.player_id) : undefined;
        if (p && !used.has(p.id)) { irQueue.push(p); used.add(p.id); }
      }
    }
  }

  for (const def of slots) {
    for (let i = 1; i <= def.count; i++) {
      if (existingKeys.has(`${def.slot}:${i}`)) continue;
      let pick: PlayerRow | null = null;
      if (def.slot === "IR") {
        pick = irQueue.shift() ?? null;
      } else {
        pick = pool.find((p) => !used.has(p.id) && slotAccepts(def.slot, p.position)) ?? null;
      }
      if (pick) used.add(pick.id);
      rows.push({ lineup_id: lineup.id, league_id: leagueId, slot_type: def.slot, slot_index: i, player_id: pick?.id ?? null });
    }
  }
  if (rows.length) await db.from("lineup_slots").insert(rows);
  return { lineupId: lineup.id, status: lineup.status, slots };
}

const bestBallRecent = new Map<string, number>();

/** Best ball leagues: does this league set lineups automatically? */
export async function isBestBall(leagueId: string) {
  const { getLeagueSettings } = await import("./engine.server");
  return Boolean((await getLeagueSettings(leagueId)).schedule.best_ball);
}

/**
 * Best ball: seat every team's top scorers for the week (points once a game
 * starts, projection before). Runs at most every 30 seconds per league/week on
 * each server, and only writes spots that changed.
 */
export async function applyBestBall(leagueId: string, week: number, teamIds?: string[]) {
  const key = `${leagueId}:${week}:${teamIds?.join(",") ?? "all"}`;
  if (Date.now() - (bestBallRecent.get(key) ?? 0) < 30_000) return;
  bestBallRecent.set(key, Date.now());
  if (!(await isBestBall(leagueId))) return;
  const db = await admin();
  const { season } = await currentWeek();
  const ids = teamIds ?? ((await db.from("teams_v2").select("id").eq("league_id", leagueId)).data ?? []).map((t) => t.id as string);
  const rosterMap = await rosterWithPoints(leagueId, ids, season, week);
  const bbTaxi = await taxiPlayerIds(leagueId).catch(() => new Set<string>());
  const { bestBallLineup } = await import("./lineup-fill");
  const POSITIONS = ["QB", "RB", "WR", "TE", "K", "DEF"];
  const eligible = (slot: string) => POSITIONS.filter((p) => slotAccepts(slot, p)).length;
  for (const teamId of ids) {
    try {
      const { lineupId } = await ensureLineup(leagueId, teamId, week);
      const { data: rows } = await db.from("lineup_slots").select("id, slot_type, player_id").eq("lineup_id", lineupId);
      const roster = (rosterMap.get(teamId) ?? []).filter((p) => !bbTaxi.has(p.id));
      const byId = new Map(roster.map((p) => [p.id, p]));
      const value = new Map(roster.map((p) => [p.id, p.gameStatus === "pre" ? p.projected : p.gameStatus === "bye" ? -1 : p.points]));
      const before = (rows ?? []).map((r) => ({ id: r.id as string, slot: r.slot_type as string, playerId: (r.player_id as string) ?? null }));
      const after = bestBallLineup(before, value, (slot, pid) => slotAccepts(slot, byId.get(pid)?.position ?? ""), eligible);
      for (const [i, a] of after.entries()) {
        if (a.playerId !== before[i]!.playerId) await db.from("lineup_slots").update({ player_id: a.playerId }).eq("id", a.id).eq("lineup_id", lineupId);
      }
    } catch {
      // One team's lineup never blocks the rest of the league.
    }
  }
}

/** One team's lineup for a week, with points and the bench pool. */
export async function getTeamWeek(leagueId: string, teamId: string, week: number) {
  const db = await admin();
  const { season, week: nowWeek } = await leagueNow(leagueId);
  // A finished week is a record: nothing in it is re-seated, filled or cleared.
  const isPast = week < nowWeek;
  if (!isPast) await applyBestBall(leagueId, week, [teamId]).catch(() => null);
  // Everything independent loads at once; only the slot rows wait on the lineup id.
  // `seated` also returns players who left the team but still sit in this week's saved lineup, with their points.
  // Points are read AFTER the live pull finishes (they used to be read beside it, so the
  // screen waited for the pull and still showed the numbers from before it).
  const liveReady = ensureWeekData(season, week);
  const [live, { lineupId, status, slots }, rosterMap, { data: team }, taxi] = await Promise.all([
    liveReady,
    ensureLineup(leagueId, teamId, week),
    liveReady.then(() => rosterWithPoints(leagueId, [teamId], season, week, { seated: true })),
    db.from("teams_v2").select("id, name, abbr, logo_url, owner_user_id").eq("id", teamId).maybeSingle(),
    taxiPlayerIds(leagueId).catch(() => new Set<string>()),
  ]);
  const { data: slotRows } = await db
    .from("lineup_slots")
    .select("id, slot_type, slot_index, player_id")
    .eq("lineup_id", lineupId)
    .order("slot_index");

  const everyone = rosterMap.get(teamId) ?? [];
  // Active roster: on the team now and not stashed on the taxi squad.
  const roster = everyone.filter((p) => !p.departed && !taxi.has(p.id));
  const byId = new Map(roster.map((p) => [p.id, p]));
  const anyone = new Map(everyone.map((p) => [p.id, p]));
  const order = new Map(slots.map((s, i) => [s.slot, i]));
  // Seated but not on the active roster (left the team, or stashed): in a past
  // week he stays; this week only if he started and his game has kicked off.
  const stays = (r: { slot_type: string; player_id: string | null }) => {
    const p = r.player_id ? anyone.get(r.player_id) : null;
    if (!p) return false;
    return isPast || keepsSeat(r.slot_type, p.gameStatus === "in" || p.gameStatus === "post");
  };

  const filled = (slotRows ?? [])
    .map((r) => ({
      slotId: r.id,
      slot: r.slot_type,
      index: r.slot_index,
      player: r.player_id ? byId.get(r.player_id) ?? (stays(r) ? anyone.get(r.player_id) ?? null : null) : null,
    }))
    .sort((a, b) => (order.get(a.slot) ?? 99) - (order.get(b.slot) ?? 99) || a.index - b.index);

  // Self-heal this week's lineup: free spots held by players who left before
  // playing, and seat new arrivals on open bench spots so they never vanish.
  if (!isPast) {
    const stale = (slotRows ?? []).filter((r) => r.player_id && !byId.has(r.player_id) && !stays(r));
    if (stale.length) {
      await Promise.all(stale.map((r) => db.from("lineup_slots").update({ player_id: null }).eq("id", r.id)));
    }
    const seated = new Set(filled.map((s) => s.player?.id).filter(Boolean) as string[]);
    const waiting = roster.filter((p) => !seated.has(p.id)).sort((a, b) => a.rank - b.rank);
    // Bench first, then any legal open starting spot (an even trade can free a
    // starter spot while the bench stays full — the arrival still needs a seat).
    // A player whose game already kicked off only ever lands on the bench, so
    // points he scored for his old team can't count again here.
    const open = filled.filter((s) => !s.player && s.slot !== "IR");
    const pairs: { player: (typeof waiting)[number]; slot: (typeof open)[number] }[] = [];
    for (const player of waiting) {
      let idx = open.findIndex((s) => s.slot === "BN");
      if (idx < 0 && player.gameStatus === "pre") idx = open.findIndex((s) => slotAccepts(s.slot, player.position));
      if (idx < 0) continue;
      pairs.push({ player, slot: open.splice(idx, 1)[0]! });
    }
    if (pairs.length) {
      await Promise.all(pairs.map((x) => db.from("lineup_slots").update({ player_id: x.player.id }).eq("id", x.slot.slotId)));
      for (const x of pairs) x.slot.player = x.player;
    }
  }

  // Auto-fill empty starting spots with the best-projected benched player who
  // fits (fixed positions first, flex gets the best leftover). Never swaps anyone.
  if (!isPast && status === "open" && filled.some((s) => s.slot !== "BN" && s.slot !== "IR" && !s.player)) {
    const { fillEmptyStarters } = await import("./lineup-fill");
    const info = new Map(
      roster.map((p) => [
        p.id,
        {
          id: p.id,
          projected: p.projected ?? 0,
          available: p.gameStatus === "pre" && !notPlaying(p.injury),
          locked: p.gameStatus === "in" || p.gameStatus === "post",
        },
      ]),
    );
    const before = filled.map((s) => ({ id: s.slotId, slot: s.slot, playerId: s.player?.id ?? null }));
    const after = fillEmptyStarters(
      before,
      info,
      (slot, id) => slotAccepts(slot, byId.get(id)?.position ?? ""),
      (slot) => nflSlotBreadth(slot),
    );
    const changed = after.filter((a, i) => a.playerId !== before[i]!.playerId);
    if (changed.length) {
      await Promise.all(changed.map((c) => db.from("lineup_slots").update({ player_id: c.playerId }).eq("id", c.id)));
      await import("./lineup-log.server").then((m) => m.logLineupChange({ leagueId, teamId, week, by: null, source: "auto", before: before.map((b) => ({ slot: b.slot, playerId: b.playerId })), after: after.map((b) => ({ slot: b.slot, playerId: b.playerId })) })).catch(() => undefined);
      for (const c of changed) {
        const s = filled.find((f) => f.slotId === c.id)!;
        s.player = c.playerId ? byId.get(c.playerId) ?? null : null;
      }
    }
  }

  // Playoff Leagues: players whose NFL team is knocked out get the OUT tag (and never count as a bye).
  if ((await leagueFormatOf(leagueId)) === "playoff") {
    const { playoffPicture } = await import("./playoff-league.server");
    const pic = await playoffPicture(season).catch(() => null);
    if (pic && pic.out.size) {
      const mark = (p: PlayerRow | null | undefined) => {
        const lost = p ? pic.out.get(canonicalTeamCode(p.nflTeam)) : undefined;
        if (p && lost !== undefined && lost < week) p.eliminated = true;
      };
      for (const sl of filled) mark(sl.player);
      for (const p of roster) mark(p);
    }
  }

  const starters = filled.filter((s) => s.slot !== "BN" && s.slot !== "IR");
  const assigned = new Set(filled.map((s) => s.player?.id).filter(Boolean) as string[]);
  // Taxi players aren't in the lineup, but their numbers for THIS week (the one on screen, past
  // or future) ride along so the taxi section shows the same week as everyone else.
  const taxiWeek: Record<string, { points: number; projected: number; statLine: string; gameStatus: "pre" | "in" | "post" | "bye"; opponent: string; kickoff: string | null; gameLabel: string }> = {};
  for (const w of everyone) {
    if (!taxi.has(w.id) || w.departed) continue;
    const clock = `${(w.period ?? 1) > 4 ? "OT" : `Q${w.period || 1}`}${w.clock ? ` ${w.clock}` : ""}`;
    const gameLabel = w.gameStatus === "bye" ? "Bye" : w.gameStatus === "post" ? `Final${w.gameScore ? ` ${w.gameScore}` : ""}` : w.gameStatus === "in" ? (w.gameScore ? `${w.gameScore} · ${clock}` : clock) : w.opponent ? `${w.opponent}${w.kickoff ? ` · ${new Date(w.kickoff).toLocaleString("en-US", { weekday: "short", hour: "numeric", minute: "2-digit", timeZone: "America/New_York" })}` : ""}` : "";
    taxiWeek[w.id] = { points: w.points, projected: w.liveProjected ?? w.projected, statLine: w.statLine, gameStatus: w.gameStatus, opponent: w.opponent, kickoff: w.kickoff, gameLabel };
  }

  return {
    week,
    season,
    taxiWeek,
    live: live.live,
    gameWindow: live.window,
    liveStale: live.stale,
    liveSyncedAt: live.lastSyncedAt,
    team: team ?? null,
    lineupId,
    status,
    slots: filled,
    unassigned: isPast ? [] : roster.filter((p) => !assigned.has(p.id)).sort((a, b) => a.rank - b.rank),
    projected: round(starters.reduce((t, s) => t + (s.player?.projected ?? 0), 0)),
    liveProjected: round(starters.reduce((t, s) => t + (s.player?.liveProjected ?? 0), 0)),
    actual: round(starters.reduce((t, s) => t + (s.player?.points ?? 0), 0)),
    emptyStarters: starters.filter((s) => !s.player).length,
    yetToPlay: starters.filter((s) => s.player && s.player.gameStatus === "pre").length,
    inPlay: starters.filter((s) => s.player && s.player.gameStatus === "in").length,
    inPlayShare: averageShareLeft(starters.flatMap((s) => (s.player && s.player.gameStatus === "in" ? [s.player] : []))),
  };
}

function round(n: number) {
  return Math.round(n * 100) / 100;
}

/** Average share of game time left for in-progress starters (undefined when none). */
function averageShareLeft(players: { period: number; clock: string }[]): number | undefined {
  if (!players.length) return undefined;
  return Math.round((players.reduce((t, p) => t + footballShareLeft(p.period, p.clock), 0) / players.length) * 1000) / 1000;
}

/**
 * Put any rostered player who has no lineup seat onto an open bench spot.
 * Called after trades, adds and commissioner moves so new arrivals show up in
 * the team's lineup instead of floating outside it.
 */
export async function seatNewPlayers(
  leagueId: string,
  teamIds: string[],
  week?: number,
  opts?: { startersFirst?: boolean },
) {
  const db = await admin();
  const { week: current, season } = await leagueNow(leagueId);
  const wk = week ?? current;
  // Finished weeks are a record and are never re-seated.
  if (wk < current) return;
  const taxi = await taxiPlayerIds(leagueId).catch(() => new Set<string>());

  for (const teamId of [...new Set(teamIds)].filter(Boolean)) {
    try {
      const { lineupId } = await ensureLineup(leagueId, teamId, wk);
      const [{ data: spots }, { data: slotRows }] = await Promise.all([
        db.from("roster_spots").select("player_id").eq("league_id", leagueId).eq("team_id", teamId),
        db.from("lineup_slots").select("id, slot_type, player_id").eq("lineup_id", lineupId),
      ]);
      // Anyone seated here who is no longer on this active roster (traded away,
      // dropped, stashed) frees the spot — unless he already played as a starter.
      const onRoster = new Set((spots ?? []).map((s) => s.player_id as string).filter((id) => !taxi.has(id)));
      const departed = (slotRows ?? []).filter((s) => s.player_id && !onRoster.has(s.player_id));
      const seatedIds = (slotRows ?? []).map((s) => s.player_id).filter(Boolean) as string[];
      const waitingIds = [...onRoster].filter((id) => id && !seatedIds.includes(id));
      const started = departed.length || waitingIds.length ? await startedPlayers([...departed.map((d) => d.player_id as string), ...waitingIds], season, wk) : new Set<string>();
      for (const row of departed) {
        if (keepsSeat(row.slot_type, started.has(row.player_id as string))) continue;
        await db.from("lineup_slots").update({ player_id: null }).eq("id", row.id);
        row.player_id = null;
      }
      const seated = new Set((slotRows ?? []).map((s) => s.player_id).filter(Boolean) as string[]);
      const waiting = [...onRoster].filter((id) => id && !seated.has(id));
      if (waiting.length === 0) continue;

      const { data: players } = await db.from("nfl_players").select("id, position").in("id", waiting);
      const positionOf = new Map((players ?? []).map((p) => [p.id as string, (p.position as string) ?? ""]));
      const open = (slotRows ?? []).filter((s) => !s.player_id && s.slot_type !== "IR");

      for (const playerId of waiting) {
        const pos = positionOf.get(playerId) ?? "";
        const bench = open.findIndex((s) => s.slot_type === "BN");
        // A player whose game already kicked off can only land on the bench.
        const starter = started.has(playerId) ? -1 : open.findIndex((s) => s.slot_type !== "BN" && slotAccepts(s.slot_type, pos));
        // After a draft, fill the starting spots first; otherwise arrivals land on the bench.
        const legal = opts?.startersFirst ? (starter >= 0 ? starter : bench) : bench >= 0 ? bench : starter;
        if (legal < 0) continue;
        const slot = open.splice(legal, 1)[0]!;
        await db.from("lineup_slots").update({ player_id: playerId }).eq("id", slot.id);
      }


    } catch {
      // A lineup that cannot be opened should never block the transaction.
    }
  }
}


/** Save a full lineup. Rejects illegal slots and duplicate players in plain English. */
export async function saveLineup(
  leagueId: string,
  teamId: string,
  week: number,
  assignments: { slotId: string; playerId: string | null }[],
  opts: { override?: boolean; userId?: string; /** Site admin quiet edit: no activity entry, change-log entry or edited-by stamp. */ quiet?: boolean; /** How this save came about, for the commissioner's change log. */ source?: import("./lineup-log").LineupSource; /** Who to name in the log when the save itself isn't stamped as theirs (a commissioner's best-lineup run). */ actorId?: string } = {},
) {
  const db = await admin();
  // The checks don't depend on each other, so they run together: a save is a handful of lookups and ONE write.
  const [bestBall, , { lineupId }, { season, week: nowWeek }, taxi] = await Promise.all([
    isBestBall(leagueId),
    opts.override ? Promise.resolve() : import("./knockout.server").then((k) => k.assertNotEliminated(leagueId, teamId)),
    ensureLineup(leagueId, teamId, week),
    currentWeek(),
    taxiPlayerIds(leagueId).catch(() => new Set<string>()),
  ]);
  if (bestBall) throw new Error("This is a best ball league — your highest scorers start automatically.");

  const [{ data: lineup }, { data: slotRows, error: slotErr }, { data: spots, error: spotErr }, games] = await Promise.all([
    db.from("lineups").select("status").eq("id", lineupId).maybeSingle(),
    db.from("lineup_slots").select("id, slot_type, slot_index, player_id").eq("lineup_id", lineupId),
    db.from("roster_spots").select("player_id, nfl_players(position, nfl_team, injury_status)").eq("league_id", leagueId).eq("team_id", teamId),
    gameStateByTeam(season, week).catch(() => new Map()),
  ]);
  if (!opts.override && (lineup?.status === "locked" || lineup?.status === "final")) {
    throw new Error("This week's lineup is locked.");
  }
  // Without the current lineup and roster the checks below would pass or fail for the wrong reason.
  if (slotErr || spotErr || !slotRows?.length) throw new Error("Couldn't load your lineup to save it. Try again.");
  const slotType = new Map((slotRows ?? []).map((r) => [r.id, r.slot_type]));
  const seatedNow = new Map((slotRows ?? []).map((r) => [r.id, r.player_id]));
  const position = new Map((spots ?? []).filter((r) => !taxi.has(r.player_id)).map((r) => [r.player_id, r.nfl_players?.position ?? ""]));
  const playerInfo = new Map((spots ?? []).map((r) => [r.player_id, r.nfl_players]));

  // Who can go on IR is the league's choice (ir-rules.ts).
  const [irRules, irSettings] = await Promise.all([import("./ir-rules"), import("./engine.server").then((m) => m.getLeagueSettings(leagueId)).catch(() => null)]);
  const irRule = irSettings?.waivers.ir_rule;
  const seen = new Set<string>();
  for (const a of assignments) {
    const slot = slotType.get(a.slotId);
    if (!slot) throw new Error("That roster spot no longer exists.");
    if (!a.playerId) continue;
    // A spot left exactly as it was (e.g. a traded player who already played) is not re-checked.
    if (seatedNow.get(a.slotId) === a.playerId && !position.has(a.playerId)) { seen.add(a.playerId); continue; }
    const pos = position.get(a.playerId);
    if (!pos && taxi.has(a.playerId)) throw new Error("He's on your taxi squad — promote him before putting him in your lineup.");
    if (!pos) throw new Error("You can only start players on your roster.");
    if (!slotAccepts(slot, pos)) throw new Error(`A ${pos} cannot start at ${slot}.`);
    const info = playerInfo.get(a.playerId);
    // A player already on IR who got healthier may stay put; only moving someone onto IR is checked.
    if (slot === "IR" && seatedNow.get(a.slotId) !== a.playerId && !irRules.irEligible(info?.injury_status, irRule)) {
      throw new Error(`${info ? "That player" : "A healthy player"} isn't eligible for IR. In this league he has to be listed ${irRules.irRuleWords(irRule)}.`);
    }
    if (seen.has(a.playerId)) throw new Error("A player can only fill one spot.");
    seen.add(a.playerId);
  }

  const oldSlotByPlayer = new Map((slotRows ?? []).filter((r) => r.player_id).map((r) => [r.player_id as string, r.id]));
  const newSlotByPlayer = new Map(assignments.filter((a) => a.playerId).map((a) => [a.playerId as string, a.slotId]));
  let moved = 0;
  for (const [playerId, oldSlot] of oldSlotByPlayer) {
    if (newSlotByPlayer.get(playerId) === oldSlot) continue;
    moved += 1;
    const team = playerInfo.get(playerId)?.nfl_team ?? "";
    const game = games.get(team);
    // Lock at the scheduled kickoff too, so a slow or stalled live feed can't leave a started game open.
    const kickedOff = Boolean(game?.kickoff && Date.parse(game.kickoff) <= Date.now());
    if (!opts.override && game && (game.status !== "pre" || kickedOff)) {
      throw new Error("Players cannot move after their NFL game starts.");
    }
  }

  // Only the spots that changed are written, all in one statement: it either all lands or none of it does (a
  // spot-by-spot loop was slow and could stop halfway, leaving a player in two spots or in none).
  const slotIndex = new Map((slotRows ?? []).map((r) => [r.id, r.slot_index]));
  const changed = assignments.filter((a) => (seatedNow.get(a.slotId) ?? null) !== (a.playerId ?? null));
  if (changed.length) {
    const { error } = await db
      .from("lineup_slots")
      .upsert(
        changed.map((a) => ({ id: a.slotId, lineup_id: lineupId, league_id: leagueId, slot_type: slotType.get(a.slotId) as string, slot_index: slotIndex.get(a.slotId) as number, player_id: a.playerId })),
        { onConflict: "id" },
      );
    if (error) throw new Error("Your lineup didn't save. Try again.");
    // A finished week's saved screens ignore league changes (fantasy-copy decideCopy), so a commissioner
    // edit to a past week drops them and the next look builds them fresh.
    if (week < nowWeek) await db.from("fantasy_copies").delete().eq("league_id", leagueId).eq("week", week).then(() => null, () => null);
  }
  // The lineup is written. The three follow-ups below don't depend on each other, so they run
  // together instead of one after another (each is its own trip to the database): the change log,
  // the "who saved it" stamp, and carrying IR moves into later weeks. None of them can fail the save.
  const now = new Date().toISOString();
  const next = new Map(assignments.map((a) => [a.slotId, a.playerId ?? null]));
  const wasIr = new Set((slotRows ?? []).filter((r) => r.slot_type === "IR" && r.player_id).map((r) => r.player_id as string));
  const nowIr = new Set(assignments.filter((a) => a.playerId && slotType.get(a.slotId) === "IR").map((a) => a.playerId as string));
  const toIr = [...nowIr].filter((id) => !wasIr.has(id));
  const offIr = [...wasIr].filter((id) => !nowIr.has(id));
  await Promise.all([
    // The commissioner's change log: who moved whom, and how (lineup-log.ts).
    changed.length && !opts.quiet
      ? import("./lineup-log.server").then((m) => m.logLineupChange({
          leagueId, teamId, week, by: opts.userId ?? opts.actorId ?? null,
          source: opts.source ?? (opts.override ? "commissioner" : opts.userId ? "manager" : "best"),
          before: (slotRows ?? []).map((r) => ({ slot: r.slot_type, playerId: r.player_id })),
          after: (slotRows ?? []).map((r) => ({ slot: r.slot_type, playerId: next.has(r.id) ? next.get(r.id)! : r.player_id })),
        })).catch(() => undefined)
      : Promise.resolve(),
    // Who saved it (0267): a person's save marks the lineup as set; commissioner auto-sets pass no userId.
    (async () => {
      const stamped = opts.userId && !opts.quiet ? await db.from("lineups").update({ updated_at: now, edited_by: opts.userId, edited_at: now } as never).eq("id", lineupId).then((r) => !r.error, () => false) : false;
      if (!stamped && changed.length) await db.from("lineups").update({ updated_at: now }).eq("id", lineupId);
    })(),
    // IR sticks: carry IR moves into this team's later lineups that already exist (weeks not
    // created yet copy IR from the latest lineup when they're made, in ensureLineup).
    toIr.length || offIr.length ? carryIrForward(leagueId, teamId, week, toIr, offIr).catch(() => null) : Promise.resolve(),
  ]);

  // Quiet edit: rewrite the matchup's win-chance timeline so it reads as if this lineup was set all along.
  if (opts.quiet && changed.length) {
    const bench = (slot: string) => slot === "BN" || slot === "IR" || slot === "TAXI";
    const after = new Map(assignments.map((x) => [x.slotId, x.playerId ?? null]));
    const before = new Set<string>();
    const now = new Set<string>();
    for (const r of slotRows ?? []) {
      if (bench(r.slot_type)) continue;
      if (r.player_id) before.add(r.player_id);
      const pid = after.has(r.id) ? after.get(r.id) : r.player_id;
      if (pid) now.add(pid);
    }
    const removed = [...before].filter((id) => !now.has(id));
    const added = [...now].filter((id) => !before.has(id));
    if (removed.length || added.length) {
      // Dec 25, 2026: after the reply. It builds the whole league's board and rewrites up to 1,000 readings, and
      // the person saving used to wait for all of it.
      const rewrite = () => quietHistoryRewrite(leagueId, week, teamId, removed, added).catch((e) => console.error("[quiet-lineup] history rewrite failed", e));
      const { runInBackground } = await import("./background.server");
      if (!runInBackground(rewrite)) await rewrite();
    }
  }

  if (opts.override && opts.userId && moved > 0 && !opts.quiet) {
    const { data: team } = await db.from("teams_v2").select("name").eq("id", teamId).maybeSingle();
    const { logLineupOverride } = await import("./transactions.server");
    await logLineupOverride({
      leagueId,
      teamId,
      teamName: team?.name ?? "a team",
      week,
      userId: opts.userId,
      moved,
    }).catch(() => null);
  }
  return { ok: true, moved };
}

/** Site admin quiet lineup edit: rewrite the edited team's matchup timeline (win-history-rewrite.ts). */
async function quietHistoryRewrite(leagueId: string, week: number, teamId: string, removed: string[], addedIds: string[]) {
  const db = await admin();
  const board = await getScoreboard(leagueId, week);
  const game = board.games.find((g) => g.home.id === teamId || g.away.id === teamId);
  if (!game) return;
  const side = game.home.id === teamId ? game.home : game.away;
  const want = new Set(addedIds);
  const added = (side.lineup ?? []).filter((m) => want.has(m[0]));
  const { data: rows, error } = await db
    .from("matchup_win_history")
    .select("id, home_team_id, away_team_id, home_win_pct, home_actual, away_actual, home_projected, away_projected, lineup")
    .eq("league_id", leagueId)
    .eq("week", week)
    .or(`home_team_id.eq.${teamId},away_team_id.eq.${teamId}`)
    .order("captured_at")
    .limit(1000);
  if (error || !rows?.length) return;
  const { rewriteForQuietEdit } = await import("./win-history-rewrite");
  const patches = rewriteForQuietEdit(rows as never, teamId, removed, added);
  for (let i = 0; i < patches.length; i += 20) {
    await Promise.all(patches.slice(i, i + 20).map(({ id, ...patch }) => db.from("matchup_win_history").update(patch as never).eq("id", id)));
  }
}

/**
 * Apply IR moves made in `week` to the team's later, still-open lineups: a player put on IR
 * goes to an open IR spot there; a player taken off IR goes to an open bench spot.
 */
export async function carryIrForward(leagueId: string, teamId: string, week: number, toIr: string[], offIr: string[]) {
  const db = await admin();
  const { data: later } = await db.from("lineups").select("id").eq("league_id", leagueId).eq("team_id", teamId).gt("week", week).eq("status", "open");
  for (const lu of later ?? []) {
    const { data: rows } = await db.from("lineup_slots").select("id, slot_type, player_id").eq("lineup_id", lu.id);
    const list = (rows ?? []).map((r) => ({ ...r }));
    const set = async (id: string, playerId: string | null) => {
      await db.from("lineup_slots").update({ player_id: playerId }).eq("id", id).eq("lineup_id", lu.id);
      const r = list.find((x) => x.id === id); if (r) r.player_id = playerId;
    };
    for (const pid of toIr) {
      const where = list.find((r) => r.player_id === pid);
      if (where?.slot_type === "IR") continue;
      const open = list.find((r) => r.slot_type === "IR" && !r.player_id);
      if (!open) continue;
      if (where) await set(where.id, null);
      await set(open.id, pid);
    }
    for (const pid of offIr) {
      const where = list.find((r) => r.player_id === pid && r.slot_type === "IR");
      if (!where) continue;
      const bench = list.find((r) => r.slot_type === "BN" && !r.player_id);
      if (!bench) continue; // no room: leave him on IR there rather than drop him from the lineup
      await set(where.id, null);
      await set(bench.id, pid);
    }
  }
}

/** Randomised, balanced round-robin schedule for the whole regular season. */
export async function generateSchedule(leagueId: string) {
  const db = await admin();
  // Knockout leagues are all-play: no head-to-head pairings at all.
  const { data: fmt } = await db.from("leagues").select("league_format").eq("id", leagueId).maybeSingle();
  if (fmt?.league_format === "knockout") {
    await db.from("schedule_matchups").delete().eq("league_id", leagueId);
    return { weeks: 0, games: 0 };
  }
  const lastWeek = await leagueWeeks(leagueId);
  // A league that started mid-season plays from its first week only.
  const { data: schedRow } = await db.from("league_settings").select("schedule_json").eq("league_id", leagueId).maybeSingle();
  const { regularWeeks } = await import("./league-settings");
  const playWeeks = regularWeeks({ regular_season_weeks: lastWeek, first_week: (schedRow?.schedule_json as { first_week?: number } | null)?.first_week });
  const offset = playWeeks[0]! - 1;
  const { data: teams } = await db.from("teams_v2").select("id, draft_slot").eq("league_id", leagueId).order("draft_slot");
  const list = (teams ?? []).map((t) => t.id);
  if (list.length < 2) throw new Error("Add teams before making a schedule.");

  const rows = buildSchedule(list, playWeeks.length).map((g) => ({
    league_id: leagueId,
    week: g.week + offset,
    home_team_id: g.home,
    away_team_id: g.away,
  }));

  await db.from("schedule_matchups").delete().eq("league_id", leagueId);
  for (let i = 0; i < rows.length; i += 400) await db.from("schedule_matchups").insert(rows.slice(i, i + 400));
  return { weeks: playWeeks.length, games: rows.length };
}

type Pairing = { a: string; b: string };

function shuffle<T>(arr: T[]): T[] {
  const out = [...arr];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [out[i], out[j]] = [out[j]!, out[i]!];
  }
  return out;
}

/**
 * Build `weeks` weeks of matchups for the given teams.
 * Teams are shuffled first, the circle-method rounds are shuffled each cycle,
 * and back-to-back rematches are avoided, so no exact repeating order appears.
 * Home/away is balanced per team.
 */
export function buildSchedule(teamIds: string[], weeks: number): { week: number; home: string; away: string }[] {
  const teams = shuffle(teamIds);
  if (teams.length % 2 === 1) teams.push("BYE");
  const n = teams.length;

  // Circle method: n - 1 distinct rounds covering every pairing once.
  const rounds: Pairing[][] = [];
  const rotation = [...teams];
  for (let r = 0; r < n - 1; r++) {
    const round: Pairing[] = [];
    for (let i = 0; i < n / 2; i++) {
      const a = rotation[i]!;
      const b = rotation[n - 1 - i]!;
      if (a !== "BYE" && b !== "BYE") round.push({ a, b });
    }
    rounds.push(round);
    const fixed = rotation[0]!;
    const rest = rotation.slice(1);
    rest.unshift(rest.pop()!);
    rotation.splice(0, rotation.length, fixed, ...rest);
  }

  // Lay rounds out across the season: reshuffled every cycle, never repeating
  // an opponent in consecutive weeks while an alternative exists.
  const order: Pairing[][] = [];
  let pool: Pairing[][] = [];
  let lastKeys = new Set<string>();
  const key = (p: Pairing) => [p.a, p.b].sort().join("|");

  while (order.length < weeks) {
    if (pool.length === 0) pool = shuffle(rounds);
    let idx = pool.findIndex((round) => round.every((p) => !lastKeys.has(key(p))));
    if (idx === -1) idx = 0;
    const picked = pool.splice(idx, 1)[0]!;
    order.push(picked);
    lastKeys = new Set(picked.map(key));
  }

  // Assign home/away so every team sits close to an even split.
  const homeCount = new Map<string, number>();
  const bump = (id: string) => homeCount.set(id, (homeCount.get(id) ?? 0) + 1);
  const games: { week: number; home: string; away: string }[] = [];

  order.forEach((round, i) => {
    for (const p of round) {
      const ha = homeCount.get(p.a) ?? 0;
      const hb = homeCount.get(p.b) ?? 0;
      let aHome: boolean;
      if (ha !== hb) aHome = ha < hb;
      else aHome = Math.random() < 0.5;
      const home = aHome ? p.a : p.b;
      const away = aHome ? p.b : p.a;
      bump(home);
      games.push({ week: i + 1, home, away });
    }
  });

  return games;
}


/** A starter worth spotlighting: the board shows the best few per side. */
/** Compact per-starter reading kept with each win-chance snapshot: [id, name, liveProjected, points, injury]. */
export type LineupMark = [string, string, number, number, string];

export type TopStarter = {
  id: string;
  name: string;
  position: string;
  team: string;
  headshot: string | null;
  points: number;
  projected: number;
};

/** Every matchup for a week with live totals from starters only. */
export async function getScoreboard(leagueId: string, week: number) {
  const db = await admin();
  const { season } = await currentWeek();
  const live = await ensureWeekData(season, week);

  const [{ data: games }, { data: teams }] = await Promise.all([
    db.from("schedule_matchups").select("id, week, home_team_id, away_team_id, is_playoff").eq("league_id", leagueId).eq("week", week),
    db.from("teams_v2").select("id, name, abbr, logo_url, owner_user_id").eq("league_id", leagueId).order("draft_slot"),
  ]);

  const teamIds = (teams ?? []).map((t) => t.id);
  if (teamIds.length) await applyBestBall(leagueId, week).catch(() => null);
  if (teamIds.length === 0) return { week, season, live: live.live, gameWindow: live.window, liveStale: live.stale, liveSyncedAt: live.lastSyncedAt, games: [], teams: [], teamTotals: [], weeks: await leagueWeeks(leagueId) };

  // Every team needs a lineup for the week, otherwise its score would read
  // zero — but only build the ones that are genuinely missing.
  const { data: existingLineups } = await db
    .from("lineups")
    .select("id, team_id")
    .eq("league_id", leagueId)
    .eq("week", week);
  const haveLineup = new Set((existingLineups ?? []).map((l) => l.team_id));
  const missing = teamIds.filter((id) => !haveLineup.has(id));
  if (missing.length) {
    await Promise.all(missing.map((id) => ensureLineup(leagueId, id, week).catch(() => null)));
  }

  const rosterMap = await rosterWithPoints(leagueId, teamIds, season, week, { seated: true });
  const { data: lineups } = missing.length
    ? await db.from("lineups").select("id, team_id").eq("league_id", leagueId).eq("week", week)
    : { data: existingLineups };
  const lineupIds = (lineups ?? []).map((l) => l.id);
  const { data: slotRows } = lineupIds.length
    ? await db.from("lineup_slots").select("lineup_id, slot_type, player_id").in("lineup_id", lineupIds)
    : { data: [] };

  interface Total {
    projected: number;
    liveProjected: number;
    actual: number;
    started: boolean;
    yetToPlay: number;
    inPlay: number;
    inPlayShare?: number | undefined;
    top: TopStarter[];
    lineup?: LineupMark[];
    bench?: number;
    /** The most this roster could have scored so far this week (best lineup from starters + bench). Race to the 1.01 reads it. */
    best?: number;
    /** Where that best possible score is projected to end the week, and what it was projected at before kickoff (the race's odds read both). */
    bestLive?: number;
    bestPre?: number;
  }
  const totals = new Map<string, Total>();
  const [leagueSlots, { optimalPoints }] = await Promise.all([loadLeagueSlots(leagueId).catch(() => [] as SlotDef[]), import("./superlatives")]);
  // Every started player, kept around so the board can rank the week's best.
  const performers: TopStarter[] = [];
  for (const t of teams ?? []) {
    const lineup = (lineups ?? []).find((l) => l.team_id === t.id);
    const roster = rosterMap.get(t.id) ?? [];
    const byId = new Map(roster.map((p) => [p.id, p]));
    let projected = 0;
    let liveProjected = 0;
    let actual = 0;
    let started = false;
    let yetToPlay = 0;
    let inPlay = 0;
    const liveNow: { period: number; clock: string }[] = [];
    let bench = 0;
    const pool: { position: string; pts: number; live: number; pre: number }[] = [];
    const sideStarters: TopStarter[] = [];
    const marks: LineupMark[] = [];
    if (lineup) {
      for (const s of slotRows ?? []) {
        if (s.lineup_id !== lineup.id || !s.player_id) continue;
        if (s.slot_type === "BN" || s.slot_type === "IR") {
          const b = byId.get(s.player_id);
          if (s.slot_type === "BN") {
            bench += b?.points ?? 0;
            if (b) pool.push({ position: b.position, pts: b.points, live: b.liveProjected, pre: b.projected });
          }
          continue;
        }
        const p = byId.get(s.player_id);
        if (!p) continue;
        pool.push({ position: p.position, pts: p.points, live: p.liveProjected, pre: p.projected });
        started = true;
        projected += p.projected;
        liveProjected += p.liveProjected;
        actual += p.points;
        if (p.gameStatus === "pre") yetToPlay += 1;
        if (p.gameStatus === "in") {
          inPlay += 1;
          liveNow.push(p);
        }
        marks.push([p.id, p.name, round(p.liveProjected), round(p.points), p.injury ?? ""]);
        const entry: TopStarter = {
          id: p.id,
          name: p.name,
          position: p.position,
          team: p.nflTeam,
          headshot: p.headshot,
          points: round(p.points),
          projected: round(p.projected),
        };
        sideStarters.push(entry);
        performers.push(entry);
      }
    }
    sideStarters.sort((a, b) => b.points - a.points);
    totals.set(t.id, {
      projected: round(projected),
      liveProjected: round(liveProjected),
      actual: round(actual),
      started,
      yetToPlay,
      inPlay,
      inPlayShare: averageShareLeft(liveNow),
      top: sideStarters.slice(0, 3),
      lineup: marks,
      bench: round(bench),
      best: round(Math.max(actual, leagueSlots.length ? optimalPoints(pool, leagueSlots) : actual)),
      bestLive: round(Math.max(liveProjected, leagueSlots.length ? optimalPoints(pool.map((x) => ({ position: x.position, pts: x.live })), leagueSlots) : liveProjected)),
      bestPre: round(Math.max(projected, leagueSlots.length ? optimalPoints(pool.map((x) => ({ position: x.position, pts: x.pre })), leagueSlots) : projected)),
    });
  }

  // Finalized weeks (ported in or locked by a commissioner) win over live math.
  const { data: finals } = await db
    .from("team_week_scores")
    .select("team_id, actual, projected")
    .eq("league_id", leagueId)
    .eq("week", week)
    .eq("is_final", true);
  for (const f of finals ?? []) {
    const current = totals.get(f.team_id);
    totals.set(f.team_id, {
      projected: Number(f.projected) || current?.projected || 0,
      liveProjected: Number(f.actual),
      actual: Number(f.actual),
      started: true,
      yetToPlay: 0,
      inPlay: 0,
      top: current?.top ?? [],
    });
  }

  const teamById = new Map((teams ?? []).map((t) => [t.id, t]));
  const scoredGames = (games ?? []).flatMap((g) => {
    const homeTeam = teamById.get(g.home_team_id);
    const awayTeam = teamById.get(g.away_team_id);
    const homeTotal = totals.get(g.home_team_id);
    const awayTotal = totals.get(g.away_team_id);
    if (!homeTeam || !awayTeam || !homeTotal || !awayTotal) return [];
    return [{
      id: g.id,
      week: g.week,
      isPlayoff: g.is_playoff,
      home: {
        id: homeTeam.id,
        name: homeTeam.name,
        abbr: homeTeam.abbr,
        logo_url: homeTeam.logo_url,
        owner_user_id: homeTeam.owner_user_id,
        ...homeTotal,
      },
      away: {
        id: awayTeam.id,
        name: awayTeam.name,
        abbr: awayTeam.abbr,
        logo_url: awayTeam.logo_url,
        owner_user_id: awayTeam.owner_user_id,
        ...awayTotal,
      },
    }];
  });

  const topPerformers = [...performers]
    .sort((a, b) => b.points - a.points || b.projected - a.projected)
    .slice(0, 5);

  return {
    week,
    season,
    live: live.live,
    gameWindow: live.window,
    liveStale: live.stale,
    liveSyncedAt: live.lastSyncedAt,
    weeks: await leagueWeeks(leagueId),
    teams: teams ?? [],
    games: scoredGames,
    topPerformers,
    /** Every team's week totals, matchup or not — knockout leagues have no games. */
    teamTotals: (teams ?? []).map((t) => ({ id: t.id, ...(totals.get(t.id) ?? { projected: 0, liveProjected: 0, actual: 0, started: false, yetToPlay: 0, inPlay: 0, top: [] as TopStarter[], bench: 0 }) })),
  };
}

/**
 * Just your own game for the week. The home screen's first panel reads this
 * instead of the whole league board, so it only has to price two rosters.
 */
export async function getMyMatchup(leagueId: string, userId: string, weekArg?: number) {
  const myTeam = await (await import("./team-access.server")).myTeamInLeague<{ id: string }>(leagueId, userId, "id");
  return getTeamMatchup(leagueId, myTeam?.id ?? null, weekArg);
}

/** The home-screen matchup for one team (getMyMatchup resolves the team; shared copies key on it). */
export async function getTeamMatchup(leagueId: string, myTeamId: string | null, weekArg?: number) {
  const db = await admin();
  const { season, week: nowWeek } = await leagueNow(leagueId);
  const weeks = await leagueWeeks(leagueId);
  // Through the playoffs: a playoff week shows its own game, not the last regular-season one.
  const week = Math.min(weekArg ?? nowWeek, await leagueLastWeek(leagueId));

  const myTeam = myTeamId ? { id: myTeamId } : null;

  const live = await ensureWeekData(season, week);
  const base = {
    week,
    season,
    weeks,
    live: live.live,
    gameWindow: live.window,
    liveStale: live.stale,
    liveSyncedAt: live.lastSyncedAt,
    myTeamId: myTeam?.id ?? null,
  };
  if (!myTeam) return { ...base, game: null };

  const { data: matchup } = await db
    .from("schedule_matchups")
    .select("id, week, home_team_id, away_team_id, is_playoff")
    .eq("league_id", leagueId)
    .eq("week", week)
    .or(`home_team_id.eq.${myTeam.id},away_team_id.eq.${myTeam.id}`)
    .maybeSingle();
  if (!matchup) return { ...base, game: null };

  const ids = [matchup.home_team_id, matchup.away_team_id];
  const [{ data: teams }, { data: existing }] = await Promise.all([
    db.from("teams_v2").select("id, name, abbr, logo_url, owner_user_id").in("id", ids),
    db.from("lineups").select("id, team_id").eq("league_id", leagueId).eq("week", week).in("team_id", ids),
  ]);

  const have = new Set((existing ?? []).map((l) => l.team_id));
  const missing = ids.filter((id) => !have.has(id));
  if (missing.length) await Promise.all(missing.map((id) => ensureLineup(leagueId, id, week).catch(() => null)));

  const rosterMap = await rosterWithPoints(leagueId, ids, season, week, { seated: true });
  const { data: lineups } = missing.length
    ? await db.from("lineups").select("id, team_id").eq("league_id", leagueId).eq("week", week).in("team_id", ids)
    : { data: existing };
  const lineupIds = (lineups ?? []).map((l) => l.id);
  const { data: slotRows } = lineupIds.length
    ? await db.from("lineup_slots").select("lineup_id, slot_type, player_id").in("lineup_id", lineupIds)
    : { data: [] };
  const { data: finals } = await db
    .from("team_week_scores")
    .select("team_id, actual, projected")
    .eq("league_id", leagueId)
    .eq("week", week)
    .eq("is_final", true)
    .in("team_id", ids);

  const sideFor = (teamId: string) => {
    const team = (teams ?? []).find((t) => t.id === teamId);
    const lineup = (lineups ?? []).find((l) => l.team_id === teamId);
    const byId = new Map((rosterMap.get(teamId) ?? []).map((p) => [p.id, p]));
    let projected = 0;
    let liveProjected = 0;
    let actual = 0;
    let started = false;
    let yetToPlay = 0;
    let inPlay = 0;
    const liveNow: { period: number; clock: string }[] = [];
    let bench = 0;
    const sideStarters: TopStarter[] = [];
    // Start screen: lineup problems (empty starter slot, a starter ruled out or on bye before kickoff)
    // and the pro teams your starters play for.
    const issues: Array<{ name: string; why: string }> = [];
    let empty = 0;
    const proTeams = new Set<string>();
    if (lineup) {
      for (const s of slotRows ?? []) {
        if (s.lineup_id !== lineup.id) continue;
        if (!s.player_id) {
          if (s.slot_type !== "BN" && s.slot_type !== "IR") empty += 1;
          continue;
        }
        if (s.slot_type !== "BN" && s.slot_type !== "IR") {
          const q = byId.get(s.player_id);
          if (q?.nflTeam) proTeams.add(q.nflTeam);
          if (q && q.gameStatus === "bye") issues.push({ name: q.name, why: "on bye" });
          else if (q && q.gameStatus === "pre" && notPlaying(q.injury)) {
            issues.push({ name: q.name, why: /^d/i.test(q.injury.trim()) ? "doubtful" : "out" });
          }
        }
        if (s.slot_type === "BN" || s.slot_type === "IR") {
          if (s.slot_type === "BN") bench += byId.get(s.player_id)?.points ?? 0;
          continue;
        }
        const p = byId.get(s.player_id);
        if (!p) continue;
        started = true;
        projected += p.projected;
        liveProjected += p.liveProjected;
        actual += p.points;
        if (p.gameStatus === "pre") yetToPlay += 1;
        if (p.gameStatus === "in") {
          inPlay += 1;
          liveNow.push(p);
        }
        sideStarters.push({
          id: p.id,
          name: p.name,
          position: p.position,
          team: p.nflTeam,
          headshot: p.headshot,
          points: round(p.points),
          projected: round(p.projected),
        });
      }
    }
    sideStarters.sort((a, b) => b.points - a.points);
    const final = (finals ?? []).find((f) => f.team_id === teamId);
    const totals = final
      ? {
          projected: Number(final.projected) || round(projected),
          liveProjected: Number(final.actual),
          actual: Number(final.actual),
          started: true,
          yetToPlay: 0,
          inPlay: 0,
          inPlayShare: undefined as number | undefined,
        }
      : {
          projected: round(projected),
          liveProjected: round(liveProjected),
          actual: round(actual),
          started,
          yetToPlay,
          inPlay,
          inPlayShare: averageShareLeft(liveNow),
        };
    return {
      id: teamId,
      name: team?.name ?? "",
      abbr: team?.abbr ?? "",
      logo_url: team?.logo_url ?? null,
      owner_user_id: team?.owner_user_id ?? null,
      ...totals,
      top: sideStarters.slice(0, 3),
      issues: final ? [] : issues,
      emptySlots: final ? 0 : empty,
      proTeams: [...proTeams],
    };
  };

  return {
    ...base,
    game: {
      id: matchup.id,
      week: matchup.week,
      isPlayoff: matchup.is_playoff,
      home: sideFor(matchup.home_team_id),
      away: sideFor(matchup.away_team_id),
    },
  };
}



/** Standings from every completed week's scoreboard. */
export async function getStandings(leagueId: string) {
  const db = await admin();
  const { week: nowWeek, season } = await currentWeek();
  const [{ data: teams }, { data: games }] = await Promise.all([
    db.from("teams_v2").select("id, name, abbr, logo_url, owner_user_id").eq("league_id", leagueId).order("draft_slot"),
    // Regular season only: playoff games never change the standings.
    db.from("schedule_matchups").select("week, home_team_id, away_team_id").eq("league_id", leagueId).lt("week", nowWeek).not("is_playoff", "is", true),
  ]);
  const rows = new Map(
    (teams ?? []).map((t) => [t.id, { ...t, wins: 0, losses: 0, ties: 0, pointsFor: 0, pointsAgainst: 0, medianWins: 0, medianLosses: 0, medianTies: 0 }]),
  );

  const { data: scores } = await db.from("team_week_scores").select("team_id, week, actual").eq("league_id", leagueId);
  const scoreKey = (teamId: string, week: number) => `${teamId}:${week}`;
  const scoreMap = new Map((scores ?? []).map((s) => [scoreKey(s.team_id, s.week), Number(s.actual)]));

  // Head-to-head record, used when the league's tiebreaker asks for it.
  const h2h = new Map<string, number>();
  const h2hKey = (a: string, b: string) => `${a}>${b}`;

  // League median (standings-rules.ts): the scores of every team that played in a counted game, by week.
  const playedByWeek = new Map<number, { id: string; pts: number }[]>();
  for (const g of games ?? []) {
    const h = rows.get(g.home_team_id);
    const a = rows.get(g.away_team_id);
    if (!h || !a) continue;
    const hs = scoreMap.get(scoreKey(g.home_team_id, g.week)) ?? 0;
    const as = scoreMap.get(scoreKey(g.away_team_id, g.week)) ?? 0;
    if (hs === 0 && as === 0) continue;
    playedByWeek.set(g.week, [...(playedByWeek.get(g.week) ?? []), { id: h.id, pts: hs }, { id: a.id, pts: as }]);
    h.pointsFor += hs;
    h.pointsAgainst += as;
    a.pointsFor += as;
    a.pointsAgainst += hs;
    if (hs > as) {
      h.wins++;
      a.losses++;
      h2h.set(h2hKey(g.home_team_id, g.away_team_id), (h2h.get(h2hKey(g.home_team_id, g.away_team_id)) ?? 0) + 1);
    } else if (as > hs) {
      a.wins++;
      h.losses++;
      h2h.set(h2hKey(g.away_team_id, g.home_team_id), (h2h.get(h2hKey(g.away_team_id, g.home_team_id)) ?? 0) + 1);
    } else {
      h.ties++;
      a.ties++;
    }
  }

  const { data: settingsRow } = await db
    .from("league_settings")
    .select("schedule_json")
    .eq("league_id", leagueId)
    .maybeSingle();
  const sched = (settingsRow?.schedule_json ?? {}) as { tiebreaker?: "points_for" | "head_to_head" | "points_against"; median_game?: boolean; points_wildcards?: number; playoff_teams?: number };
  const tiebreaker = sched.tiebreaker ?? "points_for";
  const { medianResults, wildcardOrder, wildcardCount } = await import("./standings-rules");
  const median = Boolean(sched.median_game);
  if (median) {
    for (const played of playedByWeek.values()) {
      for (const [id, res] of medianResults(played)) {
        const r = rows.get(id)!;
        if (res === 1) { r.wins++; r.medianWins++; } else if (res === -1) { r.losses++; r.medianLosses++; } else { r.ties++; r.medianTies++; }
      }
    }
  }

  const winPct = (r: { wins: number; losses: number; ties: number }) => {
    const played = r.wins + r.losses + r.ties;
    return played === 0 ? 0 : (r.wins + r.ties * 0.5) / played;
  };

  // Head-to-head is measured within each group of teams on the same record, so 3+ way ties sort consistently.
  const tiedGroups = new Map<string, string[]>();
  for (const r of rows.values()) {
    const key = winPct(r).toFixed(9);
    tiedGroups.set(key, [...(tiedGroups.get(key) ?? []), r.id]);
  }
  const groupH2h = new Map<string, number>();
  if (tiebreaker === "head_to_head") {
    const { headToHeadPct } = await import("./standings-tiebreak");
    for (const ids of tiedGroups.values()) {
      if (ids.length < 2) continue;
      for (const [id, pct] of headToHeadPct(ids, (a, b) => h2h.get(h2hKey(a, b)) ?? 0)) groupH2h.set(id, pct);
    }
  }

  const sorted = [...rows.values()]
    .map((r) => ({ ...r, pointsFor: round(r.pointsFor), pointsAgainst: round(r.pointsAgainst) }))
    .sort((x, y) => {
      const byRecord = winPct(y) - winPct(x);
      if (Math.abs(byRecord) > 1e-9) return byRecord;
      if (tiebreaker === "head_to_head") {
        const byH2h = (groupH2h.get(y.id) ?? 0.5) - (groupH2h.get(x.id) ?? 0.5);
        if (Math.abs(byH2h) > 1e-9) return byH2h;
      }
      if (tiebreaker === "points_against") {
        if (x.pointsAgainst !== y.pointsAgainst) return x.pointsAgainst - y.pointsAgainst;
      }
      if (y.pointsFor !== x.pointsFor) return y.pointsFor - x.pointsFor;
      return x.name.localeCompare(y.name);
    });
  // Points wildcard (standings-rules.ts): the last playoff spots by points among teams that missed on record.
  const field = Math.max(2, Math.floor(Number(sched.playoff_teams ?? 6)) || 6);
  const wildcards = wildcardCount(sched.points_wildcards, field, sorted.length);
  const { order, wildcardIds } = wildcardOrder(sorted, field, wildcards, (r) => r.pointsFor);
  const standings = order.map((r, i) => ({ ...r, seed: i + 1, wildcard: wildcardIds.has(r.id) }));

  return { season, week: nowWeek, tiebreaker, standings, median, wildcards, field };
}


/** Store the week's totals so standings keep working after the week rolls over. */
export async function snapshotWeekScores(
  leagueId: string,
  week: number,
  prebuilt?: Awaited<ReturnType<typeof getScoreboard>>,
) {
  const db = await admin();
  // Finalized weeks (imported or locked by a commissioner) are never overwritten.
  const { data: locked } = await db
    .from("team_week_scores")
    .select("team_id")
    .eq("league_id", leagueId)
    .eq("week", week)
    .eq("is_final", true);
  const lockedIds = new Set((locked ?? []).map((r) => r.team_id));

  // Reuse the board the caller already built instead of recomputing everything.
  const board = prebuilt ?? (await getScoreboard(leagueId, week));

  const rows = board.teams
    .filter((t) => !lockedIds.has(t.id))
    .map((t) => {
      const game = board.games.find((g) => g.home.id === t.id || g.away.id === t.id);
      // No matchup (knockout leagues): the team's own week total still counts.
      const side = game ? (game.home.id === t.id ? game.home : game.away) : board.teamTotals?.find((x) => x.id === t.id) ?? null;
      return {
        league_id: leagueId,
        team_id: t.id,
        week,
        projected: side?.projected ?? 0,
        actual: side?.actual ?? 0,
        updated_at: new Date().toISOString(),
      };
    });
  if (rows.length) await db.from("team_week_scores").upsert(rows, { onConflict: "league_id,team_id,week" });
  return { saved: rows.length };
}

/**
 * Once the stat-correction window has passed (Friday 6 AM ET), save a week's
 * scores one last time and mark them final so nothing changes them later.
 * If a correction flipped a matchup since Tuesday, both managers are told and
 * the league log records it.
 */
export async function finalizeWeekScores(leagueId: string, week: number) {
  const db = await admin();
  const [{ data: beforeRows }, { data: matchups }] = await Promise.all([
    db.from("team_week_scores").select("team_id, actual, is_final").eq("league_id", leagueId).eq("week", week),
    db.from("schedule_matchups").select("home_team_id, away_team_id").eq("league_id", leagueId).eq("week", week),
  ]);
  if ((beforeRows ?? []).length > 0 && (beforeRows ?? []).every((r) => r.is_final)) return { flips: 0, alreadyFinal: true };

  await snapshotWeekScores(leagueId, week);
  const { data: afterRows } = await db
    .from("team_week_scores")
    .select("team_id, actual")
    .eq("league_id", leagueId)
    .eq("week", week);
  await db
    .from("team_week_scores")
    .update({ is_final: true, updated_at: new Date().toISOString() })
    .eq("league_id", leagueId)
    .eq("week", week);

  const { flippedMatchups } = await import("./stat-corrections");
  const flips = flippedMatchups(
    (matchups ?? []) as { home_team_id: string; away_team_id: string }[],
    new Map((beforeRows ?? []).map((r) => [r.team_id as string, Number(r.actual)])),
    new Map((afterRows ?? []).map((r) => [r.team_id as string, Number(r.actual)])),
  );
  if (!flips.length) return { flips: 0, alreadyFinal: false };

  const { data: teams } = await db.from("teams_v2").select("id, name, owner_user_id").eq("league_id", leagueId);
  const team = (id: string) => (teams ?? []).find((t) => t.id === id);
  const { notify } = await import("./notify.server");
  for (const f of flips) {
    const home = team(f.home_team_id);
    const away = team(f.away_team_id);
    const score = `${home?.name ?? "Home"} ${f.homeAfter.toFixed(2)} – ${away?.name ?? "Away"} ${f.awayAfter.toFixed(2)}`;
    const result =
      f.after === "tie" ? "now ends in a tie" : `${(f.after === "home" ? home : away)?.name ?? "A team"} now wins`;
    await db.from("league_transactions").insert({
      league_id: leagueId,
      kind: "stat_correction",
      team_id: f.home_team_id,
      other_team_id: f.away_team_id,
      summary: `Stat correction: Week ${week} result changed — ${result} (${score})`,
      detail: { week, homeBefore: f.homeBefore, awayBefore: f.awayBefore, homeAfter: f.homeAfter, awayAfter: f.awayAfter },
    });
    const owners = [home?.owner_user_id, away?.owner_user_id].filter(Boolean) as string[];
    if (owners.length) {
      await notify(owners, "matchup_results", {
        title: `Week ${week} result changed`,
        body: `A stat correction changed your matchup: ${result}. Final: ${score}.`,
        path: "/scores",
      }).catch(() => null);
    }
  }
  return { flips: flips.length, alreadyFinal: false };
}


/**
 * Right after a draft: every team gets its best possible lineup for the week the draft finished.
 * Nobody has set anything yet, so the whole lineup is rebuilt (not just empty spots filled):
 * highest projections start (actual or live points for games already played or under way),
 * players who are out / doubtful / on bye sit, and a player drafted after his game kicked off
 * (a Thursday-night player taken on the weekend) can't start that week, so his points don't count.
 * Leaves the lineup unmarked (edited_by stays empty) so it still shows as "not set" for the manager.
 */
export async function fillStartersAfterDraft(leagueId: string, teamIds: string[], week?: number) {
  const db = await admin();
  const { postDraftLineup } = await import("./lineup-fill");
  const { week: current, season } = await leagueNow(leagueId);
  const wk = week ?? current;
  await seatNewPlayers(leagueId, teamIds, wk, { startersFirst: true });
  // When each player was drafted (this league's draft), to compare with his kickoff.
  const pickedAt = new Map<string, string>();
  {
    const { data: draft } = await db.from("drafts").select("id").eq("league_id", leagueId).maybeSingle();
    if (draft?.id) {
      const { data: picks } = await db.from("draft_picks_v2").select("player_id, picked_at").eq("draft_id", draft.id).not("player_id", "is", null);
      for (const p of picks ?? []) if (p.player_id && p.picked_at) pickedAt.set(p.player_id as string, p.picked_at as string);
    }
  }
  const teams = [...new Set(teamIds)].filter(Boolean);
  const rosterMap = await rosterWithPoints(leagueId, teams, season, wk);
  for (const teamId of teams) {
    try {
      const { lineupId } = await ensureLineup(leagueId, teamId, wk);
      const { data: rows } = await db.from("lineup_slots").select("id, slot_type, player_id").eq("lineup_id", lineupId);
      const roster = rosterMap.get(teamId) ?? [];
      const byId = new Map(roster.map((p) => [p.id, p]));
      const before = (rows ?? []).map((r) => ({ id: r.id as string, slot: r.slot_type as string, playerId: (r.player_id as string) ?? null }));
      const after = postDraftLineup(before, roster, pickedAt, (slot, pid) => slotAccepts(slot, byId.get(pid)?.position ?? ""), (slot) => nflSlotBreadth(slot));
      const changed = after.filter((a, i) => a.playerId !== before[i]!.playerId);
      // Clear the moved spots first, then fill them, so no player is ever in two spots at once.
      if (changed.length) {
        await Promise.all(changed.map((c) => db.from("lineup_slots").update({ player_id: null }).eq("id", c.id)));
        await Promise.all(changed.filter((c) => c.playerId).map((c) => db.from("lineup_slots").update({ player_id: c.playerId }).eq("id", c.id)));
      }
    } catch {
      // Never block the draft finishing.
    }
  }
}
