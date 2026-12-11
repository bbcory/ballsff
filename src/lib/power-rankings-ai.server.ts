/**
 * Weekly power rankings, every sport.
 *
 * ORDER: computed by the model in power-score.ts — expected weekly score
 * going forward (season scoring + recent form + projected best lineup, with
 * only real starters' injuries counted), the luck-adjusted record, the
 * outlook from here (record plus the remaining schedule) and recent form.
 * The writer can't move anyone.
 *
 * NOTES: Claude (Sonnet) writes one note per team from structured facts —
 * luck, schedule so far and ahead, lineup losses, last result — each team
 * given its own story angle. Every note is checked (numbers must come from
 * the facts, no bench injuries, no AI phrasing, no repeated openings); bad
 * notes get one rewrite, then a plain factual fallback. Without the Claude key
 * (or over the monthly cap) the Lovable AI gateway writes instead.
 * Saved into the same power-ranking tables the commissioner edits.
 */
import { luckLabel, ordinal, powerScores, rankOf, scheduleMetrics, type PowerComponent, type PowerInput, type PowerScore, type ScheduleRow } from "./power-score";
import { assignAngles, checkAll, checkIntro, fallbackNote, type NoteFacts } from "./power-notes";
import { simulateOdds, teamModels, type OddsTeam } from "./playoff-odds";

async function admin() {
  return (await import("@/integrations/supabase/client.server")).supabaseAdmin;
}

const CLAUDE_MODEL = "claude-sonnet-5-5";
const GATEWAY_MODEL = "openai/gpt-6-astra";

/** Ranking rows point at the league's ranking-team list; create/refresh it from the league's teams. */
export async function ensureRankingTeams(leagueId: string) {
  const db = await admin();
  const [{ data: v2 }, { data: legacy }] = await Promise.all([
    db.from("teams_v2").select("id, name, abbr, draft_slot").eq("league_id", leagueId).order("draft_slot"),
    db.from("teams").select("id, sort_order, name").eq("league_id", leagueId),
  ]);
  const bySlot = new Map((legacy ?? []).map((t) => [t.sort_order, t]));
  const map = new Map<string, string>();
  for (const t of v2 ?? []) {
    const slot = t.draft_slot ?? 0;
    const have = bySlot.get(slot);
    if (have) {
      if (have.name !== t.name) await db.from("teams").update({ name: t.name }).eq("id", have.id);
      map.set(t.id, have.id);
    } else {
      const { data } = await db
        .from("teams")
        .insert({ league_id: leagueId, name: t.name, abbrev: (t.abbr ?? t.name).slice(0, 4).toUpperCase(), sort_order: slot } as never)
        .select("id")
        .single();
      if (data) map.set(t.id, data.id);
    }
  }
  return map;
}

/** One team's raw inputs before the shared model runs. */
interface BaseTeam {
  id: string;
  name: string;
  wins: number;
  losses: number;
  ties: number;
  standing: number;
  /** Roto leagues: share of the most roto points possible, used as win %. */
  rotoPct?: number | undefined;
  recordText: string;
  pointsFor: number;
  strength: number;
  /** What the model ranks on: the whole roster's rest-of-season lineup strength plus a little bench upside. */
  model?: number | undefined;
  core: string[];
  lossesText: string[];
  ignore: string[];
  /** Roster story material for the writer (football). */
  extra?: Pick<NoteFacts, "roster" | "thisWeek" | "moves" | "dynasty"> | undefined;
}

export type RankInput = PowerInput & {
  facts: Record<string, unknown>;
  base: BaseTeam;
  sched: ScheduleRow;
  weekly: number[];
};

const r1 = (n: number) => Math.round(n * 10) / 10;
const avg = (xs: number[]) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : 0);

/** Current win/loss streak from finished weeks, e.g. "W5". */
function streakOf(id: string, games: { week: number; a: string; b: string }[], scoreOf: (t: string, w: number) => number, last: number) {
  const res: string[] = [];
  for (let w = 1; w <= last; w++) {
    const g = games.find((x) => x.week === w && (x.a === id || x.b === id));
    if (!g) continue;
    const me = scoreOf(id, w), op = scoreOf(g.a === id ? g.b : g.a, w);
    if (!(me > 0) && !(op > 0)) continue;
    res.push(me > op ? "W" : me < op ? "L" : "T");
  }
  if (!res.length) return undefined;
  const kind = res[res.length - 1]!;
  let n = 0;
  for (let k = res.length - 1; k >= 0 && res[k] === kind; k--) n++;
  return `${kind}${n}`;
}

/**
 * Shared model step for every sport: expected weekly score (the playoff
 * simulator's team model), luck and schedule numbers, and the projected final
 * record from a short simulation (it prices in the remaining schedule).
 */
