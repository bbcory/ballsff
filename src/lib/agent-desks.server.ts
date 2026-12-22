/**
 * Reads behind the Agent HQ's working desks (rules in agent-desks.ts). Each run* function builds its desk's
 * result and saves it as site_settings agent_report:<agent>; a failure throws so the step that called it
 * records the error. Nothing here sends, posts, trades or calls a paid API.
 */
import { gameDayStartAt } from "./busy-window";
import type { AgentReport } from "./agent-hq";

const HOUR = 3_600_000;
const DAY = 24 * HOUR;

async function db() {
  return (await import("@/integrations/supabase/client.server")).supabaseAdmin;
}

async function readSetting<T>(key: string): Promise<T | null> {
  const { data } = await (await db()).from("site_settings").select("value").eq("key", key).maybeSingle();
  return (data?.value as T | undefined) ?? null;
}

export async function writeSetting(key: string, value: unknown): Promise<void> {
  const { error } = await (await db()).from("site_settings").upsert({ key, value: value as never, updated_at: new Date().toISOString() });
  if (error) throw new Error(error.message);
}

const saveReport = (agent: string, report: AgentReport) => writeSetting(`agent_report:${agent}`, report);

/** The site admin's accounts: the desks that work for "you" work for these. */
export async function adminIds(): Promise<string[]> {
  const { data } = await (await db()).from("user_roles").select("user_id").eq("role", "admin");
  return ((data ?? []) as Array<{ user_id: string }>).map((r) => r.user_id);
}

/** The admin's football dynasty teams (league id, name, team id), newest league first. */
export async function adminDynastyTeams(): Promise<Array<{ leagueId: string; leagueName: string; teamId: string; teamName: string }>> {
  const s = await db();
  const ids = await adminIds();
  if (!ids.length) return [];
  const { data: teams } = await s.from("teams_v2").select("id, name, league_id, owner_user_id").in("owner_user_id", ids).limit(50);
  const leagueIds = [...new Set(((teams ?? []) as Array<{ league_id: string }>).map((t) => t.league_id))];
  if (!leagueIds.length) return [];
  const { data: leagues } = await s.from("leagues").select("id, name, sport, league_format, status, created_at").in("id", leagueIds);
  const { isDynastyFormat } = await import("./dynasty");
  const ok = new Map(((leagues ?? []) as Array<{ id: string; name: string; sport: string | null; league_format: string | null; status: string | null; created_at: string }>)
    .filter((l) => (l.sport ?? "nfl") === "nfl" && isDynastyFormat(l.league_format ?? "") && l.status !== "complete")
    .map((l) => [l.id, l]));
  return ((teams ?? []) as Array<{ id: string; name: string; league_id: string }>)
    .filter((t) => ok.has(t.league_id))
    .map((t) => ({ leagueId: t.league_id, leagueName: ok.get(t.league_id)!.name, teamId: t.id, teamName: t.name }))
    .sort((a, b) => (ok.get(b.leagueId)!.created_at ?? "").localeCompare(ok.get(a.leagueId)!.created_at ?? ""));
}

/* ------------------------------------------------------------------ Rankings Desk */

const SNAP_KEY = "rankings_desk_snapshot";

export async function runRankingsDesk(now = Date.now()): Promise<number> {
  const { rankingsDesk } = await import("./agent-desks");
  const { readWeeklyRankings, upcomingNflWeek } = await import("./weekly-rankings.server");
  const target = await upcomingNflWeek().catch(() => null);
  const boards: import("./agent-desks").RankBoard[] = [];

  const weekly = await readWeeklyRankings(null).catch(() => null);
  boards.push({ key: "weekly", label: `Week ${weekly?.week ?? target?.week ?? ""} rankings`.trim(), rows: (weekly?.players ?? []).slice(0, 150).map((p) => ({ id: p.player_id, name: p.full_name, pos: p.position, team: p.nfl_team || null, rank: p.overall_rank })) });

  const { pool } = await labSnapshot();
  const { rosRanks } = await import("./lab-boards");
  boards.push({ key: "ros", label: "Rest-of-season rankings (redraft)", rows: rosRanks(pool).slice(0, 150).map(({ player, rank }) => ({ id: String(player.id), name: player.name, pos: player.pos, team: player.team ?? null, rank })) });

  const { nflDynastyBoard } = await import("./dynasty-rank.server");
  for (const [key, label, superflex] of [["dyn_sf", "Dynasty rankings (superflex)", true], ["dyn_1qb", "Dynasty rankings (1QB)", false]] as const) {
    const rows = await nflDynastyBoard({ superflex }).catch(() => []);
    boards.push({ key, label, rows: rows.slice(0, 150).map((r) => ({ id: r.id, name: r.name, pos: r.position, team: r.team, rank: r.dynastyRank })) });
  }

  const season = weekly?.season ?? target?.season ?? new Date(now).getFullYear();
  const week = weekly?.week ?? target?.week ?? 0;
  const prev = await readSetting<import("./agent-desks").RankSnapshot>(SNAP_KEY);
  const { report, snapshot } = rankingsDesk(boards, prev, season, week, new Date(now).toISOString());
  await saveReport("rankings", report);
  // Keep last week's snapshot until a new week's is taken, so movers always compare week to week.
  if (!prev || prev.season !== season || prev.week !== week) await writeSetting(SNAP_KEY, snapshot);
  return boards.filter((b) => b.rows.length).length;
}

