import { pagedQuery } from "@/lib/paged-read";
import type { LabDaily, LabDailyPlayer, LabDailySport } from "./lab-daily";

const cache = new Map<string, { at: number; data: LabDaily }>();
const TTL = 15 * 60_000;
const r1 = (n: number) => Math.round(n * 10) / 10;
const avg = (xs: number[]) => (xs.length ? r1(xs.reduce((a, b) => a + b, 0) / xs.length) : null);

function usageOf(g: { pts: number; use: number | null }[]) {
  const u = g.filter((x) => x.use !== null && x.use > 0);
  if (u.length < 3) return { use: null, rate: null };
  const last = u.slice(0, 5), before = u.slice(5);
  const totUse = u.reduce((s, x) => s + x.use!, 0);
  return {
    use: { now: avg(last.map((x) => x.use!))!, before: before.length >= 2 ? avg(before.map((x) => x.use!)) : null, series: u.slice(0, 8).reverse().map((x) => r1(x.use!)) },
    rate: totUse > 0 ? Math.round((u.reduce((s, x) => s + x.pts, 0) / totUse) * 100) / 100 : null,
  };
}

/** Lab board for basketball, baseball and hockey, built on the same player pool the leagues use. Missing values stay null. */
export async function getLabDaily(sport: LabDailySport, leagueId: string | null = null): Promise<LabDaily> {
  const cacheKey = `${sport}:${leagueId ?? ""}`;
  const hit = cache.get(cacheKey);
  if (hit && Date.now() - hit.at < TTL) return hit.data;
  const { supabaseAdmin: db } = await import("@/integrations/supabase/client.server");
  const { loadPool } = await import("./hoops.server");
  const { FANTASY_SPORTS, fantasyPoints } = await import("./fantasy-sports");
  const { readMarketRoster } = await import("./market-roster.server");
  const { nextGames } = await import("./status-extras.server");
  const { easternDayKey, shiftDate } = await import("./sports-config");
  const def = FANTASY_SPORTS[sport];
  let weights: Record<string, number> = def.defaultPoints;
  let slots: { slot: string; count: number }[] = def.defaultSlots;
  let teamCount = 12;
  let scoringFrom: { leagueId: string; name: string } | null = null;
  if (leagueId) {
    const [{ data: ls }, { data: lg }, { count }] = await Promise.all([
      db.from("league_settings").select("scoring_json, roster_slots_json").eq("league_id", leagueId).maybeSingle(),
      db.from("leagues").select("name").eq("id", leagueId).maybeSingle(),
      db.from("teams_v2").select("id", { count: "exact", head: true }).eq("league_id", leagueId),
    ]);
    const sj = ls?.scoring_json as Record<string, number> | null;
    if (sj && typeof sj === "object" && Object.keys(def.defaultPoints).some((k) => k in sj)) weights = sj;
    if (Array.isArray(ls?.roster_slots_json) && ls!.roster_slots_json.length) slots = ls!.roster_slots_json as { slot: string; count: number }[];
    if (count) teamCount = count;
    scoringFrom = { leagueId, name: lg?.name ?? "your league" };
  }

  const college = sport === "ncaaf";
  const [pool, market, games, collegeNext, appRostered] = await Promise.all([
    loadPool(db, weights, sport),
    college ? Promise.resolve(null) : readMarketRoster(sport).catch(() => null),
    college ? Promise.resolve({} as Awaited<ReturnType<typeof nextGames>>) : nextGames(sport).catch(() => ({} as Awaited<ReturnType<typeof nextGames>>)),
    college ? nextByCode(db, sport) : Promise.resolve(new Map<string, { date: string; opp: string; home: boolean }>()),
    // ESPN has no college fantasy game, so "rostered" is the share of BB Sports college leagues.
    college ? appRosteredShare(db, sport) : Promise.resolve(new Map<string, number>()),
  ]);
  const top = pool.slice(0, 450);
  const ids = top.map((p) => p.id);

  const teamIds = new Map<string, string>();
  const since = shiftDate(easternDayKey(), -45);
  const logs = new Map<string, { d: string; pts: number; use: number | null }[]>();
  for (let i = 0; i < ids.length; i += 200) {
    const chunk = ids.slice(i, i + 200);
    const [tp, lg] = await Promise.all([
      db.from("fantasy_players").select("id, team_id").eq("sport", sport).in("id", chunk),
      pagedQuery(db.from("fantasy_player_games").select("player_id, game_date, stats").eq("sport", sport).in("player_id", chunk).gte("game_date", since), 10000),
    ]);
    for (const t of tp.data ?? []) if (t.team_id) teamIds.set(String(t.id), String(t.team_id));
    for (const g of lg.data ?? []) {
      const list = logs.get(String(g.player_id)) ?? [];
      const st = (g.stats ?? {}) as Record<string, number>;
      const use = sport === "mlb" ? (typeof st["ip"] === "number" ? st["ip"] : typeof st["ab"] === "number" ? st["ab"] + (st["bb"] ?? 0) : null) : typeof st["min"] === "number" ? st["min"] : null;
      list.push({ d: String(g.game_date), pts: fantasyPoints(st, weights), use });
      logs.set(String(g.player_id), list);
    }
  }

  // Category sports show their counting categories; college (points only) shows its scoring stats.
  const statKeys = def.categories.length ? def.categories.filter((c) => !c.ratio && !c.sum).map((c) => c.key) : Object.keys(def.defaultPoints).filter((k) => !k.startsWith("team_") && k !== "win" && k !== "turnover");
  const mk = market?.players ?? {};
  const extras = await scheduleExtras(db, pool, leagueId, sport);
  const { availabilityOf, tradeValue, waiverLines, GAMES_PER_WEEK } = await import("./hoops-model");
  // Trade value per week above the waiver line. Basketball uses the per-game projection; hockey and
  // baseball use season value per team game (goalie share, pitchers' turns in the rotation).
  const perGame = (p: (typeof pool)[number]) => (sport === "nba" ? p.proj : p.value);
  const tvInput = (p: (typeof pool)[number]) => ({ id: p.id, positions: p.positions, proj: perGame(p), availability: p.availability ?? availabilityOf(p.injury) });
  const lines = waiverLines(pool.map(tvInput), teamCount, slots, def.slotEligibility, def.positions);
  const gpw = GAMES_PER_WEEK[sport] ?? 3.5;
  const players: LabDailyPlayer[] = top.map((p) => {
    const g = (logs.get(p.id) ?? []).sort((a, b) => b.d.localeCompare(a.d));
    const ng = college ? collegeNext.get(p.team ?? "") : (games as Record<string, { date: string; opp: string; home: boolean }>)[teamIds.get(p.id) ?? ""];
    const stats: Record<string, number> = {};
    for (const k of statKeys) if (typeof p.avg[k] === "number") stats[k] = Math.round(p.avg[k]! * 100) / 100;
    return {
      id: p.id,
      name: p.name,
      team: p.team ?? "",
      pos: p.positions,
      headshot: p.headshot,
      injury: p.injury ?? "",
      proj: p.proj,
      value: r1(p.value),
      rank: p.rank,
      gp: p.gp,
      season: r1(fantasyPoints(p.avg, weights)),
      last5: g.length >= 3 ? avg(g.slice(0, 5).map((x) => x.pts)) : null,
      last10: g.length >= 6 ? avg(g.slice(0, 10).map((x) => x.pts)) : null,
      recent: g.length,
      lastPlayed: g[0]?.d ?? null,
      rostered: typeof mk[p.id]?.rostered === "number" ? r1(mk[p.id]!.rostered) : college ? (appRostered.get(p.id) ?? 0) : null,
      change: typeof mk[p.id]?.change === "number" ? r1(mk[p.id]!.change as number) : null,
      next: ng ? { date: ng.date, opp: ng.opp, home: ng.home } : null,
      stats,
      ...usageOf(g),
      games7: extras?.schedule.find((t) => t.team === p.team)?.games7 ?? 0,
      games14: extras?.schedule.find((t) => t.team === p.team)?.games14 ?? 0,
      playoffGames: extras?.playoffs.byTeam[p.team ?? ""] ?? 0,
      trade: tradeValue(tvInput(p), lines, gpw),
      last10Delta: g.length >= 6 ? r1(avg(g.slice(0, 10).map((x) => x.pts))! - p.proj) : null,
      ...(sport === "nba" ? {
        posRanks: p.posRanks ?? {},
        market: p.market ? { owned: p.market.owned, started: p.market.started, adp: p.market.adp, rank: p.market.rank, posRank: p.market.posRank } : null,
        basis: p.basis ?? "none",
      } : {}),
    };
  });
  const data: LabDaily = {
    sport,
    updatedAt: new Date().toISOString(),
    positions: def.positions,
    statLabels: Object.fromEntries(statKeys.map((k) => [k, def.statLabels[k] ?? k.toUpperCase()])),
    marketSource: market?.updatedAt ? "ESPN" : college ? "BB Sports leagues" : null,
    players,
    scoringFrom,
    ...(extras ? { schedule: extras.schedule, dvp: extras.dvp, outByTeam: extras.outByTeam, today: extras.today, playoffs: extras.playoffs } : {}),
  };
  cache.set(cacheKey, { at: Date.now(), data });
  return data;
}