function finish(opts: {
  base: BaseTeam[];
  games: { week: number; a: string; b: string }[];
  scoreOf: (team: string, week: number) => number;
  last: number;
  week: number;
  regularWeeks: number;
  fieldSize: number;
  roto: boolean;
  /** League median game and points wildcards (standings-rules.ts). */
  median?: boolean;
  wildcards?: number;
}) {
  const { base, games, scoreOf, last, week, regularWeeks, fieldSize, roto, median, wildcards } = opts;
  const finished = Math.min(last, week - 1);
  const oddsTeams: OddsTeam[] = base.map((b) => {
    const weekly = new Map<number, number>();
    for (let w = 1; w <= finished; w++) { const v = scoreOf(b.id, w); if (v > 0) weekly.set(w, v); }
    return { id: b.id, name: b.name, weekly, strength: b.model ?? b.strength };
  });
  const { models, leagueAvg } = teamModels(oddsTeams, finished + 1);
  const sched = scheduleMetrics({ ids: base.map((b) => b.id), games, scoreOf, ratingOf: (id) => models.get(id) ?? leagueAvg, last, week, regularWeeks });
  const proj = new Map<string, number>();
  if (!roto && games.length && week <= regularWeeks) {
    const sim = simulateOdds({ teams: oddsTeams, games, currentWeek: finished + 1, regularWeeks, fieldSize, sims: 3000, seed: 20261111, median: Boolean(median), wildcards: wildcards ?? 0 });
    for (const t of sim.teams) proj.set(t.id, t.projWins + t.projLosses > 0 ? t.projWins / (t.projWins + t.projLosses) : 0.5);
  }
  const inputs: RankInput[] = base.map((b) => {
    const s = sched.get(b.id)!;
    const weekly = Array.from({ length: Math.max(0, last) }, (_, i) => scoreOf(b.id, i + 1)).filter((x) => x > 0);
    const played = b.wins + b.losses + b.ties;
    const winPct = b.rotoPct ?? (played ? (b.wins + b.ties * 0.5) / played : 0.5);
    return {
      id: b.id,
      winPct,
      strength: b.strength,
      ppg: avg(weekly),
      recent: avg(weekly.slice(-3)),
      rating: models.get(b.id) ?? leagueAvg,
      allPlay: roto ? undefined : s.allPlay,
      projWinPct: proj.get(b.id) ?? (roto ? winPct : undefined),
      facts: { team: b.name },
      base: b,
      sched: s,
      weekly,
    };
  });
  return { inputs, leagueAvg };
}

/**
 * Roster material so the notes can talk about the team, not just the schedule: each room's
 * rank in the league, the best bench pieces, bye-week crunches, this week's projected
 * matchup (the same number the matchup screen shows), moves from the last 8 days and,
 * in dynasty leagues, the long-term outlook.
 */
async function rosterStories(leagueId: string, week: number, teams: import("./team-strength").RankedStrength[], regularWeeks: number) {
  const db = await admin();
  const out = new Map<string, NonNullable<BaseTeam["extra"]>>();
  const since = new Date(Date.now() - 8 * 86400_000).toISOString();
  const [board, { data: adds }, { data: trades }, dyn] = await Promise.all([
    week <= regularWeeks ? import("./lineup.server").then((m) => m.getScoreboard(leagueId, week)).catch(() => null) : Promise.resolve(null),
    db.from("league_transactions").select("team_id, kind, detail, created_at").eq("league_id", leagueId).eq("kind", "add").gte("created_at", since).limit(80),
    db.from("league_trades").select("id, from_team_id, to_team_id, resolved_at, league_trade_items(player_id, to_team_id, pick_id)").eq("league_id", leagueId).in("status", ["executed", "accepted"]).gte("resolved_at", since).limit(20),
    import("./dynasty-outlook.server").then((m) => m.dynastyRankingsIfDynasty(leagueId)).catch(() => null),
  ]);
  const ids = new Set<string>();
  for (const a of adds ?? []) { const d = (a.detail ?? {}) as { addPlayerId?: string; dropPlayerId?: string }; if (d.addPlayerId) ids.add(d.addPlayerId); if (d.dropPlayerId) ids.add(d.dropPlayerId); }
  for (const t of trades ?? []) for (const it of (t.league_trade_items ?? []) as { player_id: string | null }[]) if (it.player_id) ids.add(it.player_id);
  const { data: named } = ids.size ? await db.from("nfl_players").select("id, full_name, position").in("id", [...ids]) : { data: [] as { id: string; full_name: string; position: string }[] };
  const nm = new Map((named ?? []).map((p) => [p.id, `${p.full_name} (${p.position})`]));
  const n = teams.length;
  const roomRank = (g: string, v: number) => 1 + teams.filter((t) => (t.byGroup[g] ?? 0) > v).length;
  const games = (board?.games ?? []) as { home: { id: string; name: string; projected: number }; away: { id: string; name: string; projected: number } }[];
  const dynBy = new Map((dyn?.teams ?? []).map((t) => [t.teamId, t]));
  for (const t of teams) {
    const rooms = (["QB", "RB", "WR", "TE"] as const).map((g) => ({ room: g, rank: roomRank(g, t.byGroup[g] ?? 0) }));
    const sorted = [...rooms].sort((a, b) => a.rank - b.rank);
    const g = games.find((x) => x.home.id === t.team_id || x.away.id === t.team_id);
    const me = g ? (g.home.id === t.team_id ? g.home : g.away) : null;
    const op = g ? (g.home.id === t.team_id ? g.away : g.home) : null;
    const moves: string[] = [];
    for (const a of adds ?? []) {
      if (a.team_id !== t.team_id) continue;
      const d = (a.detail ?? {}) as { addPlayerId?: string; dropPlayerId?: string; via?: string };
      if (!d.addPlayerId || !nm.has(d.addPlayerId)) continue;
      moves.push(`added ${nm.get(d.addPlayerId)}${d.via === "waiver" ? " off waivers" : ""}${d.dropPlayerId && nm.has(d.dropPlayerId) ? `, dropped ${nm.get(d.dropPlayerId)}` : ""}`);
    }
    for (const tr of trades ?? []) {
      if (tr.from_team_id !== t.team_id && tr.to_team_id !== t.team_id) continue;
      const items = (tr.league_trade_items ?? []) as { player_id: string | null; to_team_id: string; pick_id: string | null }[];
      const got = items.filter((i) => i.to_team_id === t.team_id).map((i) => (i.player_id ? nm.get(i.player_id) : i.pick_id ? "a draft pick" : null)).filter(Boolean);
      const gave = items.filter((i) => i.to_team_id !== t.team_id).map((i) => (i.player_id ? nm.get(i.player_id) : i.pick_id ? "a draft pick" : null)).filter(Boolean);
      if (got.length || gave.length) moves.push(`traded ${gave.join(", ") || "nothing listed"} for ${got.join(", ") || "nothing listed"}`);
    }
    const d = dynBy.get(t.team_id);
    out.set(t.team_id, {
      roster: {
        bestRoom: `${sorted[0]!.room} room ranks ${sorted[0]!.rank} of ${n}`,
        weakestRoom: `${sorted.at(-1)!.room} room ranks ${sorted.at(-1)!.rank} of ${n}`,
        bench: t.bench.slice(0, 2).filter((b) => b.upside > 0 || b.perWeek >= 8).map((b) => `${b.name} (${b.position}, ${b.perWeek}/wk, ${b.label === "Stash" ? "stash who's trending up" : b.label === "Boom" ? "boom-or-bust" : "steady"})`),
        benchProfile: t.benchProfile,
        byeCrunch: t.byeCrunch.length ? t.byeCrunch.slice(0, 2) : undefined,
      },
      thisWeek: me && op && me.projected > 0 ? { projected: Math.round(me.projected * 10) / 10, opponent: op.name, opponentProjected: Math.round(op.projected * 10) / 10 } : undefined,
      moves: moves.length ? moves.slice(0, 3) : undefined,
      dynasty: d ? { futureRank: d.futureRank, window: d.window, note: "dynasty only, colour not a ranking reason" } : undefined,
    });
  }
  return out;
}