/* ------------------------------------------------------------------ Trade Broker */

export async function runTradeBroker(now = Date.now()): Promise<number> {
  const { tradeBroker, brokerReport } = await import("./agent-desks");
  const mine = (await adminDynastyTeams()).slice(0, 1);
  if (!mine.length) {
    await saveReport("broker", { at: new Date(now).toISOString(), line: "You don't manage a football dynasty team", stats: [] });
    return 0;
  }
  const { leagueId, leagueName, teamId } = mine[0]!;
  const dyn = await import("./dynasty.server");
  const { pickLabel } = await import("./dynasty");
  const s = await db();
  const [profiles, picks, values, roster] = await Promise.all([
    dyn.teamAssetProfiles(leagueId),
    dyn.listPickAssets(leagueId),
    dyn.dynastyValueMap(),
    s.from("roster_spots").select("team_id, player_id").eq("league_id", leagueId).limit(1000),
  ]);
  const { isSuperflexSlots } = await import("./league-settings");
  const settings = await (await import("./engine.server")).getLeagueSettings(leagueId);
  const sf = isSuperflexSlots(settings.slots);
  const names = new Map(profiles.map((p) => [p.teamId, p.name]));
  const teams: import("./agent-desks").BrokerTeam[] = profiles.map((p) => ({
    teamId: p.teamId,
    name: p.name,
    window: p.window,
    open: p.open,
    players: ((roster.data ?? []) as Array<{ team_id: string; player_id: string }>).filter((r) => r.team_id === p.teamId).flatMap((r) => {
      const v = values.get(r.player_id);
      return v ? [{ id: r.player_id, name: v.name ?? "Player", pos: v.position ?? "", age: v.age, value: sf ? v.sf : v.value, kind: "player" as const }] : [];
    }),
    picks: picks.filter((k) => k.currentTeamId === p.teamId && !k.used).map((k) => ({
      id: k.id, name: "", pos: "", age: null, value: k.value, kind: "pick" as const, round: k.round,
      label: `${pickLabel({ season: k.season, round: k.round, slot: k.slot ?? k.projectedSlot ?? null })}${k.originalTeamId !== p.teamId ? ` (from ${names.get(k.originalTeamId) ?? "another team"})` : ""}`,
    })),
  }));
  const me = teams.find((t) => t.teamId === teamId);
  if (!me) throw new Error("your team was not found in the league");
  const offers = tradeBroker(me, teams);
  await saveReport("broker", brokerReport(me, leagueId, leagueName, offers, new Date(now).toISOString()));
  return offers.length;
}

/* ------------------------------------------------------------------ Pick Race Agent */

export async function runPickRaceAgent(now = Date.now()): Promise<boolean> {
  const { pickRaceReport } = await import("./agent-desks");
  const mine = await adminDynastyTeams();
  const at = new Date(now).toISOString();
  for (const t of mine) {
    const race = await (await import("./dynasty.server")).pickRace(t.leagueId, { viewerAdmin: true }).catch(() => null);
    if (!race || !("enabled" in race) || !race.enabled) continue;
    const r = race as unknown as { race: import("./agent-desks").RaceSeat[]; playoff: import("./agent-desks").RaceSeat[]; basis?: string; building?: boolean };
    const rows = [...(r.race ?? []), ...(r.playoff ?? [])];
    await saveReport("pickrace", pickRaceReport([t.teamId], t.leagueName, rows, r.basis ?? "the league's rule", Boolean(r.building), at));
    return true;
  }
  await saveReport("pickrace", { at, line: mine.length ? "No race running right now (it runs during the regular season)" : "You don't manage a football dynasty team", stats: [] });
  return false;
}

/* ------------------------------------------------------------------ Rookie Scout */

export async function runRookieScout(now = Date.now()): Promise<number> {
  const { rookieScout } = await import("./agent-desks");
  const [{ prospectStock }, { prospectWeek }, { latestGame, statLine }] = await Promise.all([import("./prospect-tools.server"), import("./prospect-week.server"), import("./prospect-week")]);
  const [stock, week] = await Promise.all([prospectStock("nfl"), prospectWeek()]);
  const logs = new Map(week.logs);
  const lines: import("./agent-desks").ScoutLine[] = [];
  for (const p of week.prospects) {
    if ((p.rank ?? 999) > 60) continue;
    const log = logs.get(p.id);
    const g = log ? latestGame(log.rows) : null;
    if (!g || now - Date.parse(g.date) > 8 * DAY) continue;
    lines.push({ name: p.name, pos: p.pos, school: p.school, rank: p.rank, date: g.date, opponent: g.opponent, result: g.result, stats: statLine(log!.labels, g.values, 4) });
  }
  const top = (m: { to: number }) => m.to <= 100;
  const report = rookieScout(stock.year, stock.week.risers.filter(top), stock.week.fallers.filter(top), lines, new Date(now).toISOString());
  await saveReport("rookies", report);
  return lines.length;
}

/* ------------------------------------------------------------------ Lab snapshot (shared) */

