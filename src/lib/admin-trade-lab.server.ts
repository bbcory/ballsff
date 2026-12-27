/**
 * Private admin Trade Lab + Rankings Gap Report (server-only).
 *
 * The lab's value source is independent of the hand-made rankings board: it
 * blends our projection engine, the public market and real production, all in
 * Big Balls scoring. ranking_board_entries is read ONLY by the gap report.
 */
import { pagedQuery } from "@/lib/paged-read";
import { getLeagueSettings } from "./engine.server";
import { loadPlayerValues, marketValuesByPlayer, normalizeGroup } from "./player-value.server";
import { qbTradeMultiplier, replacementLevels, starterLines } from "./player-value";
import { contextSeries, lineFactor, offenseFactor, paceFactor, redZoneFactor, roleFactor, roleTrendFactor, sosMultiplier, streamerMultiplier, talentRate, touchShare, type LabFactor, type LabSlate } from "./trade-lab";
import { canonicalTeamCode } from "./nfl-team-codes";
import { unitGrades } from "./pff-model";
import { scoreStatLine, type StatLine } from "./scoring";
import { expectedMissedWeeks, injuryPhase, insuranceValue, RETURN_UNCERTAINTY, toTradePoints, weekValue, weeklyTradeValue } from "./trade-scale";
import type { LabIntel } from "./lab-boards";
import {
  confidenceBand,
  consensusRank,
  anchoredValue,
  marketSignal,
  rankGap,
  spearman,
  usageTrend,
  type GapRow,
  type LabAsset,
  type LabBoard,
  type LabTeam,
} from "./trade-lab";

const FEATURED_FALLBACK_LEAGUE_ID = "f1d20746-4f05-4f58-b75b-8d45d309b832";
const round1 = (n: number) => Math.round(n * 10) / 10;
/** Consensus overall rank → 0–10,000 trade points (rank 1 ≈ 10k, 15 ≈ 7.3k, 150 ≈ 0.4k). */
export const rankMarket = (rank: number) => 10000 * Math.exp(-(rank - 1) / 45);

async function admin() {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  return supabaseAdmin;
}

/** Floor/ceiling (20th/80th percentile games), boom/bust rate vs the projection. */
function gameSpread(pts: number[], weekly: number) {
  if (pts.length < 2) return { floor: null, ceiling: null, boomRate: null, bustRate: null };
  const s = [...pts].sort((a, b) => a - b);
  const q = (f: number) => s[Math.min(s.length - 1, Math.max(0, Math.round(f * (s.length - 1))))]!;
  const base = weekly || pts.reduce((a, b) => a + b, 0) / pts.length;
  return {
    floor: round1(q(0.2)), ceiling: round1(q(0.8)),
    boomRate: Math.round((pts.filter((p) => p >= base * 1.4).length / pts.length) * 100),
    bustRate: Math.round((pts.filter((p) => p <= base * 0.6).length / pts.length) * 100),
  };
}

export async function bigBallsLeagueId(): Promise<string> {
  const db = await admin();
  const { data } = await db.from("site_settings").select("value").eq("key", "featured_league_id").maybeSingle();
  return ((data?.value ?? {}) as { leagueId?: string | null }).leagueId ?? FEATURED_FALLBACK_LEAGUE_ID;
}

type Roster = { team_id: string; nfl_players: { id: string; full_name: string; position: string | null; nfl_team: string | null; headshot_url: string | null; injury_status: string | null; search_rank?: number | null } | null };

async function seasonStats(season: number, ids: string[]) {
  const db = await admin();
  // Paged: the database caps a response at 1,000 rows, and 200 players × a
  // season of weeks silently dropped recent games (breakout weeks went missing).
  const chunks: string[][] = [];
  for (let i = 0; i < ids.length; i += 40) chunks.push(ids.slice(i, i + 40));
  const parts = await Promise.all(chunks.map(async (slice) => {
    const out: { player_id: string; week: number; stats_json: unknown }[] = [];
    for (let from = 0; ; from += 1000) {
      const { data } = await db
        .from("player_stats")
        .select("player_id, week, stats_json")
        .eq("season", season)
        .eq("season_type", "regular")
        .in("player_id", slice)
        .order("player_id")
        .order("week")
        .range(from, from + 999);
      out.push(...((data ?? []) as typeof out));
      if (!data || data.length < 1000) break;
    }
    return out;
  }));
  return parts.flat();
}

/** Full NFL regular-season schedule (week → games) from ESPN, cached durably for 12 h. */
async function nflSchedule(season: number, fromWeek: number, toWeek: number) {
  const { durableLab } = await import("./lab-cache.server");
  const all = await durableLab<{ week: number; home: string; away: string }[]>(`nfl-schedule:${season}`, 12 * 3600_000, 7 * 24 * 3600_000, async () => {
    const weeks = Array.from({ length: 18 }, (_, i) => i + 1);
    const rows = await Promise.all(weeks.map(async (w) => {
      const { espnJson } = await import("./espn-http.server");
      const body = (await espnJson<{ events?: { competitions?: { competitors?: { homeAway: string; team: { abbreviation: string } }[] }[] }[] }>(
        `https://site.api.espn.com/apis/site/v2/sports/football/nfl/scoreboard?seasontype=2&week=${w}&dates=${season}`,
      )) ?? {};
      return (body.events ?? []).flatMap((e) => {
        const c = e.competitions?.[0]?.competitors ?? [];
        const h = c.find((x) => x.homeAway === "home")?.team.abbreviation;
        const a = c.find((x) => x.homeAway === "away")?.team.abbreviation;
        return h && a ? [{ week: w, home: canonicalTeamCode(h) ?? h, away: canonicalTeamCode(a) ?? a }] : [];
      });
    }));
    const flat = rows.flat();
    if (!flat.length) throw new Error("ESPN schedule unavailable");
    return flat;
  }).catch(() => [] as { week: number; home: string; away: string }[]);
  return all.filter((g) => g.week >= fromWeek && g.week <= toWeek);
}