export async function gather(leagueId: string) {
  const db = await admin();
  const { data: lg } = await db.from("leagues").select("sport").eq("id", leagueId).maybeSingle();
  const sport = String(lg?.sport ?? "nfl");
  const { isDailySport } = await import("./fantasy-sports");
  if (isDailySport(sport)) return gatherDaily(leagueId, sport);
  const { getStandings, currentWeek } = await import("./lineup.server");
  const { getLeagueSettings } = await import("./engine.server");
  const [{ season, week }, settings] = await Promise.all([currentWeek(), getLeagueSettings(leagueId)]);
  // A league that started mid-season (dynasty startup drafts) has played only from its first
  // week: before that there are no results in this league, whatever the NFL week says.
  const firstWeek = Math.max(1, Number(settings.schedule.first_week ?? 1) || 1);
  const last = week - 1 >= firstWeek ? week - 1 : 0;
  const { standings } = await getStandings(leagueId);
  const [{ data: scores }, { data: games }, { data: spots }] = await Promise.all([
    db.from("team_week_scores").select("team_id, week, actual").eq("league_id", leagueId).gte("week", firstWeek).lte("week", last),
    db.from("schedule_matchups").select("week, home_team_id, away_team_id").eq("league_id", leagueId),
    db.from("roster_spots").select("team_id, player_id").eq("league_id", leagueId),
  ]);
  const ids = [...new Set((spots ?? []).map((s) => s.player_id))];
  const { data: players } = ids.length
    ? await db.from("nfl_players").select("id, full_name, position, injury_status").in("id", ids)
    : { data: [] };
  const pById = new Map((players ?? []).map((p) => [p.id, p]));
  const strength = await (await import("./team-strength.server")).computeLeagueStrength(leagueId).catch(() => null);
  const st = new Map((strength?.teams ?? []).map((t) => [t.team_id, t]));
  const extras = await rosterStories(leagueId, week, strength?.teams ?? [], settings.schedule.regular_season_weeks).catch(() => new Map<string, NonNullable<BaseTeam["extra"]>>());

  const scoreMap = new Map<string, number>();
  for (const s of scores ?? []) scoreMap.set(`${s.team_id}|${s.week}`, Number(s.actual ?? 0));
  const scoreOf = (team: string, w: number) => scoreMap.get(`${team}|${w}`) ?? 0;

  const base: BaseTeam[] = standings.map((t) => {
    const ts = st.get(t.id);
    const losses = ts?.losses ?? [];
    const lossIds = new Set(losses.map((l) => l.id));
    const ignore = (spots ?? [])
      .filter((s) => s.team_id === t.id && !lossIds.has(s.player_id))
      .map((s) => pById.get(s.player_id))
      .filter((p) => p && p.injury_status && !/^active|healthy/i.test(p.injury_status))
      .map((p) => String(p!.full_name));
    return {
      id: t.id,
      name: t.name,
      wins: t.wins,
      losses: t.losses,
      ties: t.ties,
      standing: t.seed,
      recordText: `${t.wins}-${t.losses}${t.ties ? `-${t.ties}` : ""}`,
      pointsFor: t.pointsFor,
      strength: ts?.starters ?? 0,
      model: ts ? ts.starters + 0.3 * ts.upside : 0,
      extra: extras.get(t.id),
      core: (ts?.lineup ?? []).slice().sort((a, b) => b.perWeek - a.perWeek).slice(0, 4).map((p) => `${p.name} (${p.position}, ${p.perWeek}/wk)`),
      lossesText: losses.slice(0, 2).map((l) => `${l.name} (${l.position}, ${l.status}): lineup loses about ${l.impact}/wk without him`),
      ignore,
    };
  });
  const allGames = (games ?? []).filter((g) => g.week >= firstWeek).map((g) => ({ week: g.week, a: g.home_team_id, b: g.away_team_id }));
  const regularWeeks = settings.schedule.regular_season_weeks;
  const fieldSize = settings.schedule.playoff_teams;
  const median = Boolean(settings.schedule.median_game), wildcards = Number(settings.schedule.points_wildcards ?? 0) || 0;
  const { inputs, leagueAvg } = finish({ base, games: allGames, scoreOf, last, week, regularWeeks, fieldSize, roto: false, median, wildcards });
  return { season, week, last, inputs, leagueAvg, sportWord: "football", unit: "week", perUnit: "/wk", games: allGames, scoreOf, regularWeeks, fieldSize, median, wildcards };
}