async function labSnapshot(): Promise<{ pool: import("./lab").LabPlayer[]; intel: import("./lab-boards").LabIntel | null }> {
  const { data } = await (await db()).from("public_lab_snapshots").select("pool, intel").eq("preset", "ppr").maybeSingle();
  // The snapshot's pool is { players: [...], week, rules… } (as discord-auto.server and content-calendar.server read it).
  const row = data as { pool?: { players?: unknown } | null; intel?: unknown } | null;
  const players = row?.pool && Array.isArray(row.pool.players) ? row.pool.players : [];
  return { pool: players as import("./lab").LabPlayer[], intel: (row?.intel ?? null) as import("./lab-boards").LabIntel | null };
}

/* ------------------------------------------------------------------ Projection Grader */

export async function runProjectionGrader(now = Date.now()): Promise<number> {
  const { projectionGrade } = await import("./agent-desks");
  const acc = await import("./projection-accuracy.server");
  const { currentWeek } = await import("./lineup.server");
  const { season } = await currentWeek();
  // Grade the newest finished weeks (this also re-pulls ESPN's numbers for the comparison).
  await acc.runAccuracyComparison(season);
  const sum = await acc.readAccuracy(season);
  const weeks = sum.weeks.map((w) => ({ week: w.week, partial: w.partial, rows: w.rows.map((r) => ({ source: r.source, label: acc.SOURCE_LABEL[r.source], mae: r.mae, hit: r.hitRate3, bias: r.avgBias, sample: r.sampleSize })) }));
  await saveReport("projgrade", projectionGrade(weeks, new Date(now).toISOString()));
  return weeks.length;
}

/* ------------------------------------------------------------------ Depth Chart Keeper */

export async function runDepthKeeper(now = Date.now()): Promise<number> {
  const { depthReport } = await import("./agent-desks");
  const { teamDepthCharts, depthMovers, depthLine } = await import("./lab-depth");
  const { pool, intel } = await labSnapshot();
  if (!pool.length || !intel) throw new Error("the Lab snapshot is empty");
  const charts = teamDepthCharts(pool, intel);
  const moves = depthMovers(charts).map((r) => ({ team: r.p.team, pos: r.pos, name: r.p.name, label: r.label, moved: r.moved, line: depthLine(r), fillIn: r.fillIn }));
  await saveReport("depth", depthReport(moves, charts.length, new Date(now).toISOString()));
  return moves.length;
}

/* ------------------------------------------------------------------ Stream Producer */

export async function runStreamProducer(now = Date.now()): Promise<number> {
  const { runSheet, closeCalls } = await import("./agent-desks");
  const { waiverRisers, tradeTargets } = await import("./lab-boards");
  const { pool, intel } = await labSnapshot();
  if (!pool.length) throw new Error("the Lab snapshot is empty");
  const sheet = (p: import("./lab").LabPlayer, note = ""): import("./agent-desks").SheetPlayer => ({ id: String(p.id), name: p.name, pos: p.pos, team: p.team, proj: p.week, opp: p.opp, note });
  const healthy = pool.filter((p) => p.week > 0 && !/^(out|ir|doubt)/i.test(p.injury ?? ""));
  const ranks = new Map<string, number>();
  for (const pos of ["QB", "RB", "WR", "TE"]) healthy.filter((p) => p.pos === pos).sort((a, b) => b.week - a.week).forEach((p, i) => ranks.set(String(p.id), i + 1));
  const calls = closeCalls(healthy.map((p) => sheet(p, p.matchup != null ? `matchup grade ${p.matchup}/10` : "")), ranks);
  const free = intel ? pool.filter((p) => (intel.rostered?.[p.id] ?? 0) < 40) : [];
  const adds = waiverRisers(free, intel).slice(0, 5).map((m) => sheet(m.player, `${m.kind} went from ${m.before} to ${m.now} a game`));
  const tt = tradeTargets(pool, intel);
  const week = intel?.week ?? 0;
  await saveReport("stream", runSheet(week, calls, adds, tt.buy.slice(0, 3).map((x) => sheet(x.player, x.why)), tt.sell.slice(0, 3).map((x) => sheet(x.player, x.why)), new Date(now).toISOString()));
  return calls.length + adds.length;
}

/* ------------------------------------------------------------------ Recap Writer */

