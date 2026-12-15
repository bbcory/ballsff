/**
 * Rookie draft order inputs from a league's real season (I/O for rookie-order.ts).
 * Builds every rule's order at once so the offseason can save them before the
 * season's scores are cleared, and the in-season preview can show the same thing.
 */
import type { SupabaseClient } from "@supabase/supabase-js";
import { rookieOrder, seasonTotals, toiletBowlFinish, type LineupFlag, type PlayoffGame } from "./rookie-order";

async function admin() {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  return supabaseAdmin as unknown as SupabaseClient;
}

export interface RookieBases {
  /** Worst record first, playoff teams by finish (reverse / lottery / manual). */
  standingsBasis: string[];
  maxPfBasis: string[];
  pointsBasis: string[];
  toiletBasis: string[];
  playoffIds: string[];
  fromWeek: number;
  /** Per team: weeks a starter didn't play, spots left empty, positions nobody could fill (commissioner view). */
  flags: Record<string, LineupFlag[]>;
  /** Names of the players in `flags`. */
  flagNames: Record<string, string>;
  /** Each team's season numbers over the finished regular-season weeks (the race tracker shows them). */
  totals: Record<string, { pf: number; maxPf: number; adjustedPf: number }>;
  /** Last finished week, last regular-season week, the playoff weeks, and whether the playoff field is seeded yet. */
  lastFinal: number;
  regular: number;
  playoffWeeks: number[];
  seeded: boolean;
  /** Per team: each finished week's best possible lineup (Race to the 1.01 breakdown). */
  weeks: Record<string, import("./rookie-order").WeekBreakdown[]>;
  /** Names for the players in `weeks`. */
  players: Record<string, { name: string; position: string; team: string; headshot?: string | null }>;
  /** Waiver-level points per position the race counts for a spot nobody on a roster could fill. */
  replacement: Record<string, number> | null;
}

const TEN_YEARS = 10 * 365 * 86_400_000;

/**
 * The waiver-level points a week of the race counts, locked once and never moved after (Dec 13, 2026,
 * Cory: lock each week so past weeks never move). Before this every week used one set, rebuilt after
 * each finished week, so an old week's fill could drift. Weeks before STAT_RULE_FROM share the set that
 * was in effect when the lock started (the Week 13 set, the one those weeks were last counted with);
 * every week from then on gets the set as of that week, saved the first time it is read.
 */
export async function lockedReplacement(leagueId: string, season: number, week: number): Promise<Record<string, number> | undefined> {
  const { STAT_RULE_FROM, statRuleApplies } = await import("./rookie-order");
  const basis = statRuleApplies(season, week) ? week : season === STAT_RULE_FROM.season ? STAT_RULE_FROM.week - 1 : week;
  const [{ durableFeed }, th] = await Promise.all([import("./lab-cache.server"), import("./trade-history.server")]);
  return durableFeed(`replacement-lock:v1:${leagueId}:${season}:${basis}`, TEN_YEARS, TEN_YEARS, async () => {
    // Seed from the copy the race was already using for that week, so a locked week starts from the exact numbers it had.
    const db = await admin();
    const { data } = await db.from("lab_cache").select("payload").eq("key", `replacement:v1:${leagueId}:${season}:${basis}`).maybeSingle();
    const had = data?.payload as Record<string, number> | null | undefined;
    return had && typeof had === "object" && Object.keys(had).length ? had : th.leagueReplacement(leagueId, season, basis);
  }).catch(() => undefined);
}

/** NFL team + week pairs that had a game this season (codes canonical). Empty when the schedule isn't stored. */
async function teamGameWeeks(season: number) {
  const db = await admin();
  const { canonicalTeamCode } = await import("./nfl-team-codes");
  const { data } = await db.from("nfl_games").select("week, home_team, away_team").eq("season", season).lte("week", 18).limit(400);
  const out = new Set<string>();
  for (const g of (data ?? []) as { week: number; home_team: string; away_team: string }[]) {
    for (const t of [g.home_team, g.away_team]) out.add(`${canonicalTeamCode(t)}:${g.week}`);
  }
  return out;
}