/** Daily sports (basketball, hockey, baseball…): same model from the daily engine. */
async function gatherDaily(leagueId: string, sport: string) {
  const h = await import("./hoops.server");
  const { season, week } = await h.getHoopsWeekInfo(leagueId);
  // Early in week 1 there is no finished week yet: rank off the week in progress.
  const last = week > 1 ? week - 1 : 1;
  const table = await h.getHoopsStandings(leagueId);
  const { standings } = table;
  const roto = table.format === "roto";
  const rotoMax = Math.max(1, standings.length * (table.categories?.length ?? 0));
  const boards = await Promise.all(Array.from({ length: last }, (_, i) => h.getHoopsScoreboard(leagueId, i + 1)));
  const scoreOf = (team: string, w: number) => {
    const g = boards[w - 1]?.games.find((x) => x.home.id === team || x.away.id === team);
    return g ? Number((g.home.id === team ? g.home : g.away).actual ?? 0) : 0;
  };
  const teamWeeks = await Promise.all(standings.map((t) => h.getHoopsTeamWeek(leagueId, t.id, week)));
  const word: Record<string, string> = { nba: "basketball", wnba: "basketball", ncaam: "basketball", ncaaw: "basketball", nhl: "hockey", mlb: "baseball" };
  const out = /^(out|ir|o$|inj|sus|d$|doubtful)/i;
  const base: BaseTeam[] = standings.map((t, idx) => {
    const r = "roto" in t ? (t.roto as { points: number } | undefined) : undefined;
    const slots = teamWeeks[idx]?.slots ?? [];
    const starters = slots.filter((x) => x.slot !== "BN" && x.slot !== "IR").length || 10;
    const roster = slots.flatMap((x) => (x.player ? [x.player] : [])).map((p) => ({ name: p.name, pos: p.position, injury: (p.injury || null) as string | null, perGame: r1(Number(p.projected ?? 0)) })).sort((a, b) => b.perGame - a.perGame);
    const healthy = roster.filter((p) => !out.test(p.injury ?? ""));
    const top = new Set(roster.slice(0, starters).map((p) => p.name));
    const losses = roster.filter((p) => p.injury && out.test(p.injury) && top.has(p.name));
    const lossNames = new Set(losses.map((p) => p.name));
    return {
      id: t.id,
      name: t.name,
      wins: t.wins,
      losses: t.losses,
      ties: t.ties,
      standing: idx + 1,
      rotoPct: r ? r.points / rotoMax : undefined,
      recordText: r ? `${r.points} roto points` : `${t.wins}-${t.losses}${t.ties ? `-${t.ties}` : ""}`,
      pointsFor: t.pointsFor,
      strength: healthy.slice(0, starters).reduce((n, p) => n + p.perGame, 0),
      core: healthy.slice(0, 4).map((p) => `${p.name} (${p.pos}, ${p.perGame}/game)`),
      lossesText: losses.slice(0, 2).map((p) => `${p.name} (${p.pos}, ${p.injury}): one of the lineup's top ${starters}, ${p.perGame}/game`),
      ignore: roster.filter((p) => p.injury && !lossNames.has(p.name)).map((p) => p.name),
    };
  });
  const { data: hm } = await (await admin()).from("hoops_matchups").select("week,team_a,team_b").eq("league_id", leagueId);
  const games = (hm ?? []).filter((g) => g.team_b).map((g) => ({ week: g.week, a: g.team_a, b: g.team_b! }));
  const { getLeagueSettings: dailySettings } = await import("./engine.server");
  const ds = await dailySettings(leagueId).catch(() => null);
  const { weeks: regularWeeks } = await h.getHoopsWeekInfo(leagueId);
  const fieldSize = ds?.schedule.playoff_teams ?? 6;
  const pointsLeague = table.format === "points";
  const median = pointsLeague && Boolean(ds?.schedule.median_game), wildcards = pointsLeague ? Number(ds?.schedule.points_wildcards ?? 0) || 0 : 0;
  const { inputs, leagueAvg } = finish({ base, games, scoreOf, last, week, regularWeeks, fieldSize, roto, median, wildcards });
  return { season, week, last, inputs, leagueAvg, sportWord: word[sport] ?? sport, unit: "week", perUnit: "/wk", games, scoreOf, regularWeeks, fieldSize, roto, median, wildcards };
}

type Gathered = Awaited<ReturnType<typeof gather>>;

/** Numbers the rankings page shows next to each team. */
export interface PowerStats {
  rating: number;
  ratingRank: number;
  luck: number;
  actualWins: number;
  expectedWins: number;
  sosRank: number;
  restRank: number | null;
  restGames: number;
  formRank: number;
  n: number;
}

const COMPONENT_WORDS: Record<PowerComponent, string> = { rating: "expected score", resume: "luck-adjusted record", outlook: "outlook from here", form: "recent form" };