export async function runRecapWriter(now = Date.now()): Promise<number> {
  const { leagueRecap } = await import("./agent-desks");
  const s = await db();
  const ids = await adminIds();
  const { data: mine } = await s.from("league_members").select("league_id").in("user_id", ids).eq("status", "active").limit(50);
  const leagueIds = [...new Set(((mine ?? []) as Array<{ league_id: string }>).map((m) => m.league_id))];
  const { data: leagues } = leagueIds.length ? await s.from("leagues").select("id, name, sport, status, league_format").in("id", leagueIds) : { data: [] };
  const lineup = await import("./lineup.server");
  const { week: nowWeek } = await lineup.currentWeek();
  const week = nowWeek - 1;
  const packs: NonNullable<AgentReport["packs"]> = [];
  for (const lg of ((leagues ?? []) as Array<{ id: string; name: string; sport: string | null; status: string | null; league_format: string | null }>).filter((l) => (l.sport ?? "nfl") === "nfl" && l.status === "in_season" && l.league_format !== "playoff")) {
    const [teams, games, scores] = await Promise.all([
      s.from("teams_v2").select("id, name").eq("league_id", lg.id),
      s.from("schedule_matchups").select("home_team_id, away_team_id").eq("league_id", lg.id).eq("week", week),
      s.from("team_week_scores").select("team_id, actual").eq("league_id", lg.id).eq("week", week),
    ]);
    const name = new Map(((teams.data ?? []) as Array<{ id: string; name: string }>).map((t) => [t.id, t.name]));
    const pts = new Map(((scores.data ?? []) as Array<{ team_id: string; actual: number }>).map((r) => [r.team_id, Number(r.actual) || 0]));
    const recapGames = ((games.data ?? []) as Array<{ home_team_id: string; away_team_id: string }>).filter((g) => g.home_team_id && g.away_team_id).map((g) => ({ home: name.get(g.home_team_id) ?? "Team", away: name.get(g.away_team_id) ?? "Team", homePts: pts.get(g.home_team_id) ?? 0, awayPts: pts.get(g.away_team_id) ?? 0 }));
    const standings = await lineup.getStandings(lg.id).then((r) => ((r as unknown as { standings?: Array<{ name: string; wins: number; losses: number; ties: number }> }).standings ?? (Array.isArray(r) ? r : [])) as Array<{ name: string; wins: number; losses: number; ties: number }>).catch(() => []);
    const text = leagueRecap(lg.name, week, recapGames, standings);
    if (text) packs.push({ key: `recap:${lg.id}:${week}`, title: `${lg.name} week ${week} recap`, text });
  }
  await saveReport("recap", { at: new Date(now).toISOString(), line: packs.length ? `${plural(packs.length, "recap")} ready for week ${week}` : `No finished week ${week} games in your leagues`, stats: [{ label: "Recaps", value: String(packs.length) }], packs });
  return packs.length;
}

const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

/* ------------------------------------------------------------------ Playoff Planner */

export async function runPlayoffPlanner(now = Date.now()): Promise<number> {
  const { playoffPlan } = await import("./agent-desks");
  const pl = await import("./playoff-league.server");
  const s = await db();
  const { week } = await (await import("./lineup.server")).currentWeek();
  const enabled = await pl.playoffLeaguesEnabled().catch(() => false);
  const at = new Date(now).toISOString();
  if (week < 15 || week > 18) {
    await saveReport("playoffs", playoffPlan(enabled, week, [], at));
    return 0;
  }
  const admin = (await adminIds())[0];
  const { data: leagues } = await s.from("leagues").select("id, name, league_format, sport, status").eq("sport", "nfl").eq("status", "in_season").limit(100);
  const prev = await readSetting<{ reminded?: string[] }>("agent_playoff_reminders");
  const reminded = new Set(prev?.reminded ?? []);
  const seats: import("./agent-desks").PlayoffSeat[] = [];
  for (const lg of ((leagues ?? []) as Array<{ id: string; name: string; league_format: string | null }>).filter((l) => l.league_format !== "playoff")) {
    if (!admin) break;
    const st = await pl.playoffLeagueStatus(admin, lg.id, true).catch(() => null);
    if (!st || st.kind !== "parent") continue;
    const members = (st.child?.members.length ?? 0) + st.waitingOn.length;
    seats.push({ leagueId: lg.id, name: lg.name, started: Boolean(st.child), joined: st.child?.members.length ?? 0, members, draft: st.child?.draft ?? null, windowOpen: st.windowOpen, reminded: reminded.has(lg.id) });
    // Once the start window opens, each league's commissioners get one reminder (feed + push per their settings).
    if (enabled && st.windowOpen && !st.child && !reminded.has(lg.id)) {
      const { data: com } = await s.from("league_members").select("user_id, role").eq("league_id", lg.id).eq("status", "active").in("role", ["commissioner", "commish", "co_commissioner"]);
      const to = ((com ?? []) as Array<{ user_id: string }>).map((c) => c.user_id);
      if (to.length) {
        const { notify } = await import("./notify.server");
        await notify(to, "league_announcements", { title: "Start your Playoff League", body: `${lg.name}: the NFL playoffs are set. Start a Playoff League so everyone can draft playoff players.`, path: `/?league=${lg.id}` }).catch(() => undefined);
        reminded.add(lg.id);
      }
    }
  }
  await writeSetting("agent_playoff_reminders", { reminded: [...reminded] });
  await saveReport("playoffs", playoffPlan(enabled, week, seats, at));
  return seats.length;
}

/* ------------------------------------------------------------------ Manager Watch */

/** Football leagues the admin commissions, in season, except the ESPN-linked league (its lineups come from ESPN). */
async function commishLeagues(): Promise<Array<{ id: string; name: string }>> {
  const s = await db();
  const ids = await adminIds();
  if (!ids.length) return [];
  const { data: mem } = await s.from("league_members").select("league_id, role").in("user_id", ids).eq("status", "active").in("role", ["commissioner", "commish", "co_commissioner"]);
  const leagueIds = [...new Set(((mem ?? []) as Array<{ league_id: string }>).map((m) => m.league_id))];
  if (!leagueIds.length) return [];
  const { data: leagues } = await s.from("leagues").select("id, name, sport, status, league_format").in("id", leagueIds);
  const espn = await (await import("./admin-trade-lab.server")).bigBallsLeagueId().catch(() => null);
  return ((leagues ?? []) as Array<{ id: string; name: string; sport: string | null; status: string | null; league_format: string | null }>)
    .filter((l) => (l.sport ?? "nfl") === "nfl" && l.status === "in_season" && l.league_format !== "playoff" && l.id !== espn)
    .map((l) => ({ id: l.id, name: l.name }));
}