/** The week a league's startup draft finished in, this season (1 when it was before the season). */
async function startupWeek(leagueId: string, season: number) {
  const db = await admin();
  const { data } = await db.from("drafts").select("kind, status, completed_at").eq("league_id", leagueId).maybeSingle();
  const d = data as { kind: string | null; status: string; completed_at: string | null } | null;
  if (!d || d.kind === "rookie" || d.status !== "complete" || !d.completed_at) return 1;
  const { weekForDate } = await import("./season-week");
  const w = weekForDate(season, new Date(d.completed_at));
  return Math.max(1, Number.isFinite(w) ? w : 1);
}

export async function computeRookieBases(leagueId: string, opts?: { championId?: string | null; runnerUpId?: string | null; statAllWeeks?: boolean }): Promise<RookieBases> {
  // Not given: the official setting (race-rule.server.ts), so the draft order follows the switch.
  const statAllWeeks = opts?.statAllWeeks ?? (await (await import("./race-rule.server")).officialAllWeeks().catch(() => false));
  const db = await admin();
  const [{ buildSuperlativesInput }, { getStandings }, playoffs] = await Promise.all([
    import("./superlatives.server"),
    import("./lineup.server"),
    import("./playoffs.server"),
  ]);
  const [built, { standings }, cfg, po] = await Promise.all([
    buildSuperlativesInput(leagueId, { lean: true, statAllWeeks }),
    getStandings(leagueId),
    playoffs.playoffConfig(leagueId),
    playoffs.getPlayoffs(leagueId).catch(() => null),
  ]);
  const { input, season, regular, lastFinal } = built;
  const ids = (standings as { id: string }[]).map((t) => t.id);
  const champSeeds = (po?.seeds ?? []).filter((s) => s.bracket === "championship").sort((a, b) => a.seed - b.seed).map((s) => s.teamId);
  const playoffIds = champSeeds.length ? champSeeds : ids.slice(0, cfg.teams);

  let championId = opts?.championId ?? null, runnerUpId = opts?.runnerUpId ?? null;
  if (!championId) {
    const { data: fin } = await db.from("league_seasons").select("champion_team_id, runner_up_team_id").eq("league_id", leagueId).eq("season", season).maybeSingle();
    const f = fin as { champion_team_id: string | null; runner_up_team_id: string | null } | null;
    championId = f?.champion_team_id ?? null;
    runnerUpId = f?.runner_up_team_id ?? null;
  }

  const fromWeek = await startupWeek(leagueId, season);
  const regularWeeks = input.weeks.filter((w) => w <= regular && !cfg.weeks.includes(w));
  const lastWeek = regularWeeks.length ? Math.max(...regularWeeks) : 1;
  // Anti-tank safeguards: waiver level for spots nobody could fill, and the schedule for "didn't play".
  // Waiver-level points, locked per week (lockedReplacement): weeks already counted never move.
  const lockWeeks = [...new Set(regularWeeks.filter((w) => w >= fromWeek))];
  const [locked, gameWeeks, { canonicalTeamCode }] = await Promise.all([
    Promise.all(lockWeeks.map(async (w) => [w, await lockedReplacement(leagueId, season, w)] as const)).then((rows) => new Map(rows)),
    teamGameWeeks(season).catch(() => new Set<string>()),
    import("./nfl-team-codes"),
  ]);
  const teamPlayed = (id: string, w: number): boolean | null => {
    if (!gameWeeks.size) return null;
    const team = input.facts.get(id)?.nflTeam;
    return team ? gameWeeks.has(`${canonicalTeamCode(team)}:${w}`) : null;
  };
  const totals = seasonTotals({
    teams: ids,
    weeks: regularWeeks,
    fromWeek,
    slots: input.slots,
    actual: (t, w) => input.score(t, w)?.actual ?? null,
    lineup: (t, w) => input.lineup(t, w),
    facts: (id) => input.facts.get(id),
    replacement: (w: number) => locked.get(w),
    teamPlayed,
  });

  const games: PlayoffGame[] = (po?.games ?? []).map((g) => ({ week: g.week, home: { id: g.home.id, points: g.home.points }, away: { id: g.away.id, points: g.away.points }, final: g.final }));
  const consScore = new Map((po?.consolationScores ?? []).map((r) => [`${r.teamId}:${r.week}`, r.points]));
  const missedBestFirst = ids.filter((id) => !playoffIds.includes(id));
  const toiletFinish = toiletBowlFinish({
    fieldBestFirst: missedBestFirst,
    weeks: cfg.weeks,
    score: (t, w) => consScore.get(`${t}:${w}`) ?? input.score(t, w)?.actual ?? null,
  });

  const base = { standings: ids, playoffIds, games, championId, runnerUpId, totals, toiletFinish };
  return {
    standingsBasis: rookieOrder("reverse", base),
    maxPfBasis: rookieOrder("max_pf", base),
    pointsBasis: rookieOrder("points", base),
    toiletBasis: rookieOrder("toilet_bowl", base),
    playoffIds,
    fromWeek,
    flags: Object.fromEntries([...totals].map(([id, t]) => [id, t.flags])),
    flagNames: Object.fromEntries([...totals.values()].flatMap((t) => t.flags).flatMap((f) => ("playerId" in f ? [[f.playerId, input.facts.get(f.playerId)?.name ?? "Unknown player"]] : []))),
    totals: Object.fromEntries([...totals].map(([id, t]) => [id, { pf: t.pf, maxPf: t.maxPf, adjustedPf: t.adjustedPf }])),
    // Per team, per finished week: the best possible lineup spot by spot (Race to the 1.01 breakdown).
    weeks: Object.fromEntries([...totals].map(([id, t]) => [id, t.weeks ?? []])),
    players: (() => {
      const ids = new Set<string>();
      for (const t of totals.values()) for (const w of t.weeks ?? []) { for (const p of w.picks) if (p.playerId) ids.add(p.playerId); for (const s of w.started) ids.add(s); }
      return Object.fromEntries([...ids].map((id) => {
        const f = input.facts.get(id);
        return [id, { name: f?.name ?? "Unknown player", position: f?.position ?? "", team: f?.nflTeam ?? "", headshot: f?.headshot ?? null }];
      }));
    })(),
    lastFinal,
    regular,
    playoffWeeks: cfg.weeks,
    seeded: champSeeds.length > 0,
    // The set this week counts with (shown on the race): the newest locked week, else the last finished one.
    replacement: (await lockedReplacement(leagueId, season, Math.min(regular, Math.max(lastWeek, lastFinal + 1)))) ?? locked.get(lastWeek) ?? null,
  };
}