/** Score, order and describe every team. */
function analyze(g: Gathered, prevRank: Map<string, number>) {
  const { inputs, last, week } = g;
  const roto = "roto" in g && Boolean(g.roto);
  const gp = [...inputs.map((i) => i.sched.gamesPlayed)].sort((a, b) => a - b)[Math.floor(inputs.length / 2)] ?? 0;
  const scored = powerScores(inputs, gp);
  const n = inputs.length;
  const by = new Map(inputs.map((i) => [i.id, i]));
  const rk = (f: (i: RankInput) => number, high = true) => rankOf(new Map(inputs.map((i) => [i.id, f(i)])), high);
  const ratingRank = rk((i) => i.rating ?? 0);
  const resumeRank = rk((i) => 0.6 * i.winPct + 0.4 * (i.allPlay ?? i.winPct));
  const outlookRank = rk((i) => i.projWinPct ?? i.winPct);
  const formRank = rk((i) => i.recent);
  const ppgRank = rk((i) => i.ppg);
  const projRank = rk((i) => i.strength);
  const sosRank = rk((i) => i.sched.oppPpg);
  const paRank = rk((i) => i.sched.paPerGame);
  const restRank = rk((i) => i.sched.sosRest);
  const powerRank = new Map(scored.map((s, i) => [s.id, i + 1]));
  const anyStrength = inputs.some((i) => i.strength > 0);

  const describe = (s: PowerScore, i: RankInput): string[] => {
    const text: Record<PowerComponent, string> = {
      rating: i.base.strength > 0
        ? `${ordinal(ratingRank(i.id))}-best roster for the rest of this season (the whole roster's best lineup averages ${r1(i.base.strength)}${g.perUnit} from here, bench covering byes and injuries)`
        : `${ordinal(ratingRank(i.id))}-best expected score going forward (${r1(i.rating ?? 0)}${g.perUnit})`,
      resume: roto ? `${i.base.recordText} (${ordinal(i.base.standing)})` : `${i.base.recordText} record, ${ordinal(resumeRank(i.id))} once luck is taken out`,
      outlook: i.sched.restGames ? `outlook ranks ${ordinal(outlookRank(i.id))} (record plus a ${ordinal(restRank(i.id))}-toughest remaining schedule)` : `outlook ranks ${ordinal(outlookRank(i.id))}`,
      form: `last 3 weeks rank ${ordinal(formRank(i.id))} (${r1(i.recent)}${g.perUnit})`,
    };
    // No games in this league yet: only roster strength and outlook, never record or form.
    const order = (Object.keys(s.parts) as PowerComponent[]).filter((k) => last >= 1 || k === "rating" || k === "outlook").sort((a, b) => s.parts[b] - s.parts[a]);
    const plus = order.filter((k) => s.parts[k] > 0.05).slice(0, 2).map((k) => `strength: ${text[k]}`);
    const worst = order[order.length - 1]!;
    const minus = s.parts[worst] < -0.05 ? [`holding it back: ${text[worst]}`] : [];
    const out = [...plus, ...minus];
    return out.length ? out : [`middle of the pack on every measure; ${COMPONENT_WORDS[order[0]!]} is its best`];
  };

  const facts: NoteFacts[] = scored.map((s, idx) => {
    const i = by.get(s.id)!;
    const b = i.base, sc = i.sched;
    const ws = i.weekly.map(r1);
    const lw = last >= 1 ? lastGame(g, i.id) : null;
    const nextOpp = g.games.find((x) => x.week === week && (x.a === i.id || x.b === i.id));
    const nextId = nextOpp ? (nextOpp.a === i.id ? nextOpp.b : nextOpp.a) : null;
    const prev = ws.slice(0, -1);
    return {
      key: `t${idx + 1}`,
      team: b.name,
      rank: idx + 1,
      lastRank: prevRank.get(i.id) ?? null,
      record: b.recordText,
      standing: b.standing,
      why: describe(s, i),
      streak: roto ? undefined : streakOf(i.id, g.games, g.scoreOf, last),
      lastWeek: lw,
      scoring: {
        perWeek: r1(i.ppg),
        perWeekRank: ppgRank(i.id),
        last3: r1(i.recent),
        last3Rank: formRank(i.id),
        weekly: ws.slice(-5),
        seasonHigh: ws.length >= 3 && last < week && ws.at(-1)! >= Math.max(...prev) ? true : undefined,
        seasonLow: ws.length >= 3 && last < week && ws.at(-1)! <= Math.min(...prev) ? true : undefined,
      },
      luck: {
        actualWins: sc.actualWins,
        expectedWins: r1(sc.expectedWins),
        luck: r1(sc.luck),
        label: luckLabel(sc.luck),
        allPlay: `${sc.allPlayW}-${sc.allPlayL}${sc.allPlayT ? `-${sc.allPlayT}` : ""}`,
        close: sc.closeW + sc.closeL ? `${sc.closeW}-${sc.closeL} in close games` : undefined,
      },
      schedule: {
        soFarRank: sosRank(i.id),
        oppAvg: sc.oppPpg,
        pointsAgainst: sc.paPerGame,
        pointsAgainstRank: paRank(i.id),
        oppOver: sc.oppOver,
        restRank: sc.restGames ? restRank(i.id) : undefined,
        restGames: sc.restGames || undefined,
        next: nextId ? by.get(nextId)?.base.name : undefined,
        nextRank: nextId ? powerRank.get(nextId) : undefined,
      },
      lineup: { projected: r1(i.strength), projectedRank: anyStrength ? projRank(i.id) : 0, core: b.core, losses: b.lossesText },
      ignore: b.ignore,
      ...(b.extra ?? {}),
    };
  });
  if (roto) for (const f of facts) { f.luck = { ...f.luck, luck: 0, label: "n/a (roto)" }; }
  assignAngles(facts, n);

  const stats = new Map<string, PowerStats>(scored.map((s): [string, PowerStats] => {
    const i = by.get(s.id)!;
    return [s.id, {
      rating: r1(i.rating ?? 0),
      ratingRank: ratingRank(s.id),
      luck: roto ? 0 : r1(i.sched.luck),
      actualWins: i.sched.actualWins,
      expectedWins: r1(i.sched.expectedWins),
      sosRank: sosRank(s.id),
      restRank: i.sched.restGames ? restRank(s.id) : null,
      restGames: i.sched.restGames,
      formRank: formRank(s.id),
      n,
    }];
  }));
  return { scored, facts, stats };
}

function lastGame(g: Gathered, id: string): NoteFacts["lastWeek"] {
  const gm = g.games.find((x) => x.week === g.last && (x.a === id || x.b === id));
  if (!gm) return null;
  const opp = gm.a === id ? gm.b : gm.a;
  const me = r1(g.scoreOf(id, g.last)), them = r1(g.scoreOf(opp, g.last));
  if (!(me > 0) && !(them > 0)) return null;
  const live = g.last === g.week;
  return {
    result: live ? "live" : me > them ? "W" : me < them ? "L" : "T",
    scored: me,
    allowed: them,
    opponent: g.inputs.find((i) => i.id === opp)?.base.name ?? "their opponent",
    margin: r1(Math.abs(me - them)),
  };
}