export async function runManagerWatch(now = Date.now()): Promise<number> {
  const { managerWatch } = await import("./agent-desks");
  const s = await db();
  const admins = new Set(await adminIds());
  const rows: import("./agent-desks").ManagerSeen[] = [];
  for (const lg of await commishLeagues()) {
    const since = new Date(now - 60 * DAY).toISOString();
    const [teams, lineups, moves] = await Promise.all([
      s.from("teams_v2").select("id, name, owner_user_id").eq("league_id", lg.id),
      s.from("lineups").select("edited_by, edited_at").eq("league_id", lg.id).gte("edited_at", since).limit(1000),
      s.from("league_transactions").select("created_by, created_at").eq("league_id", lg.id).gte("created_at", since).limit(1000),
    ]);
    const owners = ((teams.data ?? []) as Array<{ id: string; name: string; owner_user_id: string | null }>).filter((t) => t.owner_user_id && !admins.has(t.owner_user_id));
    if (!owners.length) continue;
    const latest = (list: Array<{ who: string | null; at: string | null }>, uid: string) => list.filter((x) => x.who === uid && x.at).map((x) => x.at!).sort().pop() ?? null;
    const lu = ((lineups.data ?? []) as Array<{ edited_by: string | null; edited_at: string | null }>).map((x) => ({ who: x.edited_by, at: x.edited_at }));
    const mv = ((moves.data ?? []) as Array<{ created_by: string | null; created_at: string | null }>).map((x) => ({ who: x.created_by, at: x.created_at }));
    const { data: prof } = await s.from("profiles").select("user_id, display_name, username, last_seen_at").in("user_id", owners.map((o) => o.owner_user_id!));
    const pBy = new Map(((prof ?? []) as Array<{ user_id: string; display_name: string | null; username: string | null; last_seen_at: string | null }>).map((p) => [p.user_id, p]));
    for (const o of owners) {
      const p = pBy.get(o.owner_user_id!);
      rows.push({ league: lg.name, leagueId: lg.id, team: o.name, manager: p?.display_name || p?.username || "Manager", userId: o.owner_user_id!, lastLineup: latest(lu, o.owner_user_id!), lastMove: latest(mv, o.owner_user_id!), lastSeen: p?.last_seen_at ?? null });
    }
  }
  const report = managerWatch(rows, now);
  await saveReport("activity", report);
  return report.flags?.length ?? 0;
}

/* ------------------------------------------------------------------ Orphan Manager */

export async function runOrphanManager(now = Date.now()): Promise<number> {
  const s = await db();
  const actor = (await adminIds())[0];
  const at = new Date(now).toISOString();
  if (!actor) return 0;
  const { data: leagues } = await s.from("leagues").select("id, name, league_format").eq("sport", "nfl").eq("status", "in_season").limit(100);
  const lines: string[] = [];
  let teams = 0, moved = 0;
  for (const lg of ((leagues ?? []) as Array<{ id: string; name: string; league_format: string | null }>).filter((l) => l.league_format !== "playoff")) {
    const { data: open } = await s.from("teams_v2").select("id").eq("league_id", lg.id).is("owner_user_id", null);
    const ids = ((open ?? []) as Array<{ id: string }>).map((t) => t.id);
    if (!ids.length) continue;
    teams += ids.length;
    const r = await (await import("./lineup-commish.server")).setBestLineups(lg.id, { teamIds: ids }, actor).catch((e: unknown) => ({ week: 0, results: [{ teamId: "", name: lg.name, changed: 0, gain: 0, error: e instanceof Error ? e.message : "failed" }] }));
    for (const x of r.results) {
      moved += x.changed;
      lines.push(`${lg.name}, ${x.name}: ${x.error ? `not changed (${x.error})` : x.changed ? `${plural(x.changed, "spot")} changed, +${x.gain} projected` : "already the best lineup"}`);
    }
  }
  await saveReport("orphan", {
    at,
    line: teams ? `${plural(teams, "open team")} checked, ${plural(moved, "lineup spot")} changed` : "No open teams in any in-season league",
    stats: [{ label: "Open teams", value: String(teams) }, { label: "Spots changed", value: String(moved) }],
    packs: lines.length ? [{ key: `run:${at.slice(0, 13)}`, title: "What it changed", text: lines.join("\n") }] : [],
  });
  return moved;
}

/* ------------------------------------------------------------------ Post Desk */

