/**
 * Reads behind the Agent HQ's working desks (rules in agent-desks.ts). Each run* function builds its desk's
 * result and saves it as site_settings agent_report:<agent>; a failure throws so the step that called it
 * records the error. Nothing here sends, posts, trades or calls a paid API.
 */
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

  const { data: snap } = await (await db()).from("public_lab_snapshots").select("pool").eq("preset", "ppr").maybeSingle();
  const pool = (Array.isArray((snap as { pool?: unknown } | null)?.pool) ? (snap as { pool: unknown[] }).pool : []) as import("./lab").LabPlayer[];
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

/* ------------------------------------------------------------------ scheduling */

interface Desk { agent: string; every: "night" | "week"; run: () => Promise<unknown> }

/** Every working desk, in the order they get their turn. */
export const DESKS: Desk[] = [
  { agent: "pickrace", every: "night", run: () => runPickRaceAgent() },
  { agent: "rookies", every: "night", run: () => runRookieScout() },
  { agent: "rankings", every: "week", run: () => runRankingsDesk() },
  { agent: "broker", every: "week", run: () => runTradeBroker() },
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