/* ------------------------------------------------------------------ writer */

const SYSTEM = `You write the weekly power rankings blurbs for a fantasy league of friends in the BB Sports app.

The ORDER IS FINAL. A model ranked the teams on this season only: the whole roster's strength for the rest of the season (the best lineup it can field each remaining week, bench covering byes and injuries, injuries counted only when they hit a real starter), the record with luck taken out, the projected finish and recent form. Your job is to explain each spot so a manager reads it and thinks "yeah, that's fair" — not to argue with it.

WRITE ABOUT THE TEAM, NOT THE SPREADSHEET. Readers know their rosters. The best notes name players and talk about how the roster is built: the room that carries it, the hole in it, a bench stash about to matter, the move they just made, the matchup this week, the streak, the luck. Numbers support a point; they are never the point.
- Schedule (so far, remaining or next opponent) appears only when it is that team's assigned angle.
- At most three notes in the whole article may quote the per-week roster number. Never call it "expected scoring"; if you use it, say what it is ("the best lineup this roster can field averages 131 a week from here").
- thisWeek.projected is the matchup screen's projection for this week only. Don't confuse it with the rest-of-season number.
- dynasty facts are colour for dynasty leagues: at most one clause, and never the reason for this season's spot.
- moves: only mention what's listed; say what the move does for the roster.

VOICE: a sharp manager in the league posting in the group chat. Casual, specific, a little edge when the spot earns it, never mean about the real people. Not a press release, not an AI. Mix short punchy sentences with longer ones.

EACH NOTE:
- 1 to 3 sentences, 15 to 45 words.
- Built around the team's assigned "angle", plus at most one supporting fact. The note must make clear WHY the team sits at this spot (the "why" list is the model's reasoning; put it in plain words, it doesn't have to be the headline).
- No two notes may make the same kind of point. If three teams in a row would all talk projections, find the player, room or move story instead.
- If the team moved (lastRank vs rank), the note should say what changed, in plain words.
- Use only facts given. Every number you write must appear in that team's facts or the league facts. Round to one decimal at most. Never invent stats, trades, news or injuries.
- Injuries: only mention players listed in lineup.losses. Never mention anyone in "ignore" — those are bench players whose injury doesn't change the lineup.
- Luck: "luck" = actual wins minus the wins its weekly scores would expect. Positive = lucky. "allPlay" is the record if it played every team every week. schedule.oppOver = how far opponents scored above (+) or below (−) their own average against this team. schedule.soFarRank 1 = toughest opponents faced; pointsAgainstRank 1 = most points allowed; restRank 1 = hardest remaining schedule.
- Don't open with the team name or "They". No two notes may open with the same two words. Vary the shape: statements, fragments, contrasts, the occasional question.
- No betting talk, odds, playoff chances, hashtags, emojis or em dashes.
- Banned: "in conclusion", "overall", "continues to", "moving forward", "solid squad", "bounce back", "step up", "one to watch", "poised", "dangerous", "potential", "statement", "testament", "on paper", "remains to be seen", "make no mistake", "look to".

GOOD:
"Still the best team in the league and it isn't close. Even the losses were by single digits, and nothing on the schedule looks scary."
"Five straight wins, but the all-play record says 38-34. Some of this run is opponents laying eggs on the right week."
"Top-three scoring, losing record. Opponents have put up 11.2 above their own average against this team, which is just cruel."
"Down two after the WR1 went to IR. The lineup loses about 6 a week without him and the bench doesn't cover it."
"The deepest WR room in the league, and it isn't close. Even the WR4 would start for half these teams."
"Grabbing Jaylen Warren off waivers fixes the RB2 spot that sank them all month. Now the tight end is the only real hole."
"Projected 141 against 138 this week. Whoever wins that one probably sits second next week."

INTRO: one plain sentence with the most interesting thing in the league this week. No "Week X is here".`;

const PUBLISH_TOOL = {
  name: "publish_rankings",
  description: "Publish the intro and one note per team.",
  input_schema: {
    type: "object",
    required: ["intro", "notes"],
    properties: {
      intro: { type: "string" },
      notes: {
        type: "array",
        items: { type: "object", required: ["key", "note"], properties: { key: { type: "string" }, note: { type: "string" } } },
      },
    },
  },
} as const;

type Written = { intro: string; notes: { key: string; note: string }[] };

function userPrompt(league: Record<string, unknown>, facts: NoteFacts[], prevNotes: string[]) {
  return [
    `League: ${JSON.stringify(league)}`,
    `Teams in final order (write one note per key):\n${facts.map((f) => JSON.stringify(f)).join("\n")}`,
    prevNotes.length ? `Last week's notes. Don't reuse their openings, phrasing or angles:\n${prevNotes.join("\n")}` : "",
    "Call publish_rankings with the intro and every team's note.",
  ].filter(Boolean).join("\n\n");
}