export async function runPostDesk(now = Date.now()): Promise<number> {
  const { postDesk } = await import("./agent-desks");
  const s = await db();
  const done = ["posted", "skipped", "failed"];
  // Clear: planned posts whose time passed more than 6 hours ago without going out (never posted ones only).
  const cut = new Date(now - 6 * HOUR).toISOString();
  const stale: string[] = [];
  for (let page = 0; page < 10; page += 1) {
    const { data, error } = await s.from("content_calendar").select("id").lt("post_at", cut).is("posted_at", null).not("status", "in", `(${done.join(",")})`).order("post_at").range(page * 1000, page * 1000 + 999);
    if (error) throw new Error(error.message);
    stale.push(...((data ?? []) as Array<{ id: string }>).map((r) => r.id));
    if ((data ?? []).length < 1000) break;
  }
  for (let i = 0; i < stale.length; i += 200) {
    const { error } = await s.from("content_calendar").update({ status: "skipped", notes: "Skipped by Post Desk: its time passed without it going out", updated_at: new Date(now).toISOString() } as never).in("id", stale.slice(i, i + 200));
    if (error) throw new Error(error.message);
  }
  // Today (Eastern): what waits for approval and what is already approved.
  const day = new Intl.DateTimeFormat("en-CA", { timeZone: "America/New_York" }).format(new Date(now));
  const { data: today } = await s.from("content_calendar").select("platform, status, post_at, title, caption").eq("day", day).is("posted_at", null).limit(200);
  const rows = (today ?? []) as Array<{ platform: string | null; status: string | null; post_at: string | null; title: string | null; caption: string | null }>;
  const waiting = rows.filter((r) => (r.status === "ready" || r.status === "planned") && r.post_at && Date.parse(r.post_at) > now).map((r) => ({ platform: r.platform ?? "x", at: r.post_at!, title: (r.title || r.caption || "Post").split("\n")[0]!.slice(0, 80) })).sort((a, b) => a.at.localeCompare(b.at));
  const approved = rows.filter((r) => r.status === "approved").length;
  await saveReport("posts", postDesk({ skipped: stale.length, waiting, approved, failed: 0 }, new Date(now).toISOString()));
  return stale.length;
}

/* ------------------------------------------------------------------ Welcome Agent */

export async function runWelcomeAgent(now = Date.now()): Promise<number> {
  const { welcomeReport, needsNudge } = await import("./agent-desks");
  const s = await db();
  const since = new Date(now - 7 * DAY).toISOString();
  const { data: prof } = await s.from("profiles").select("user_id, display_name, username, created_at").gte("created_at", since).order("created_at", { ascending: false }).limit(200);
  const people = (prof ?? []) as Array<{ user_id: string; display_name: string | null; username: string | null; created_at: string }>;
  const ids = people.map((p) => p.user_id);
  const [mem, packs] = ids.length ? await Promise.all([
    s.from("league_members").select("user_id").in("user_id", ids).eq("status", "active").limit(2000),
    s.from("pack_opens").select("user_id").in("user_id", ids).limit(2000),
  ]) : [{ data: [] }, { data: [] }];
  const count = (rows: unknown, id: string) => ((rows ?? []) as Array<{ user_id: string }>).filter((r) => r.user_id === id).length;
  const prev = await readSetting<{ nudged?: Record<string, string> }>("agent_welcome");
  const nudged = { ...(prev?.nudged ?? {}) };
  const members = people.map((p) => ({ userId: p.user_id, name: p.display_name || p.username || "New member", joinedAt: p.created_at, leagues: count(mem.data, p.user_id), packs: count(packs.data, p.user_id), nudged: Boolean(nudged[p.user_id]) }));
  let sent = 0;
  const { notify } = await import("./notify.server");
  for (const m of members.filter((x) => needsNudge(x, now)).slice(0, 10)) {
    await notify([m.userId], "league_announcements", { title: "Welcome to BB Sports", body: "Join a league or start your own, and open your free pack. It takes a minute.", path: "/start" }).catch(() => undefined);
    nudged[m.userId] = new Date(now).toISOString();
    m.nudged = true;
    sent += 1;
  }
  // Forget nudges older than 30 days.
  for (const [id, at] of Object.entries(nudged)) if (now - Date.parse(at) > 30 * DAY) delete nudged[id];
  await writeSetting("agent_welcome", { nudged });
  await saveReport("welcome", welcomeReport(members, sent, now));
  return sent;
}

/* ------------------------------------------------------------------ Ratings Asker */

export async function runRatingsCheck(now = Date.now()): Promise<number> {
  const { ratingsReport } = await import("./agent-desks");
  let store: { count: number; avg: number } | null = null;
  try {
    const res = await fetch("https://itunes.apple.com/lookup?id=6812089479&country=us", { signal: AbortSignal.timeout(10_000) });
    const json = (await res.json()) as { results?: Array<{ userRatingCount?: number; averageUserRating?: number }> };
    const r = json.results?.[0];
    if (r) store = { count: Number(r.userRatingCount ?? 0), avg: Number(r.averageUserRating ?? 0) };
  } catch { /* the report says it couldn't read the count */ }
  const prev = await readSetting<{ count?: number; asked?: Array<string> }>("agent_ratings");
  const asked = (prev?.asked ?? []).filter((at) => now - Date.parse(at) < 7 * DAY);
  await saveReport("ratings", ratingsReport(store, typeof prev?.count === "number" ? prev.count : null, asked.length, new Date(now).toISOString()));
  if (store) await writeSetting("agent_ratings", { count: store.count, asked });
  return store?.count ?? 0;
}

/** A member was asked to rate the app (called by the app when the prompt shows). Counts only, no names. */
export async function noteRatingAsk(now = Date.now()): Promise<void> {
  const prev = await readSetting<{ count?: number; asked?: string[] }>("agent_ratings");
  const asked = [...(prev?.asked ?? []).filter((at) => now - Date.parse(at) < 7 * DAY), new Date(now).toISOString()].slice(-500);
  await writeSetting("agent_ratings", { ...(prev ?? {}), asked });
}

/* ------------------------------------------------------------------ What's New Writer (Patch Notes) */