/** Each team's next game from the stored schedule (college: the scoreboard sync covers all FBS games). */
async function nextByCode(db: any, sport: LabDailySport) {
  const { easternDayKey, shiftDate } = await import("./sports-config");
  const today = easternDayKey();
  const { data } = await db.from("hoops_game_times").select("game_date,starts_at,home_code,away_code,state").eq("sport", sport).gte("game_date", today).lte("game_date", shiftDate(today, 9)).order("starts_at");
  const out = new Map<string, { date: string; opp: string; home: boolean }>();
  for (const g of (data ?? []) as any[]) {
    if (g.state === "post") continue;
    if (!out.has(g.home_code)) out.set(g.home_code, { date: g.starts_at, opp: g.away_code, home: true });
    if (!out.has(g.away_code)) out.set(g.away_code, { date: g.starts_at, opp: g.home_code, home: false });
  }
  return out;
}

/** Percent of this sport's BB Sports leagues rostering each player. */
async function appRosteredShare(db: any, sport: LabDailySport) {
  const { data: leagues } = await db.from("leagues").select("id").eq("sport", sport).neq("status", "archived");
  const ids = ((leagues ?? []) as { id: string }[]).map((l) => l.id);
  const out = new Map<string, number>();
  if (!ids.length) return out;
  const { data } = await pagedQuery(db.from("fantasy_rosters").select("player_id, league_id").in("league_id", ids), 20000);
  const count = new Map<string, Set<string>>();
  for (const r of (data ?? []) as { player_id: string; league_id: string }[]) (count.get(r.player_id) ?? count.set(r.player_id, new Set()).get(r.player_id)!).add(r.league_id);
  for (const [id, set] of count) out.set(id, Math.round((set.size / ids.length) * 1000) / 10);
  return out;
}