/** Claude (Sonnet) through the same key and monthly cap as the Big Baller. Returns null when unavailable. */
async function writeWithClaude(prompt: string, retry?: { previous: Written; problems: string }): Promise<Written | null> {
  const key = process.env["ANTHROPIC_API_KEY"];
  if (!key) return null;
  const { canSpend, recordSpend, admin: ballerDb } = await import("./baller.server");
  const { costMicros } = await import("./baller");
  const db = await ballerDb();
  if (!(await canSpend(db, "deep"))) return null;
  const messages: { role: "user" | "assistant"; content: unknown }[] = [{ role: "user", content: prompt }];
  if (retry) {
    messages.push({ role: "assistant", content: [{ type: "tool_use", id: "prev", name: PUBLISH_TOOL.name, input: retry.previous }] });
    messages.push({ role: "user", content: [{ type: "tool_result", tool_use_id: "prev", content: `These notes broke the rules. Rewrite only the flagged keys (return every note, unchanged ones as they were):\n${retry.problems}` }] });
  }
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 90_000);
  try {
    const res = await fetch("https://api.anthropic.com/v1/messages", {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-api-key": key, "anthropic-version": "2023-06-01" },
      body: JSON.stringify({
        model: CLAUDE_MODEL,
        max_tokens: 3000,
        system: [{ type: "text", text: SYSTEM, cache_control: { type: "ephemeral" } }],
        tools: [PUBLISH_TOOL],
        tool_choice: { type: "tool", name: PUBLISH_TOOL.name },
        messages,
      }),
      signal: controller.signal,
    });
    if (!res.ok) {
      console.error("[power-rankings] claude failed", res.status, (await res.text().catch(() => "")).slice(0, 300));
      return null;
    }
    const j = (await res.json()) as { usage?: Record<string, number>; content?: { type: string; name?: string; input?: Written }[] };
    await recordSpend(db, "deep", costMicros("deep", j.usage ?? {})).catch(() => {});
    const out = j.content?.find((c) => c.type === "tool_use" && c.name === PUBLISH_TOOL.name)?.input;
    return out && Array.isArray(out.notes) ? out : null;
  } catch (e) {
    console.error("[power-rankings] claude error", e);
    return null;
  } finally {
    clearTimeout(timer);
  }
}

/** Fallback writer: the Lovable AI gateway, same prompt and output shape. */
async function writeWithGateway(prompt: string, retry?: { previous: Written; problems: string }): Promise<Written | null> {
  const key = process.env["LOVABLE_API_KEY"];
  if (!key) return null;
  const input = retry
    ? `${prompt}\n\nYour previous answer:\n${JSON.stringify(retry.previous)}\n\nThese notes broke the rules. Rewrite only the flagged keys and return every note:\n${retry.problems}`
    : prompt;
  const res = await fetch("https://ai.gateway.lovable.dev/v1/responses", {
    method: "POST",
    headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      model: GATEWAY_MODEL,
      reasoning: { effort: "medium" },
      instructions: SYSTEM,
      input,
      text: {
        format: {
          type: "json_schema",
          name: "power_rankings",
          strict: true,
          schema: {
            type: "object",
            additionalProperties: false,
            required: ["intro", "notes"],
            properties: {
              intro: { type: "string" },
              notes: { type: "array", items: { type: "object", additionalProperties: false, required: ["key", "note"], properties: { key: { type: "string" }, note: { type: "string" } } } },
            },
          },
        },
      },
    }),
  }).catch(() => null);
  if (!res?.ok) return null;
  const json = (await res.json()) as { output_text?: string; output?: { content?: { type: string; text?: string }[] }[] };
  const text = json.output_text ?? json.output?.flatMap((o) => o.content ?? []).find((c) => c.type === "output_text")?.text;
  try { return text ? (JSON.parse(text) as Written) : null; } catch { return null; }
}

async function writeOnce(prompt: string, retry?: { previous: Written; problems: string }) {
  // Dec 11, 2026: no silent fallback to the Lovable AI gateway. When the Claude key is missing or over its
  // monthly cap the write-up is skipped (the rankings themselves still post) instead of spending Lovable
  // credits. Set AI_GATEWAY_FALLBACK=on in the secrets to bring the fallback back.
  const claude = await writeWithClaude(prompt, retry);
  if (claude || process.env["AI_GATEWAY_FALLBACK"] !== "on") return claude;
  return writeWithGateway(prompt, retry);
}

function introProblems(intro: string, facts: NoteFacts[], league: unknown): string[] {
  return checkIntro(intro, facts, league);
}

/**
 * Write and check the notes: one rewrite for anything that breaks the rules,
 * then a plain factual note for whatever still fails. Never throws for bad
 * writing — only when no writer is reachable at all, and even then the
 * fallback notes are used.
 */
async function writeNotes(league: Record<string, unknown>, facts: NoteFacts[], prevNotes: string[]) {
  const prompt = userPrompt(league, facts, prevNotes);
  let out = await writeOnce(prompt);
  const toMap = (w: Written | null) => new Map((w?.notes ?? []).map((x) => [String(x.key).trim(), String(x.note ?? "").trim()]));
  let notes = toMap(out);
  let problems = checkAll(notes, facts, league);
  let introBad = out ? introProblems(out.intro, facts, league) : ["missing"];
  if (out && (problems.length || introBad.length)) {
    const list = [...problems.map((p) => `${p.key}: ${p.problem}`), ...introBad.map((p) => `intro: ${p}`)].join("\n");
    const second = await writeOnce(prompt, { previous: out, problems: list });
    if (second) {
      const next = toMap(second);
      const flagged = new Set(problems.map((p) => p.key));
      for (const f of facts) if (flagged.has(f.key) && next.get(f.key)) notes.set(f.key, next.get(f.key)!);
      if (introBad.length && second.intro && !introProblems(second.intro, facts, league).length) out = { ...out, intro: second.intro };
      problems = checkAll(notes, facts, league);
      introBad = introProblems(out.intro, facts, league);
    }
  }
  const stillBad = new Set(problems.map((p) => p.key));
  for (const f of facts) if (stillBad.has(f.key)) notes.set(f.key, fallbackNote(f));
  const intro = out && !introBad.length ? out.intro.trim() : defaultIntro(facts);
  return { intro, notes, writer: out ? "ai" : "fallback" };
}