/**
 * The league value board: one value per player (and draft pick) for a league,
 * in its own scoring and lineup rules. The admin Trade Lab reads it with every
 * extra; the public league Trade Calculator grades from the same values, so
 * the two can never disagree on what a player is worth. Cached per league.
 */
export async function cachedValueBoard(leagueId: string): Promise<LabBoard> {
  const { durableLab } = await import("./lab-cache.server");
  return durableLab(await valueBoardKey(leagueId), 10 * 60_000, 6 * 60 * 60_000, () => buildSavedBoard(leagueId));
}

/** Player id → value, without the picks. */
export function boardValues(board: Pick<LabBoard, "assets">): Map<string, number> {
  return new Map(board.assets.filter((a) => a.kind !== "pick").map((a) => [a.id, a.value]));
}

/** A league's board, with its numbers also kept on their own for Trade HQ (trade-block.server savedValues). Every saved board goes through here, so the list and the grades use the same values. */
export async function buildSavedBoard(leagueId: string): Promise<LabBoard> {
  const board = await buildLabBoard(leagueId);
  await (await import("./trade-block.server")).saveTradeValues(leagueId, boardValues(board)).catch(() => null);
  return board;
}

/** Dynasty values (players and picks, both 0–10,000) on the board's trade-points scale. One function so they always match. */
export function dynastyTradeValue(v: number) {
  return toTradePoints(v, 10000);
}

export async function valueBoardKey(leagueId: string) {
  const { upcomingNflWeek } = await import("./weekly-rankings.server");
  const { season, week } = await upcomingNflWeek().catch(() => ({ season: 0, week: 0 }));
  return `value-board:v3:${leagueId}:${season}:${week}`;
}