/**
 * Schedule boards for basketball, hockey and baseball: team schedules (next 14
 * days), fantasy points allowed by position group, regulars out, and games in
 * the fantasy-playoff window. Each sport uses its own position groups.
 */
async function scheduleExtras(db: any, pool: import("./hoops.server").HoopsPlayer[], leagueId: string | null, sport: LabDailySport) {
  const { easternDayKey, shiftDate } = await import("./sports-config");
  const { FANTASY_SPORTS, fantasyPoints } = await import("./fantasy-sports");
  const { dvpGroup, dvpGroups, regularOutFloor } = await import("./lab-daily");
  const W = FANTASY_SPORTS[sport].defaultPoints as Record<string, number>;
  const today = easternDayKey();
  const end = shiftDate(today, 13);
  const [{ data: games }, logs] = await Promise.all([
    db.from("hoops_game_times").select("game_date,home_code,away_code").eq("sport", sport).gte("game_date", today).lte("game_date", end),
    (async () => {
      const out: any[] = [];
      for (let from = 0; from < 40000; from += 1000) {
        const { data } = await db.from("fantasy_player_games").select("player_id,opp_code,game_date,stats").eq("sport", sport).eq("final", true).gte("game_date", shiftDate(today, -30)).range(from, from + 999);
        out.push(...(data ?? []));
        if (!data || data.length < 1000) break;
      }
      return out;
    })(),
  ]);
  const byTeam = new Map<string, { day: string; opp: string; home: boolean }[]>();
  // Doubleheaders are two games; a team's day cell shows the first opponent.
  for (const g of (games ?? []) as any[]) {
    (byTeam.get(g.home_code) ?? byTeam.set(g.home_code, []).get(g.home_code)!).push({ day: g.game_date, opp: g.away_code, home: true });
    (byTeam.get(g.away_code) ?? byTeam.set(g.away_code, []).get(g.away_code)!).push({ day: g.game_date, opp: g.home_code, home: false });
  }
  const week = shiftDate(today, 6);
  const schedule = [...byTeam.entries()].map(([team, days]) => {
    days.sort((a, b) => a.day.localeCompare(b.day));
    return { team, days, games7: days.filter((d) => d.day <= week).length, games14: days.length };
  }).sort((a, b) => b.games7 - a.games7 || a.team.localeCompare(b.team));

  // Points allowed by group over the last 30 days.
  const groupOf = new Map(pool.map((p) => [p.id, dvpGroup(p.positions, sport)]));
  const acc = new Map<string, { fp: number; games: Set<string> }>();
  for (const l of logs) {
    const g = groupOf.get(l.player_id);
    if (!g || !l.opp_code) continue;
    const k = `${l.opp_code}|${g}`;
    const a = acc.get(k) ?? acc.set(k, { fp: 0, games: new Set() }).get(k)!;
    a.fp += fantasyPoints(l.stats ?? {}, W);
    a.games.add(l.game_date);
  }
  const teams = [...new Set([...acc.keys()].map((k) => k.split("|")[0]!))];
  const dvp = teams.map((team) => ({ team, allowed: {} as Record<string, { perGame: number; rank: number; games: number }> }));
  for (const g of dvpGroups(sport).map((x) => x.key)) {
    const rows = dvp.map((d) => { const a = acc.get(`${d.team}|${g}`); return { d, per: a && a.games.size ? a.fp / a.games.size : 0, games: a?.games.size ?? 0 }; }).sort((x, y) => y.per - x.per);
    rows.forEach((r, i) => { r.d.allowed[g] = { perGame: Math.round(r.per * 10) / 10, rank: i + 1, games: r.games }; });
  }
  dvp.sort((a, b) => a.team.localeCompare(b.team));

  const { availabilityOf } = await import("./hoops-model");
  const isOut = (p: (typeof pool)[number]) => (p.availability ?? availabilityOf(p.injury)) === "out";
  const floor = regularOutFloor(sport);
  const outByTeam = [...new Set(pool.map((p) => p.team).filter(Boolean))].map((team) => {
    const out = pool.filter((p) => p.team === team && isOut(p) && p.proj >= floor).sort((a, b) => b.proj - a.proj).map((p) => ({ id: p.id, name: p.name, proj: p.proj, injury: p.injury ?? "Out" }));
    // Playing time sidelined: minutes (basketball, hockey ice time); baseball counts the regulars out.
    const minutesOut = sport === "mlb" ? out.length : pool.filter((p) => p.team === team && isOut(p)).reduce((s, p) => s + (p.avg["min"] ?? 0), 0);
    return { team: team as string, out, minutesOut: Math.round(minutesOut) };
  }).filter((t) => t.out.length).sort((a, b) => b.minutesOut - a.minutesOut || b.out.length - a.out.length);
  // Fantasy playoffs: the league's playoff weeks when a league is picked, else the
  // last three weeks of the regular season (most leagues' playoff window).
  let pFrom = "", pTo = "", label = "Last 3 weeks of the season";
  if (leagueId) {
    const [{ data: hl }, { count }] = await Promise.all([
      db.from("hoops_leagues").select("season_start, weeks, playoff_teams").eq("league_id", leagueId).maybeSingle(),
      db.from("teams_v2").select("id", { count: "exact", head: true }).eq("league_id", leagueId),
    ]);
    if (hl?.season_start) {
      const rounds = Math.max(1, Math.ceil(Math.log2(Math.max(2, Math.min(hl.playoff_teams ?? 4, count ?? 8)))));
      pFrom = shiftDate(hl.season_start, (hl.weeks as number) * 7);
      pTo = shiftDate(pFrom, rounds * 7 - 1);
      label = `Your playoffs (weeks ${(hl.weeks as number) + 1}–${(hl.weeks as number) + rounds})`;
    }
  }
  if (!pFrom) {
    const { data: lastGame } = await db.from("hoops_game_times").select("game_date").eq("sport", sport).order("game_date", { ascending: false }).limit(1).maybeSingle();
    if (lastGame?.game_date) { pTo = lastGame.game_date; pFrom = shiftDate(pTo, -20); }
  }
  const poByTeam: Record<string, number> = {};
  if (pFrom && pTo) {
    const { data: pg } = await pagedQuery(db.from("hoops_game_times").select("home_code, away_code").eq("sport", sport).gte("game_date", pFrom).lte("game_date", pTo), 3000);
    for (const g of (pg ?? []) as any[]) { poByTeam[g.home_code] = (poByTeam[g.home_code] ?? 0) + 1; poByTeam[g.away_code] = (poByTeam[g.away_code] ?? 0) + 1; }
  }
  return { schedule, dvp, outByTeam, today, playoffs: { from: pFrom || null, to: pTo || null, label, byTeam: poByTeam } };
}