function defaultIntro(facts: NoteFacts[]) {
  const top = facts[0];
  const mover = [...facts].filter((f) => f.lastRank).sort((a, b) => Math.abs(b.lastRank! - b.rank) - Math.abs(a.lastRank! - a.rank))[0];
  if (mover && mover.lastRank && Math.abs(mover.lastRank - mover.rank) >= 2)
    return `${mover.team} made the biggest move, ${mover.lastRank > mover.rank ? "up" : "down"} to ${ordinal(mover.rank)}, while ${top?.team} holds the top spot.`;
  return `${top?.team} holds the top spot.`;
}

/* ----------------------------------------------------------- draft & publish */

/** Last posted ranks, keyed by league team id. */
async function priorRanks(leagueId: string, season: number, week: number, teamMap: Map<string, string>) {
  const db = await admin();
  const { data: prevWeek } = await db.from("power_ranking_weeks").select("id").eq("league_id", leagueId).eq("season", season).lt("week", week).order("week", { ascending: false }).limit(1).maybeSingle();
  if (!prevWeek) return { ranks: new Map<string, number>(), notes: [] as string[] };
  const { data: rows } = await db.from("power_ranking_entries").select("team_id, rank, note").eq("week_id", prevWeek.id);
  const back = new Map([...teamMap.entries()].map(([v2, legacy]) => [legacy, v2]));
  const ranks = new Map<string, number>();
  for (const r of rows ?? []) { const id = back.get(r.team_id); if (id) ranks.set(id, r.rank); }
  return { ranks, notes: (rows ?? []).map((r) => r.note ?? "").filter(Boolean) };
}

/** Build and write this week's rankings as a draft. Nothing is posted — the commissioner reviews and posts it. */
export async function draftPowerRankings(leagueId: string) {
  const db = await admin();
  const g = await gather(leagueId);
  const { season, week, last, inputs, sportWord } = g;
  if (!inputs.length) throw new Error("No teams to rank yet.");
  // The league's first week (week 1, or a mid-season startup's first week): rank on rosters.
  const preseason = last < 1;
  if (preseason && !inputs.some((i) => i.strength > 0)) throw new Error("No rosters to rank yet.");
  const teamMap = await ensureRankingTeams(leagueId);
  const prior = await priorRanks(leagueId, season, week, teamMap);
  const { scored, facts, stats } = analyze(g, prior.ranks);

  const lastScores = facts.flatMap((f) => (f.lastWeek && f.lastWeek.result !== "live" ? [{ team: f.team, scored: f.lastWeek.scored }] : []));
  const top = lastScores.sort((a, b) => b.scored - a.scored)[0];
  const league = {
    sport: sportWord,
    timing: preseason
      ? `published before Week ${week}, the league's FIRST week: no games have been played in this league yet. Rank on rosters and projections only. Never mention records, last week, past scores, streaks or trends`
      : last === week ? `Week ${week}, still in progress (scores so far)` : `published before Week ${week}, after Week ${last}`,
    teams: facts.length,
    averageScore: Math.round(g.leagueAvg * 10) / 10,
    topScoreLastWeek: top ?? null,
  };
  const { intro, notes } = await writeNotes(league, facts, prior.notes);

  const { data: existing } = await db.from("power_ranking_weeks").select("id").eq("league_id", leagueId).eq("season", season).eq("week", week).maybeSingle();
  return {
    season,
    week,
    intro,
    existingId: existing?.id ?? null,
    entries: scored
      .map((s, i) => ({ team_id: teamMap.get(s.id) ?? "", note: notes.get(facts[i]!.key) ?? "", stats: stats.get(s.id) ?? null }))
      .filter((e) => e.team_id),
  };
}

/**
 * Auto-publish this week's rankings. Skips a week the commissioner already
 * posted by hand; replaces an earlier auto-written version.
 */
export async function publishPowerRankings(leagueId: string) {
  const db = await admin();
  const d = await draftPowerRankings(leagueId);
  let weekId = d.existingId;
  if (weekId) {
    const { data: w } = await db.from("power_ranking_weeks").select("auto_generated").eq("id", weekId).maybeSingle();
    if (w && !w.auto_generated) return { skipped: "commissioner posted", week: d.week };
    await db.from("power_ranking_weeks").update({ intro: d.intro, auto_generated: true }).eq("id", weekId);
    await db.from("power_ranking_entries").delete().eq("week_id", weekId);
  } else {
    const { data, error } = await db
      .from("power_ranking_weeks")
      .insert({ league_id: leagueId, season: d.season, week: d.week, intro: d.intro, auto_generated: true })
      .select("id")
      .single();
    if (error || !data) throw new Error(error?.message ?? "Could not save rankings.");
    weekId = data.id;
  }
  const rows = d.entries.map((e, i) => ({ week_id: weekId!, team_id: e.team_id, rank: i + 1, note: e.note, stats: e.stats }));
  let { error } = await db.from("power_ranking_entries").insert(rows as never);
  // Before the stats column exists (migration 0227 not applied yet), save without it.
  if (error && /stats/i.test(error.message)) ({ error } = await db.from("power_ranking_entries").insert(rows.map(({ stats: _s, ...r }) => r)));
  if (error) throw new Error(error.message);
  return { id: weekId, week: d.week, count: rows.length };
}

/** Tuesday rollover step: every live league, every sport (knockout leagues have no matchups to rank). */
export async function publishAllFootballRankings() {
  const db = await admin();
  const { data } = await db.from("leagues").select("id, league_format").eq("is_test_league", false);
  const errors: string[] = [];
  for (const l of (data ?? []).filter((x) => x.league_format !== "knockout" && x.league_format !== "playoff")) {
    try {
      await publishPowerRankings(l.id);
    } catch (e) {
      const m = e instanceof Error ? e.message : "failed";
      if (!/No games played|no teams|not started/i.test(m)) errors.push(m);
    }
  }
  if (errors.length) throw new Error(errors.slice(0, 3).join(" · "));
}