export async function buildLabBoard(forLeagueId?: string): Promise<LabBoard> {
  const db = await admin();
  const leagueId = forLeagueId ?? (await bigBallsLeagueId());
  const settings = await getLeagueSettings(leagueId);
  const { getStandings } = await import("./lineup.server");

  const playoffWeeks = settings.schedule.playoff_weeks ?? [];
  // Value the whole fantasy season, playoffs included: the projection engine
  // only writes the next week or two, so the horizon has to be set here or a
  // December trade is priced off a single week.
  const lastPlayoff = playoffWeeks.reduce((a, w) => Math.max(a, w), 0);
  const [{ data: league }, { data: spots }, values, market, standings, picksRes, rankRes] = await Promise.all([
    db.from("leagues").select("name").eq("id", leagueId).maybeSingle(),
    db.from("roster_spots").select("team_id, nfl_players(id, full_name, position, nfl_team, headshot_url, injury_status, search_rank)").eq("league_id", leagueId),
    loadPlayerValues(settings, lastPlayoff ? { throughWeek: lastPlayoff } : undefined),
    marketValuesByPlayer(),
    getStandings(leagueId).catch(() => null),
    db.from("dynasty_pick_assets").select("id, current_team_id, original_team_id, season, round, slot").eq("league_id", leagueId).eq("voided", false).is("used_player_id", null),
    pagedQuery(db.from("weekly_player_rankings").select("player_id, pos_rank, matchup_grade, week").order("week", { ascending: false }), 2000),
  ]);

  const ctx = values.context;
  const weeks = values.weeks;
  const levels = replacementLevels(values.pool, settings.slots, settings.teamCount) as Record<string, number>;
  const latestWeek = (rankRes.data ?? [])[0]?.week;
  const modelRows = new Map((rankRes.data ?? []).filter((r: any) => r.week === latestWeek).map((r: any) => [r.player_id, r]));

  const rostered = ((spots ?? []) as unknown as Roster[]).filter((r) => r.nfl_players);
  const ownedIds = new Set(rostered.map((r) => r.nfl_players!.id));

  // Top free agents by projected rest-of-season points, for what-if adds.
  const faIds = [...values.ros.entries()].filter(([id]) => !ownedIds.has(id)).sort((a, b) => b[1] - a[1]).slice(0, 150).map(([id]) => id);
  const { data: faRows } = await db.from("nfl_players").select("id, full_name, position, nfl_team, headshot_url, injury_status, search_rank").in("id", faIds.length ? faIds : ["00000000-0000-0000-0000-000000000000"]);

  const people = [
    ...rostered.map((r) => ({ teamId: r.team_id as string | null, p: r.nfl_players! })),
    ...((faRows ?? []) as Roster["nfl_players"][]).map((p) => ({ teamId: null as string | null, p: p! })),
  ];
  const stats = await seasonStats(ctx.season, people.map((x) => x.p.id));
  const statsBy = new Map<string, { week: number; s: StatLine & Record<string, number> }[]>();
  for (const row of stats) statsBy.set(row.player_id, [...(statsBy.get(row.player_id) ?? []), { week: row.week, s: (row.stats_json ?? {}) as never }]);

  const lastWeekNeeded = weeks[weeks.length - 1] ?? ctx.week;
  const [prior, intel, pool, pffSeason, schedule, pbp] = await Promise.all([
    seasonStats(ctx.season - 1, people.map((x) => x.p.id)).catch(() => []),
    import("./lab-intel.server").then((m) => m.buildIntel(null)).catch(() => null as LabIntel | null),
    import("./lab.server").then((m) => m.buildPool(null)).catch(() => null),
    import("./pff.server").then((m) => m.readPffSeason("nfl", ctx.season)).catch(() => null),
    nflSchedule(ctx.season, ctx.week, lastWeekNeeded),
    ctx.week > 1 ? import("./pbp-context.server").then((m) => m.loadPbpContext(ctx.season, ctx.week - 1)).catch(() => null) : Promise.resolve(null),
  ]);
  const priorBy = new Map<string, number[]>();
  const personById = new Map(people.map((x) => [x.p.id, x]));
  for (const row of prior) {
    const s = (row.stats_json ?? {}) as StatLine & Record<string, number>;
    if (Number(s["gp"] ?? 1) <= 0) continue;
    const id = row.player_id;
    const person = personById.get(id);
    if (!person) continue;
    const pts = scoreStatLine(s, normalizeGroup(person.p.position), settings.scoring);
    priorBy.set(id, [...(priorBy.get(id) ?? []), pts]);
  }

  // Schedule: opponent by team-week, byes, and opponent ease per position.
  const scheduledWeeks = new Set(schedule.map((g) => g.week));
  const oppOf = new Map<string, string>();
  for (const g of schedule) { oppOf.set(`${g.home}|${g.week}`, g.away); oppOf.set(`${g.away}|${g.week}`, g.home); }
  const allowed = new Map<string, number>();
  const allowedAvg = new Map<string, number>();
  for (const pos of ["QB", "RB", "WR", "TE"]) {
    const rows = (intel?.allowed ?? []).filter((a) => a.pos === pos && a.season !== null);
    for (const a of rows) allowed.set(`${a.team}|${pos}`, a.last3 !== null ? 0.7 * a.season! + 0.3 * a.last3 : a.season!);
    const vals = rows.map((a) => allowed.get(`${a.team}|${pos}`)!);
    if (vals.length) allowedAvg.set(pos, vals.reduce((x, y) => x + y, 0) / vals.length);
  }
  const easeRank = new Map<string, number>();
  for (const pos of ["QB", "RB", "WR", "TE"]) {
    [...allowed.entries()].filter(([k]) => k.endsWith(`|${pos}`)).sort((a, b) => b[1] - a[1]).forEach(([k], i) => easeRank.set(k, i + 1));
  }
  const teamOf = (p: { nfl_team: string | null }) => canonicalTeamCode(p.nfl_team) ?? p.nfl_team ?? "";

  // Offense environment: team fantasy output per week from every pool player's usage.
  const poolTeam = new Map((pool?.players ?? []).map((pl) => [pl.id, canonicalTeamCode(pl.team) ?? pl.team]));
  const teamWeek = new Map<string, Map<number, number>>();
  for (const [id, list] of Object.entries(intel?.usage ?? {})) {
    const t = poolTeam.get(id);
    if (!t) continue;
    const m = teamWeek.get(t) ?? teamWeek.set(t, new Map()).get(t)!;
    for (const u of list) m.set(u.w, (m.get(u.w) ?? 0) + (u.ppr ?? 0));
  }
  const teamPpg = new Map<string, { season: number; recent: number | null }>();
  for (const [t, m] of teamWeek) {
    const xs = [...m.entries()].sort((a, b) => a[0] - b[0]).map(([, v]) => v).filter((v) => v > 0);
    if (!xs.length) continue;
    const r = xs.slice(-3);
    teamPpg.set(t, { season: xs.reduce((a, b) => a + b, 0) / xs.length, recent: r.length >= 3 ? r.reduce((a, b) => a + b, 0) / 3 : null });
  }
  const leaguePpg = teamPpg.size ? [...teamPpg.values()].reduce((a, b) => a + b.season, 0) / teamPpg.size : 0;
  const units = unitGrades(pffSeason, ctx.week - 1);
  // Play-by-play: pace (plays/game) and red-zone looks, through last week only.
  const offenseRows = Object.entries(pbp?.offense ?? {}).filter(([, o]) => o.games > 0);
  const leaguePace = offenseRows.length ? offenseRows.reduce((n, [, o]) => n + o.plays / o.games, 0) / offenseRows.length : 0;
  const paceOf = (t: string) => { const o = pbp?.offense?.[t]; return o && o.games > 0 ? o.plays / o.games : null; };

  const shareOf = (id: string, pos: string) => {
    const u = intel?.usage[id];
    if (!u?.length) return { season: null, recent: null };
    const pick = (x: (typeof u)[number]) => (pos === "RB" ? x.carShare : x.tgtShare);
    const vals = u.map(pick).filter((v): v is number => v !== null && v !== undefined);
    const rec = [...u].sort((a, b) => a.w - b.w).slice(-3).map(pick).filter((v): v is number => v !== null && v !== undefined);
    const m = (xs: number[]) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : null);
    return { season: m(vals), recent: rec.length >= 2 ? m(rec) : null };
  };

  const marketMax = Math.max(1, ...[...market.values()].map((m) => m.value));
  const lines = starterLines(values.pool, settings.slots, settings.teamCount, ctx.weeksLeft);
  const playoffFlags = weeks.map((w) => playoffWeeks.includes(w));
  const touchesOf = (s: StatLine & Record<string, number>, pos: string) =>
    Number(s["rush_att"] ?? 0) + Number(s["rec_tgt"] ?? 0) + (pos === "QB" ? Number(s["pass_att"] ?? 0) / 4 : 0);
  // Role evidence: how much of his NFL team's recent touches at his position he
  // actually carries. A back whose committee split while he was out still owns
  // the job, so he should not be priced like a goal-line specialist.
  const recentTouch = new Map<string, number>();
  for (const { p } of people) {
    const pos = normalizeGroup(p.position);
    recentTouch.set(
      p.id,
      [...(statsBy.get(p.id) ?? [])]
        .sort((a, b) => a.week - b.week)
        .slice(-4)
        .reduce((n, g) => n + touchesOf(g.s, pos), 0),
    );
  }
  const teamTouch = new Map<string, number>();
  for (const { p } of people) {
    const key = `${p.nfl_team}|${normalizeGroup(p.position)}`;
    teamTouch.set(key, (teamTouch.get(key) ?? 0) + (recentTouch.get(p.id) ?? 0));
  }

  const raw = people.map(({ teamId, p }) => {
    const pos = normalizeGroup(p.position);
    const ros = values.ros.get(p.id) ?? 0;
    const repl = levels[pos] ?? 0;
    const perWeekRepl = ctx.weeksLeft > 0 ? repl / ctx.weeksLeft : 0;
    // A game counts when he actually played: snaps, any touch, or any points.
    // Some official rows carry receptions/yards without a targets key, so a
    // breakout week must never be dropped for a missing field.
    const games = (statsBy.get(p.id) ?? []).filter((g) => Number(g.s["gp"] ?? 1) > 0 && (pos === "K" || pos === "DEF" || Number(g.s["off_snp"] ?? 0) > 0 || Number(g.s["rush_att"] ?? 0) + Number(g.s["rec_tgt"] ?? 0) + Number(g.s["rec"] ?? 0) + Number(g.s["pass_att"] ?? 0) > 0 || scoreStatLine(g.s, pos, settings.scoring) !== 0)).sort((a, b) => a.week - b.week);
    const pts = games.map((g) => scoreStatLine(g.s, pos, settings.scoring));
    const ppg = pts.length ? pts.reduce((a, b) => a + b, 0) / pts.length : null;
    const usage = games.slice(-4).map((g) => touchesOf(g.s, pos));
    const projRate = values.healthyRate.get(p.id) ?? 0;
    const priorPts = priorBy.get(p.id) ?? [];
    const priorPpg = priorPts.length >= 6 ? priorPts.reduce((a, b) => a + b, 0) / priorPts.length : null;
    const recent = pts.slice(-3);
    const t = talentRate({ proj: projRate, seasonPpg: ppg, games: pts.length, recentPpg: recent.length >= 3 ? recent.reduce((a, b) => a + b, 0) / 3 : null, priorPpg, priorGames: priorPts.length });
    const rate = t.rate;
    const miss = expectedMissedWeeks(injuryPhase(p.injury_status));
    const team = teamOf(p);
    const skill = ["QB", "RB", "WR", "TE"].includes(pos);
    const off = skill ? offenseFactor(teamPpg.get(team)?.season ?? null, leaguePpg, teamPpg.get(team)?.recent ?? null) : 1;
    const sh = skill ? shareOf(p.id, pos) : { season: null, recent: null };
    const roleTrend = roleTrendFactor(sh.season, sh.recent);
    const unit = units[team];
    const line = !skill ? 1 : lineFactor(pos === "RB" ? unit?.rb : unit?.pb);
    const pace = skill ? paceFactor(paceOf(team), leaguePace) : 1;
    const rec = pbp?.receivers?.[p.id];
    const teamOff = pbp?.offense?.[rec?.team ?? team];
    const rz = skill && pos !== "QB" && rec && teamOff ? redZoneFactor(rec.rzTargets, teamOff.rzTargets, rec.targets, teamOff.targets) : 1;
    const ctxMult = off * roleTrend * line * pace * rz;
    const share = touchShare(recentTouch.get(p.id) ?? 0, teamTouch.get(`${p.nfl_team}|${pos}`) ?? 0);
    const role = roleFactor(share);
    const sos = (w: number) => {
      const opp = oppOf.get(`${team}|${w}`);
      return opp && skill ? sosMultiplier(allowed.get(`${opp}|${pos}`), allowedAvg.get(pos) ?? 0) : 1;
    };
    const isBye = (w: number) => scheduledWeeks.has(w) && !!team && !oppOf.has(`${team}|${w}`);
    const series = contextSeries(weeks, values.healthyWeekly.get(p.id), rate, ctxMult, sos, isBye);
    const weekly = weeklyTradeValue({
      weekly: series,
      healthyRate: rate * ctxMult,
      injury: p.injury_status,
      replacement: perWeekRepl,
      starterLine: lines[pos] ?? 0,
      playoff: playoffFlags,
      bye: weeks.map(isBye),
    });
    const byWeek: Record<number, number> = {};
    weeks.forEach((w, i) => {
      byWeek[w] = i < miss || isBye(w) ? 0 : round1(series[i]! * (miss > 0 ? RETURN_UNCERTAINTY : 1));
    });
    const slate: LabSlate[] = weeks.map((w) => {
      const opp = oppOf.get(`${team}|${w}`) ?? null;
      return { week: w, opp: isBye(w) ? "BYE" : opp, rank: opp && skill ? easeRank.get(`${opp}|${pos}`) ?? null : null, playoff: playoffWeeks.includes(w) };
    });
    const ranked = slate.filter((x) => x.rank !== null);
    const sosAvg = ranked.length ? ranked.reduce((a, b) => a + b.rank!, 0) / ranked.length : null;
    const pct = (m: number) => Math.round((m - 1) * 1000) / 10;
    const sosMean = weeks.length ? weeks.reduce((a, w) => a + sos(w), 0) / weeks.length : 1;
    const factors: LabFactor[] = [
      { key: "talent", label: "Talent prior", pct: projRate > 0 ? pct(rate / Math.max(0.1, projRate)) : 0, note: priorPpg !== null ? `Last year ${round1(priorPpg)} PPG · ${Math.round(t.leeway * 100)}% leeway left` : `No full prior season · leans on projection` },
      { key: "form", label: "Recent form", pct: Math.round(t.form * 1000) / 10, note: recent.length >= 3 ? `Last 3: ${recent.map(round1).join(" · ")}` : "Under 3 games" },
      { key: "offense", label: "Offense", pct: pct(off), note: teamPpg.get(team) ? `${team} ${round1(teamPpg.get(team)!.season)} fantasy pts/gm vs ${round1(leaguePpg)} avg` : "No team data" },
      { key: "role", label: "Role trend", pct: pct(roleTrend * role), note: sh.season !== null ? `${pos === "RB" ? "Carry" : "Target"} share ${Math.round(sh.season * 100)}%${sh.recent !== null ? ` → ${Math.round(sh.recent * 100)}% last 3` : ""}` : "No usage feed" },
      { key: "line", label: pos === "RB" ? "Run blocking" : "Pass blocking", pct: pct(line), note: (pos === "RB" ? unit?.rb : unit?.pb) != null ? `Unit grade ${Math.round((pos === "RB" ? unit!.rb : unit!.pb)!)}` : "No charting yet" },
      { key: "pace", label: "Pace", pct: pct(pace), note: paceOf(team) !== null ? `${team} ${round1(paceOf(team)!)} plays/gm vs ${round1(leaguePace)} avg` : "No play-by-play yet" },
      { key: "redzone", label: "Red-zone looks", pct: pct(rz), note: rec && teamOff && teamOff.rzTargets >= 4 ? `${rec.rzTargets} of ${teamOff.rzTargets} team red-zone targets (${Math.round((rec.rzTargets / teamOff.rzTargets) * 100)}%) vs ${Math.round((rec.targets / Math.max(1, teamOff.targets)) * 100)}% of all targets` : "Not enough red-zone targets yet" },
      { key: "sos", label: "Schedule", pct: pct(sosMean), note: sosAvg !== null ? `Avg opponent rank ${Math.round(sosAvg)}/32 (1 = easiest)` : "Schedule not posted" },
    ].filter((f) => skill || f.key === "talent" || f.key === "form");
    const modelVor = weekly.total * role;
    const playoffVor = weekly.playoff * role;
    const prodVor = ppg === null || pts.length < 2 ? null : weekValue(ppg, perWeekRepl, lines[pos] ?? 0) * ctx.weeksLeft;
    const m = market.get(p.id);
    return { teamId, p, pos, ros, modelVor, playoffVor, prodVor, market: m, ppg, usage, byWeek, games: pts.length, pts, share, expected: weekly.expectedPoints, nowVor: weekly.thisWeek * role, laterVor: weekly.later * role, nowPts: series[0] ?? 0, t, factors, slate, sosAvg, priorPpg };
  });
  // One-QB leagues: only one QB starts, so his gross-point surplus overstates
  // what he's worth in a trade. Apply the shared QB trade curve to every
  // signal (model, production, market) — markets often price QBs superflex-style.
  const superflex = settings.slots.some((s) => s.slot === "SUPERFLEX" && s.count > 0);
  const qbRank = new Map(raw.filter((r) => r.pos === "QB").sort((a, b) => b.modelVor - a.modelVor).map((r, i) => [r.p.id, i + 1]));
  // Kickers and defenses are streamed week to week, so the waiver wire nearly
  // matches what you'd trade for — keep their surplus small.
  const qbMult = (r: (typeof raw)[number]) => (r.pos === "QB" ? qbTradeMultiplier(qbRank.get(r.p.id) ?? 99, superflex) : streamerMultiplier(r.pos));
  for (const r of raw) {
    const m = qbMult(r);
    r.modelVor *= m;
    r.playoffVor *= m;
    r.nowVor *= m;
    r.laterVor *= m;
    if (r.prodVor !== null) r.prodVor *= m;
  }
  // Handcuffs: a backup carries part of the starter ahead of him on the same
  // NFL team, because he inherits the job if the starter goes down. Running
  // backs carry the most. Capped below a marginal starter (trade-scale).
  const insuranceOf = new Map<string, number>();
  {
    const units = new Map<string, (typeof raw)[number][]>();
    for (const r of raw) {
      if (!["QB", "RB", "WR", "TE"].includes(r.pos) || !r.p.nfl_team) continue;
      const key = `${teamOf(r.p)}|${r.pos}`;
      (units.get(key) ?? units.set(key, []).get(key)!).push(r);
    }
    for (const list of units.values()) {
      // Healthy role decides the order, so an injured starter keeps his place in line.
      list.sort((x, y) => y.t.rate - x.t.rate);
      const lead = list[0];
      if (!lead) continue;
      const leadOut = ["out", "ir", "doubtful"].includes(injuryPhase(lead.p.injury_status));
      const line = lines[lead.pos] ?? 0;
      const repl = ctx.weeksLeft > 0 ? (levels[lead.pos] ?? 0) / ctx.weeksLeft : 0;
      const cap = Math.max(0, line - repl) * ctx.weeksLeft * 0.75;
      list.forEach((r, i) => {
        if (i === 0) return;
        const ins = insuranceValue(r.pos, i + 1, lead.modelVor, leadOut, cap);
        if (ins > 0) {
          insuranceOf.set(r.p.id, ins);
          r.modelVor += ins;
        }
      });
    }
  }
  // Dynasty leagues: age and long-term outlook reshape every player's value.
  const dynastyMult = new Map<string, number>();
  const dynastyValue = new Map<string, number>();
  {
    const { isDynastyLeague, nflDynastyMultipliers } = await import("./dynasty-rank.server");
    if (await isDynastyLeague(leagueId).catch(() => false)) {
      const mult = await nflDynastyMultipliers(superflex).catch(() => new Map<string, number>());
      for (const [id, m] of mult) dynastyMult.set(id, m);
      // Dynasty leagues: players are valued on the same long-term scale as draft picks
      // (dynasty value, superflex-aware). Mixing this-season value with pick value made
      // two 1sts look worth three times a starting QB.
      const { isSuperflexSlots } = await import("./league-settings");
      const sf = isSuperflexSlots(settings.slots);
      const vals = await (await import("./dynasty.server")).dynastyValueMap().catch(() => null);
      for (const [id, v] of vals ?? []) {
        const x = sf ? v.sf : v.value;
        if (x > 0) dynastyValue.set(id, dynastyTradeValue(x));
      }
    }
  }
  const maxVor = Math.max(1, ...raw.map((r) => r.modelVor));
  const maxPlayoff = Math.max(1, ...raw.map((r) => r.playoffVor));

  // Schedule rank is per NFL team at the position (1–32, 1 = easiest), so every
  // player on the same offense reads the same number.
  const teamSos = new Map<string, number>();
  for (const r of raw) if (r.sosAvg !== null) teamSos.set(`${teamOf(r.p)}|${r.pos}`, r.sosAvg);
  const teamSosRank = new Map<string, number>();
  for (const pos of ["QB", "RB", "WR", "TE"]) {
    [...teamSos.entries()].filter(([k]) => k.endsWith(`|${pos}`)).sort((a, b) => a[1] - b[1]).forEach(([k], i) => teamSosRank.set(k, i + 1));
  }
  const sosRankOf = new Map(raw.map((r) => [r.p.id, teamSosRank.get(`${teamOf(r.p)}|${r.pos}`) ?? null]));
  // Model-vs-market unit scale: median ratio over players the market prices.
  const scaleRatios = raw
    .filter((r) => r.market && r.market.value > 0 && r.modelVor > 0)
    .map((r) => toTradePoints(r.modelVor, maxVor) / ((r.market!.value / marketMax) * 10000 * qbMult(r)))
    .sort((a, b) => a - b);
  const modelScale: number = scaleRatios[Math.floor(scaleRatios.length / 2)] ?? 1;
  const assets: LabAsset[] = raw.map((r) => {
    const model = toTradePoints(r.modelVor, maxVor);
    // Market: the trade-value feed when it covers him, else Sleeper's live
    // consensus rank (draft position + in-season movement) on the same curve,
    // so rookies and unlisted players still carry what the league thinks of them.
    const rank = r.p.search_rank ?? null;
    const mkt = r.market
      ? Math.round((r.market.value / marketMax) * 10000 * qbMult(r))
      : rank && rank > 0 && rank < 400 ? Math.round(rankMarket(rank) * qbMult(r)) : null;
    const prod = r.prodVor === null ? null : toTradePoints(r.prodVor, maxVor);
    const phase = injuryPhase(r.p.injury_status);
    const injuryRisk = phase === "ir" || phase === "out" ? "high" : phase === "doubtful" || phase === "questionable" ? "medium" : "low";
    // Market (FantasyCalc real trades) anchors; model + production nudge ±25%.
    // Sleeper consensus rank only guards players the trade market doesn't price.
    const own = prod === null ? model : model * 0.8 + prod * 0.2;
    const dyn = dynastyMult.get(r.p.id) ?? 1;
    const value = dynastyValue.get(r.p.id) ?? dyn * (r.market
      ? anchoredValue(own, mkt, null, modelScale)
      : anchoredValue(own / Math.max(0.01, modelScale), null, mkt));
    const disagreement = mkt === null ? 0.1 : Math.min(0.25, Math.abs(model - mkt) / Math.max(1, model + mkt));
    const vol = 0.12 + (injuryRisk === "high" ? 0.2 : injuryRisk === "medium" ? 0.08 : 0) + (r.games < 3 ? 0.08 : 0) + disagreement;
    const band = confidenceBand(value, vol);
    const modelRow = modelRows.get(r.p.id) as { pos_rank?: number; matchup_grade?: number } | undefined;
    return {
      id: r.p.id,
      kind: r.teamId ? "player" : "fa",
      teamId: r.teamId,
      name: r.p.full_name,
      position: r.pos,
      nflTeam: r.p.nfl_team ?? "",
      headshot: r.p.headshot_url,
      injury: r.p.injury_status ?? "",
      value: Math.round(value),
      low: band.low,
      high: band.high,
      playoffValue: Math.round(toTradePoints(r.playoffVor, maxPlayoff)),
      weekly: round1(r.t.rate),
      byWeek: r.byWeek,
      ppg: r.ppg === null ? null : round1(r.ppg),
      trend: usageTrend(r.usage),
      usage: r.usage.map(round1),
      modelRank: modelRow?.pos_rank ?? null,
      marketRank: r.market?.positionRank ?? null,
      signal: marketSignal(modelRow?.pos_rank ?? null, r.market?.positionRank ?? null),
      injuryRisk,
      schedule: Math.round(Number(modelRow?.matchup_grade ?? 50)),
      roleShare: r.share === null ? null : Math.round(r.share * 100) / 100,
      expectedPoints: round1(r.expected),
      nowValue: Math.round(toTradePoints(r.nowVor, maxVor)),
      rosValue: Math.round(toTradePoints(r.laterVor, maxVor)),
      nowPoints: round1(r.nowPts),
      talent: round1(r.t.rate),
      leeway: Math.round(r.t.leeway * 100) / 100,
      factors: r.factors,
      slate: r.slate,
      sosRank: sosRankOf.get(r.p.id) ?? null,
      priorPpg: r.priorPpg === null ? null : round1(r.priorPpg),
      ...gameSpread(r.pts, ctx.weeksLeft ? r.ros / ctx.weeksLeft : 0),
      recent: r.pts.slice(-5).map(round1),
      model: Math.round(model),
      market: mkt,
      production: prod === null ? null : Math.round(prod),
      insurance: insuranceOf.has(r.p.id) ? Math.round(toTradePoints(insuranceOf.get(r.p.id)!, maxVor)) : 0,
      playoffShare: r.modelVor > 0 ? Math.round((r.playoffVor / r.modelVor) * 100) / 100 : 0,
      ros: round1(r.ros),
    } satisfies LabAsset;
  });

  const standingRows = (standings?.standings ?? []) as any[];
  const teams: LabTeam[] = standingRows.map((t) => ({ id: t.id, name: t.name, wins: t.wins, losses: t.losses, ties: t.ties, pointsFor: t.pointsFor, pointsAgainst: t.pointsAgainst ?? 0, seed: t.seed, ownerUserId: t.owner_user_id ?? null }));
  const seedOf = new Map(teams.map((t) => [t.id, t.seed]));
  const nameOf = new Map(teams.map((t) => [t.id, t.name]));
  const { pickValue: futurePickValue } = await import("./dynasty");
  const teamCount = teams.length || settings.teamCount;
  // The nearest rookie draft on the board is "this year's"; later ones are discounted from it.
  const nextClass = Math.min(...((picksRes.data ?? []) as any[]).map((pk) => Number(pk.season)), 9999);
  // Dynasty leagues: the same pick values as Dynasty HQ and the Dynasty read (projected slot by the league's own order rule).
  const hqPick = new Map<string, number>();
  if (dynastyValue.size) {
    const list = await (await import("./dynasty.server")).listPickAssets(leagueId).catch(() => []);
    for (const x of list) hqPick.set(x.id, x.value);
  }
  for (const pk of (picksRes.data ?? []) as any[]) {
    const seed = seedOf.get(pk.original_team_id ?? pk.current_team_id) ?? Math.ceil(teamCount / 2);
    // Slot known: use it. Otherwise the original owner's standing guesses it
    // (best record picks last). Future seasons are discounted.
    const slotPct = pk.slot ? (pk.slot - 1) / Math.max(1, teamCount - 1) : teams.length ? 1 - (seed - 1) / Math.max(1, teamCount - 1) : null;
    const v = dynastyTradeValue(hqPick.get(pk.id) ?? futurePickValue(pk.round, slotPct, Math.max(0, Number(pk.season) - nextClass)));
    const band = confidenceBand(v, 0.3);
    assets.push({
      id: `pick:${pk.id}`, kind: "pick", teamId: pk.current_team_id, name: `${pk.season} Round ${pk.round}`,
      position: "PICK", nflTeam: nameOf.get(pk.original_team_id) ? `via ${nameOf.get(pk.original_team_id)}` : "", headshot: null, injury: "",
      value: v, low: band.low, high: band.high, playoffValue: 0, weekly: 0, byWeek: {}, ppg: null, trend: "flat", usage: [],
      roleShare: null, expectedPoints: 0,
      modelRank: null, marketRank: null, signal: null, injuryRisk: "low", schedule: 50,
    });
  }

  return {
    leagueId, leagueName: league?.name ?? "Big Balls", week: ctx.week, weeksLeft: ctx.weeksLeft,
    playoffWeeks, playoffTeams: settings.schedule.playoff_teams ?? 6, slots: settings.slots, teams,
    season: ctx.season, regularWeeks: settings.schedule.regular_season_weeks ?? 14, deadlineWeek: settings.trades.deadline_week ?? null, waiverType: settings.waivers.type, faabBudget: settings.waivers.faab_budget ?? 100,
    assets: assets.sort((a, b) => b.value - a.value),
  };
}