export async function runWhatsNewWriter(now = Date.now()): Promise<boolean> {
  const { noteBullets } = await import("./agent-desks");
  const { RECENT_HIGHLIGHTS: allHighlights, visibleHighlights } = await import("./whats-new");
  const { ballerShown } = await import("./baller.server");
  const { readRebuildPublic } = await import("./rebuild-flag.server");
  const s = await db();
  // Same filter as Discord and posts: no Big Baller lines while he's off, no Rebuild lines before launch.
  const RECENT_HIGHLIGHTS = visibleHighlights(
    allHighlights,
    await ballerShown(s as never).catch(() => false),
    (await readRebuildPublic().catch(() => ({ enabled: false }))).enabled,
  );
  const { data: notes } = await s.from("app_updates").select("id, bullets, status, published_at, created_at").order("created_at", { ascending: false }).limit(30);
  const list = (notes ?? []) as Array<{ id: string; bullets: string[] | null; status: string; published_at: string | null; created_at: string }>;
  const lastPub = list.filter((n) => n.status === "published" && n.published_at).map((n) => n.published_at!).sort().pop() ?? null;
  const prev = await readSetting<{ draftId?: string }>("agent_whatsnew");
  const draftOpen = prev?.draftId ? list.some((n) => n.id === prev.draftId && n.status === "draft") : false;
  const bullets = noteBullets(RECENT_HIGHLIGHTS, list.filter((n) => n.status === "published").map((n) => n.bullets ?? []));
  const stale = !lastPub || now - Date.parse(lastPub) > 7 * DAY;
  let made = false;
  if (stale && !draftOpen && bullets.length) {
    const admin = (await adminIds())[0] ?? null;
    const { data, error } = await s.from("app_updates").insert({ title: "What's new", bullets, status: "draft", created_by: admin } as never).select("id").maybeSingle();
    if (error) throw new Error(error.message);
    await writeSetting("agent_whatsnew", { draftId: (data as { id?: string } | null)?.id ?? null, at: new Date(now).toISOString() });
    made = true;
  }
  const link = { label: "What's New editor", to: "/admin/whats-new" };
  await saveReport("notes", {
    at: new Date(now).toISOString(),
    line: made ? `Wrote a What's New draft with ${plural(bullets.length, "line")}: read it and publish` : draftOpen ? "A What's New draft is waiting for you to publish" : bullets.length ? "Last note is recent; next draft next week" : "Nothing new waiting for a note",
    stats: [{ label: "Lines waiting", value: String(bullets.length) }],
    flags: made || draftOpen ? [{ key: `draft:${prev?.draftId ?? "new"}`, title: "What's New draft ready to publish", body: "Open the editor, read it, tap Publish.", link }] : [],
  });
  return made;
}

/* ------------------------------------------------------------------ Support Desk (Feedback Desk) */

export async function runSupportDesk(now = Date.now()): Promise<number> {
  const { supportDesk } = await import("./agent-desks");
  const s = await db();
  const [{ data: open }, { count: fb }] = await Promise.all([
    s.from("support_requests").select("id, kind, message, contact, username, created_at").eq("status", "open").order("created_at").limit(50),
    s.from("feedback_submissions").select("id", { count: "exact", head: true }).eq("status", "new"),
  ]);
  const items = ((open ?? []) as Array<{ id: string; kind: string | null; message: string | null; contact: string | null; username: string | null; created_at: string }>).map((r) => ({ id: r.id, kind: r.kind ?? "", message: r.message ?? "", contact: r.contact, username: r.username, at: r.created_at }));
  await saveReport("feedback", supportDesk(items, fb ?? 0, now));
  return items.length;
}

/* ------------------------------------------------------------------ Injury Desk: game-day posts */

export async function runInjuryPosts(now = Date.now()): Promise<number> {
  const { injuryPosts } = await import("./agent-desks");
  const news = await readSetting<{ ids?: Record<string, { code: string; at: string; headline: string }> }>("news_injury_status");
  const recent = Object.entries(news?.ids ?? {}).filter(([, v]) => /^(OUT|IR)$/i.test(v.code) && now - Date.parse(v.at) < 6 * HOUR);
  const { pool, intel } = recent.length ? await labSnapshot() : { pool: [], intel: null };
  const byId = new Map(pool.map((p) => [String(p.id), p]));
  const { handcuffBoard } = await import("./lab-boards");
  const cuffs = recent.length ? handcuffBoard(pool, intel) : [];
  const next = new Map(cuffs.map((c) => [String(c.starter.id), c.backup.name]));
  const items = recent.flatMap(([id, v]) => {
    const p = byId.get(id);
    return p ? [{ name: p.name, pos: p.pos, team: p.team, status: v.code.toUpperCase() === "IR" ? "IR" : "Out", headline: v.headline, rostered: intel?.rostered?.[p.id] ?? 0, next: next.get(id) ?? null }] : [];
  });
  await saveReport("injury", injuryPosts(items, new Date(now).toISOString()));
  return items.length;
}

/* ------------------------------------------------------------------ Cache Warmer: before kickoff */

export async function runKickoffWarmup(now = Date.now()): Promise<number> {
  const started = Date.now();
  const { refreshCopies } = await import("./fantasy-prebuild.server");
  const r = await refreshCopies({ group: "nfl", budgetMs: 30_000 }).catch(() => null);
  await (await import("./automation.server")).warmValueBoards().catch(() => null);
  const built = Number((r as { rebuilt?: number } | null)?.rebuilt ?? 0);
  await saveReport("cache", { at: new Date(now).toISOString(), line: `Warmed fantasy screens before kickoff (${Math.round((Date.now() - started) / 1000)} s)`, stats: [{ label: "Copies rebuilt", value: String(built) }] });
  return built;
}

