/**
 * Extra intel for the private Fantasy HQ (admin-only): NFL opponents for every
 * remaining week (incl. fantasy playoffs), defense-vs-position grades, the
 * league schedule, waiver budgets, kickoff times and player news.
 */
import type { LabBoard } from "./trade-lab";
import { canonicalTeamCode } from "./nfl-team-codes";
import type { HqExtras, NflSlot } from "./fantasy-hq";

async function admin() {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  return supabaseAdmin;
}

const espnCache = new Map<string, { at: number; games: { home: string; away: string; kickoff: string }[] }>();

/** ESPN schedule fallback for weeks our game table hasn't synced yet. */
async function espnWeek(season: number, week: number) {
  const key = `${season}:${week}`;
  const hit = espnCache.get(key);
  if (hit && Date.now() - hit.at < 6 * 3600_000) return hit.games;
  try {
    const res = await fetch(`https://site.api.espn.com/apis/site/v2/sports/football/nfl/scoreboard?seasontype=2&week=${week}&dates=${season}`, { headers: { accept: "application/json", "user-agent": "Mozilla/5.0 (compatible; BBSports/1.0)" } });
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

export async function buildHqExtras(board: LabBoard, userId: string): Promise<HqExtras> {
  const db = await admin();
  const season = board.season ?? new Date().getFullYear();
  const lastWeek = Math.max(board.week, ...board.playoffWeeks, board.regularWeeks ?? 14);
  const weeks: number[] = [];
  for (let w = board.week; w <= lastWeek; w++) weeks.push(w);

  const [{ data: games }, { data: matchups }, { data: teamRows }, { getGradeTable, scoringFor }] = await Promise.all([
    db.from("nfl_games").select("week, home_team, away_team, kickoff").eq("season", season).gte("week", board.week),
    db.from("schedule_matchups").select("week, home_team_id, away_team_id, is_playoff").eq("league_id", board.leagueId).gte("week", board.week).order("week"),
    db.from("teams_v2").select("id, owner_user_id, waiver_priority, faab_balance").eq("league_id", board.leagueId),
    import("./matchup-grade.server"),
  ]);

  // NFL opponents by team and week.
  const nfl: Record<string, Record<number, NflSlot>> = {};
  const put = (week: number, home: string, away: string, kickoff: string | null) => {
    const h = canonicalTeamCode(home), a = canonicalTeamCode(away);
    if (!h || !a) return;
    (nfl[h] ??= {})[week] = { opp: a, home: true, kickoff };
    (nfl[a] ??= {})[week] = { opp: h, home: false, kickoff };
  };
  const synced = new Set<number>();
  for (const g of games ?? []) { put(g.week, g.home_team, g.away_team, g.kickoff); synced.add(g.week); }
  const missing = weeks.filter((w) => !synced.has(w));
  const fetched = await Promise.all(missing.map((w) => espnWeek(season, w).then((gs) => ({ w, gs }))));
  for (const { w, gs } of fetched) for (const g of gs) put(w, g.home, g.away, g.kickoff);

  // Defense-vs-position grade (1 easy – 10 hard) for every opponent we might face.
  const scoring = await scoringFor(board.leagueId).catch(() => undefined);
  const table = await getGradeTable(season, scoring, board.week).catch(() => null);
  const grades: Record<string, number> = {};
  if (table) {
    const opps = new Set<string>();
    for (const t of Object.values(nfl)) for (const s of Object.values(t)) opps.add(s.opp);
    for (const opp of opps) for (const pos of ["QB", "RB", "WR", "TE", "K", "DEF"]) {
      const g = table.grade(opp, pos);
      if (g !== null) grades[`${opp}:${pos}`] = g;
    }
  }

  const mineIds = new Set(await (await import("./team-access.server")).managedTeamIds(userId, board.leagueId));
  const mine = (teamRows ?? []).find((t) => mineIds.has(t.id));
  const myIds = board.assets.filter((a) => a.teamId === mine?.id && a.kind === "player").map((a) => a.id);
  const { data: news } = myIds.length
    ? await db.from("news_items").select("headline, url, published_at, player_ids, severity").overlaps("player_ids", myIds).order("published_at", { ascending: false }).limit(20)
    : { data: [] as never[] };

  const [usage, env] = await Promise.all([hqUsage(board, season).catch(() => undefined), hqEnv(season, board.week).catch(() => undefined)]);

  return {
    ...(usage ? { usage } : {}),
    ...(env ? { env } : {}),
    myTeamId: mine?.id ?? board.teams[0]?.id ?? null,
    weeks,
    nfl,
    grades,
    schedule: (matchups ?? []).map((m) => ({ week: m.week, home: m.home_team_id, away: m.away_team_id, playoff: Boolean(m.is_playoff) })),
    waiver: Object.fromEntries((teamRows ?? []).map((t) => [t.id, { priority: t.waiver_priority ?? null, faab: Number(t.faab_balance ?? 0) }])),
    news: (news ?? []).map((n: any) => ({ headline: n.headline, url: n.url, at: n.published_at, playerIds: n.player_ids ?? [], severity: n.severity ?? null })),
  };
}

/** Snaps / red zone / goal line (nflverse) and ESPN start %, linked by ESPN id. */
async function hqUsage(board: LabBoard, season: number): Promise<NonNullable<HqExtras["usage"]>> {
  const db = await admin();
  const ids = board.assets.filter((a) => a.kind === "player").map((a) => a.id);
  const espn = new Map<string, string>();
  for (let i = 0; i < ids.length; i += 200) {
    const { data } = await db.from("nfl_players").select("id, espn_id").in("id", ids.slice(i, i + 200));
    for (const r of data ?? []) if (r.espn_id) espn.set(r.id, String(r.espn_id));
  }
  const [{ readUsageExtra }, { readMarketRoster }] = await Promise.all([import("./lab-usage-extra.server"), import("./market-roster.server")]);
  const [extra, market] = await Promise.all([readUsageExtra(season).catch(() => ({}) as Record<string, never>), readMarketRoster("nfl").catch(() => null)]);
  let last = 0;
  for (const e of Object.values(extra)) for (const w of Object.keys(e.snap)) last = Math.max(last, Number(w));
  const sum = (m: Record<string, number>) => Object.values(m).reduce((a, b) => a + b, 0);
  const out: NonNullable<HqExtras["usage"]> = {};
  for (const [id, e] of espn) {
    const x = extra[e], m = market?.players[e];
    if (!x && !m) continue;
    out[id] = {
      snap: x?.snap[String(last)] ?? null,
      rz: x ? sum(x.rz) : 0, rzLast: x?.rz[String(last)] ?? 0,
      gl: x ? sum(x.gl) : 0, glLast: x?.gl[String(last)] ?? 0,
      started: typeof m?.started === "number" ? m.started : null,
      rostered: m ? m.rostered : null,
    };
  }
  return out;
}

/** Implied totals, spreads and weather for this week; stored rows first, public fallbacks otherwise. */
async function hqEnv(season: number, week: number): Promise<NonNullable<HqExtras["env"]>> {
  const db = await admin();
  const n = (v: unknown) => (v === null || v === undefined || v === "" || !Number.isFinite(Number(v)) ? null : Number(v));
  const [{ data: o }, { data: w }] = await Promise.all([
    db.from("game_odds").select("home_team, away_team, total, spread_home, implied_home, implied_away").eq("season", season).eq("week", week),
    db.from("game_weather").select("home_team, wind_mph, precip_pct, is_dome").eq("season", season).eq("week", week),
  ]);
  let odds = (o ?? []).map((r) => ({ home: canonicalTeamCode(r.home_team) ?? r.home_team, away: canonicalTeamCode(r.away_team) ?? r.away_team, total: n(r.total), spreadHome: n(r.spread_home), impliedHome: n(r.implied_home), impliedAway: n(r.implied_away) }));
  let wx = (w ?? []).map((r) => ({ home: canonicalTeamCode(r.home_team) ?? r.home_team, windMph: n(r.wind_mph), precipPct: n(r.precip_pct), dome: Boolean(r.is_dome) }));
  if (!odds.length || !wx.length) {
    const fb = await (await import("./lab-intel.server")).scoreboardFallback(season, week);
    if (!odds.length) odds = fb.odds;
    if (!wx.length) wx = fb.weather;
  }
  const out: NonNullable<HqExtras["env"]> = {};
  const wxBy = new Map(wx.map((x) => [x.home, x]));
  for (const g of odds) {
    const x = wxBy.get(g.home);
    const base = { total: g.total, windMph: x?.windMph ?? null, precipPct: x?.precipPct ?? null, dome: x?.dome ?? false };
    out[g.home] = { ...base, implied: g.impliedHome, spread: g.spreadHome };
    out[g.away] = { ...base, implied: g.impliedAway, spread: g.spreadHome === null ? null : -g.spreadHome };
  }
  for (const x of wx) if (!out[x.home]) out[x.home] = { implied: null, spread: null, total: null, windMph: x.windMph, precipPct: x.precipPct, dome: x.dome };
  return out;
}