/** Re-grade every completed league trade with today's lab values plus points scored since. */
export async function tradeHistory(board: LabBoard) {
  const db = await admin();
  const { data: trades } = await db.from("trades").select("id, team_a_id, team_b_id, resolved_at, status").eq("league_id", board.leagueId).eq("status", "accepted").order("resolved_at", { ascending: false }).limit(25);
  const ids = (trades ?? []).map((t) => t.id);
  if (!ids.length) return [];
  const { data: items } = await db.from("trade_items").select("trade_id, from_team_id, to_team_id, player_id, label").in("trade_id", ids);
  const valueOf = new Map(board.assets.map((a) => [a.id, a]));
  const teamName = new Map(board.teams.map((t) => [t.id, t.name]));
  return (trades ?? []).map((t) => {
    const mine = (items ?? []).filter((i) => i.trade_id === t.id);
    const side = (teamId: string) => {
      const got = mine.filter((i) => i.to_team_id === teamId);
      const value = got.reduce((s, i) => s + (i.player_id ? valueOf.get(i.player_id)?.value ?? 0 : 0), 0);
      return { teamId, team: teamName.get(teamId) ?? "Team", received: got.map((i) => i.label), value };
    };
    const a = side(t.team_a_id);
    const b = side(t.team_b_id);
    const winner = Math.abs(a.value - b.value) < Math.max(a.value, b.value) * 0.05 ? null : a.value > b.value ? a.team : b.team;
    return { id: t.id, date: t.resolved_at, a, b, winner };
  });
}