export interface LineupWatchRow {
  teamId: string;
  name: string;
  /** Weeks this season counted at the team's best possible score in "Reverse total points". */
  shortWeeks: number;
  lines: { week: number; text: string }[];
}

/**
 * Commissioner → Lineups "Lineup watch": per team, every week a starter didn't
 * play (or was on bye), a starting spot was left empty, or the roster had nobody
 * who played at a starting spot. Worst offenders first; clean teams left out.
 */
export async function lineupWatch(leagueId: string): Promise<{ rows: LineupWatchRow[] }> {
  // It rebuilds the whole season, and only changes when a week finishes: keep it per
  // league + week in the shared cache (fresh 6 h, older copy served while it rebuilds).
  const { leagueNow } = await import("./lineup.server");
  const { week } = await leagueNow(leagueId);
  const { durableLab } = await import("./lab-cache.server");
  return durableLab(`lineupwatch:v1:${leagueId}:${week}`, 6 * 3_600_000, 8 * 86_400_000, () => buildLineupWatch(leagueId));
}

async function buildLineupWatch(leagueId: string): Promise<{ rows: LineupWatchRow[] }> {
  const db = await admin();
  const [bases, { data: teams }] = await Promise.all([
    computeRookieBases(leagueId),
    db.from("teams_v2").select("id, name").eq("league_id", leagueId),
  ]);
  const name = new Map(((teams ?? []) as { id: string; name: string }[]).map((t) => [t.id, t.name]));
  const { lineupFlagText } = await import("./rookie-order");
  const rows: LineupWatchRow[] = [];
  for (const [teamId, flags] of Object.entries(bases.flags)) {
    if (!flags.length) continue;
    rows.push({
      teamId,
      name: name.get(teamId) ?? "Team",
      shortWeeks: new Set(flags.filter((f) => f.kind !== "no_player").map((f) => f.week)).size,
      lines: [...flags].sort((a, b) => b.week - a.week).map((f) => ({ week: f.week, text: lineupFlagText(f, bases.flagNames) })),
    });
  }
  rows.sort((a, b) => b.lines.length - a.lines.length || a.name.localeCompare(b.name));
  return { rows };
}