/* ------------------------------------------------------------------ scheduling */

interface Desk { agent: string; every: "night" | "week" | "gameday" | "often"; run: () => Promise<unknown> }

/** Every working desk, in the order they get their turn. */
export const DESKS: Desk[] = [
  { agent: "pickrace", every: "night", run: () => runPickRaceAgent() },
  { agent: "rookies", every: "night", run: () => runRookieScout() },
  { agent: "rankings", every: "week", run: () => runRankingsDesk() },
  { agent: "broker", every: "week", run: () => runTradeBroker() },
  { agent: "projgrade", every: "week", run: () => runProjectionGrader() },
  { agent: "depth", every: "week", run: () => runDepthKeeper() },
  { agent: "stream", every: "week", run: () => runStreamProducer() },
  { agent: "recap", every: "week", run: () => runRecapWriter() },
  { agent: "playoffs", every: "night", run: () => runPlayoffPlanner() },
  { agent: "activity", every: "night", run: () => runManagerWatch() },
  { agent: "posts", every: "night", run: () => runPostDesk() },
  { agent: "welcome", every: "night", run: () => runWelcomeAgent() },
  { agent: "ratings", every: "night", run: () => runRatingsCheck() },
  { agent: "feedback", every: "night", run: () => runSupportDesk() },
  { agent: "notes", every: "week", run: () => runWhatsNewWriter() },
  { agent: "orphan", every: "gameday", run: () => runOrphanManager() },
  { agent: "cache", every: "gameday", run: () => runKickoffWarmup() },
  { agent: "injury", every: "often", run: () => runInjuryPosts() },
];

/** Eastern weekday (0 = Sunday) and hour. */
export function etClock(now: number): { day: number; hour: number } {
  const parts = new Intl.DateTimeFormat("en-US", { timeZone: "America/New_York", weekday: "short", hour: "numeric", hour12: false }).formatToParts(new Date(now));
  const day = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].indexOf(parts.find((p) => p.type === "weekday")?.value ?? "Sun");
  return { day, hour: Number(parts.find((p) => p.type === "hour")?.value ?? 0) % 24 };
}

/**
 * Is a desk due? Never run = due now. Nightly desks: once a day, in the early morning (3–10 AM Eastern),
 * after last night's games and before you wake up. Weekly desks: once a week, from Tuesday 7 AM Eastern
 * (after the Tuesday rollover and touch-up rebuild the week's boards and values).
 */
export function deskDue(every: Desk["every"], lastAt: string | null, now: number): boolean {
  const last = lastAt ? Date.parse(lastAt) : NaN;
  if (!Number.isFinite(last)) return true;
  const { day, hour } = etClock(now);
  if (every === "night") return now - last > 20 * HOUR && hour >= 3 && hour < 10;
  // Before kickoff: Sunday 11 AM–12:55 PM, Thursday and Monday 7–8:10 PM Eastern, once per window.
  if (every === "gameday") {
    // Plus the daytime slates on other days (Dec 21, 2026): Thanksgiving, Black Friday, Christmas, late-season
    // and playoff Saturdays, warmed in the hour around their first window.
    const start = gameDayStartAt(now);
    const daytime = start !== null && start <= 14 && day !== 0 && hour >= start - 1 && hour < start + 1;
    const win = (day === 0 && hour >= 11 && hour < 13) || ((day === 4 || day === 1) && hour >= 19 && hour < 20) || daytime;
    return win && now - last > 3 * HOUR;
  }
  // Every 30 minutes on game days (Thu, Sun, Mon), every 2 hours otherwise.
  if (every === "often") return now - last > (day === 0 || day === 1 || day === 4 ? 30 * 60_000 : 2 * HOUR);
  // Weekly: due once the newest Tuesday 7 AM Eastern has passed since the last run.
  const sinceTue = ((day - 2 + 7) % 7) * DAY + (hour - 7) * HOUR;
  const lastTuesday = sinceTue >= 0 ? now - sinceTue : now - sinceTue - 7 * DAY;
  return last < lastTuesday - HOUR;
}

/**
 * One due desk per call (the 5-minute health check calls this), so the work spreads out instead of piling
 * into one long request. A desk that fails leaves a report saying so (and waits for its next window).
 */
export async function runDueDesk(now = Date.now()): Promise<string> {
  const s = await db();
  const { data } = await s.from("site_settings").select("key, value").in("key", DESKS.map((d) => `agent_report:${d.agent}`));
  const lastOf = new Map(((data ?? []) as Array<{ key: string; value: { at?: string } | null }>).map((r) => [r.key.slice("agent_report:".length), r.value?.at ?? null]));
  const desk = DESKS.find((d) => deskDue(d.every, lastOf.get(d.agent) ?? null, now));
  if (!desk) return "nothing due";
  try {
    await desk.run();
    return `ran ${desk.agent}`;
  } catch (e) {
    const why = e instanceof Error ? e.message.slice(0, 160) : "failed";
    await saveReport(desk.agent, { at: new Date(now).toISOString(), line: `Couldn't finish: ${why}`, stats: [], flags: [{ key: `failed:${new Date(now).toISOString().slice(0, 10)}`, title: "This desk couldn't finish its run", body: why }] });
    return `failed ${desk.agent}`;
  }
}