/* ------------------------------ Rankings gaps ----------------------------- */

export async function rankGapReport() {
  const db = await admin();
  const { data: entries } = await db.from("ranking_board_entries").select("player_id, position, position_rank").order("overall_rank").limit(800);
  const list = (entries ?? []) as { player_id: string; position: string; position_rank: number }[];
  if (!list.length) return { rows: [] as GapRow[], week: null as number | null, accuracy: null as number | null };
  const ids = list.map((e) => e.player_id);

  const chunk = async <T,>(fn: (slice: string[]) => PromiseLike<{ data: T[] | null }>) => {
    const out: T[] = [];
    for (let i = 0; i < ids.length; i += 200) out.push(...(((await fn(ids.slice(i, i + 200))).data ?? []) as T[]));
    return out;
  };
  const { data: latest } = await db.from("weekly_player_rankings").select("week, season").order("season", { ascending: false }).order("week", { ascending: false }).limit(1).maybeSingle();
  const [players, weekly, market] = await Promise.all([
    chunk<any>((s) => db.from("nfl_players").select("id, full_name, position, nfl_team, search_rank").in("id", s)),
    latest ? chunk<any>((s) => db.from("weekly_player_rankings").select("player_id, pos_rank, espn_pos_rank").eq("season", latest.season).eq("week", latest.week).in("player_id", s)) : Promise.resolve([]),
    chunk<any>((s) => db.from("market_values").select("player_id, position_rank").in("player_id", s)),
  ]);

  // Sleeper positional rank from its overall search rank, across the whole position.
  const positions = [...new Set(list.map((e) => normalizeGroup(e.position)))];
  const sleeperRank = new Map<string, number>();
  for (const pos of positions) {
    const { data } = await db.from("nfl_players").select("id, position").eq("is_active", true).eq("is_fantasy", true).in("position", pos === "DEF" ? ["DEF", "DST"] : [pos]).not("search_rank", "is", null).order("search_rank").limit(150);
    (data ?? []).forEach((p, i) => sleeperRank.set(p.id, i + 1));
  }
  const pById = new Map(players.map((p) => [p.id, p]));
  const wById = new Map(weekly.map((w) => [w.player_id, w]));
  const mById = new Map(market.map((m) => [m.player_id, m]));

  const rows: GapRow[] = list.map((e) => {
    const p = pById.get(e.player_id);
    const w = wById.get(e.player_id);
    const model = w?.pos_rank ?? null;
    const espn = w?.espn_pos_rank ?? null;
    const sleeper = sleeperRank.get(e.player_id) ?? null;
    const mkt = mById.get(e.player_id)?.position_rank ?? null;
    const consensus = consensusRank([model, espn, sleeper, mkt]);
    return {
      playerId: e.player_id, name: p?.full_name ?? "Player", position: normalizeGroup(e.position), team: p?.nfl_team ?? "",
      yours: e.position_rank, model, sleeper, espn, market: mkt, consensus, gap: rankGap(e.position_rank, consensus),
    };
  });

  // Accuracy: your positional order vs actual points per game so far this season.
  let accuracy: number | null = null;
  if (latest && latest.week >= 4) {
    const stats = await chunk<any>((s) => db.from("player_stats").select("player_id, pts_half_ppr").eq("season", latest.season).eq("season_type", "regular").in("player_id", s));
    const ppg = new Map<string, { t: number; n: number }>();
    for (const r of stats) { const a = ppg.get(r.player_id) ?? { t: 0, n: 0 }; a.t += Number(r.pts_half_ppr ?? 0); a.n += 1; ppg.set(r.player_id, a); }
    const scores: number[] = [];
    for (const pos of positions) {
      const ranked = rows.filter((r) => r.position === pos && ppg.has(r.playerId));
      const actualOrder = [...ranked].sort((a, b) => ppg.get(b.playerId)!.t / ppg.get(b.playerId)!.n - ppg.get(a.playerId)!.t / ppg.get(a.playerId)!.n);
      const actualRank = new Map(actualOrder.map((r, i) => [r.playerId, i + 1]));
      const c = spearman(ranked.map((r) => r.yours), ranked.map((r) => actualRank.get(r.playerId)!));
      if (c !== null) scores.push(c);
    }
    accuracy = scores.length ? Math.round((scores.reduce((a, b) => a + b, 0) / scores.length) * 100) / 100 : null;
  }
  return { rows, week: latest?.week ?? null, accuracy };
}
