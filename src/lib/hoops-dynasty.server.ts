/**
 * Dynasty HQ for the daily sports (basketball, hockey, baseball, college football):
 * the same overview football returns (picks with values and projected slots, team
 * windows with buy/sell plans, offseason stage), built from the daily tables
 * (hoops_draft_picks, fantasy_rosters, hoops_leagues) and each sport's dynasty board.
 */
import type { DailySport } from "./fantasy-sports";
import type { OffseasonStage, RookieOrderRule } from "./dynasty";

/* eslint-disable @typescript-eslint/no-explicit-any */

async function admin() {
  return (await import("@/integrations/supabase/client.server")).supabaseAdmin as any;
}

/** Each sport's dynasty board: id → board value (0–100), age, name, position, team. */
export async function dailyDynastyValues(sport: DailySport) {
  const m = await import("./dynasty-rank.server");
  const rows = sport === "nba" ? await m.nbaDynastyBoard() : await m.dailyDynastyBoard(sport);
  return new Map(rows.map((r) => [String(r.id), { value: r.score, age: r.age ?? null, name: r.name, position: r.position, team: r.team ?? null, headshot: r.headshot ?? null }]));
}

/** Rookies for a sport (first-year players in the feed), with board values. */
export async function dailyRookies(sport: DailySport) {
  const db = await admin();
  const [values, { data }] = await Promise.all([
    dailyDynastyValues(sport),
    db.from("fantasy_players").select("id, full_name, positions, team_code, age, headshot_url").eq("sport", sport).eq("active", true).eq("experience", 0).limit(1000),
  ]);
  return ((data ?? []) as any[]).map((p) => ({
    id: String(p.id),
    name: p.full_name as string,
    position: Array.isArray(p.positions) ? p.positions.join("/") : "",
    team: (p.team_code as string | null) ?? null,
    age: (p.age as number | null) ?? null,
    headshot: (p.headshot_url as string | null) ?? null,
    value: values.get(String(p.id))?.value ?? 0,
  })).sort((a, b) => b.value - a.value);
}

/**
 * Season state + the rookie order for the next class, under the league's rule.
 * Mid-season it's a projection from today's standings; once the champion is
 * decided it's the real order.
 */
export async function dailyRookieOrderFor(leagueId: string) {
  const h = await import("./hoops.server");
  const b = await h.hoopsLeagueBundle(leagueId);
  const [standings, playoffs] = await Promise.all([h.getHoopsStandings(leagueId), h.getHoopsPlayoffs(leagueId)]);
  const championId = (playoffs.bracket?.champion as string | null | undefined) ?? null;
  const final = [...playoffs.games].reverse().find((g) => g.final && (g.home.id === championId || g.away.id === championId));
  const runnerUpId = final && championId ? (final.home.id === championId ? final.away.id : final.home.id) : null;
  const field = Math.min(Number(b.state.playoff_teams) || 0, b.teams.length);
  const best = standings.standings.map((s) => s.id);
  const playoffIds = playoffs.seeds.length ? playoffs.seeds.map((s) => s.teamId) : best.slice(0, field);
  const pointsFor = new Map(standings.standings.map((s) => [s.id, s.pointsFor]));
  const nextClass = Number(b.state.season) + 1;
  const { dailyRookieOrder } = await import("./hoops-dynasty");
  const manual = Array.isArray(b.dynastyJson["dailyManualOrder"]) ? (b.dynastyJson["dailyManualOrder"] as string[]) : null;
  const { order: rawOrder, note } = dailyRookieOrder({
    mode: b.dynasty.orderRule as RookieOrderRule,
    standingsBestFirst: best,
    playoffIds,
    pointsFor,
    games: playoffs.games.map((g) => ({ week: g.week, home: { id: g.home.id, points: g.home.points }, away: { id: g.away.id, points: g.away.points }, final: g.final })),
    championId,
    runnerUpId,
    lottery: { seed: `${leagueId}:${nextClass}`, topWeight: b.dynasty.lotteryWeight },
    manual,
  });
  // Expansion teams finished this offseason join the class under the commissioner's entry rule.
  const { data: expansion } = await b.conn
    .from("league_expansions")
    .select("new_team_ids, rookie_entry")
    .eq("league_id", leagueId)
    .eq("season", Number(b.state.season))
    .eq("status", "complete")
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  const expansionIds = ((expansion?.new_team_ids as string[] | undefined) ?? []).filter((id) => b.teams.some((t) => t.id === id));
  const { insertExpansionTeams } = await import("./expansion");
  const known = rawOrder.filter((id) => !expansionIds.includes(id));
  const rest = b.teams.map((t) => t.id).filter((id) => !known.includes(id) && !expansionIds.includes(id));
  const order = expansionIds.length
    ? insertExpansionTeams([...known, ...rest], expansionIds, field, (expansion?.rookie_entry as "lottery" | "reverse") ?? "lottery")
    : rawOrder;
  const seasonOver = Boolean(championId) || (field < 2 && standings.week >= Number(b.state.weeks) && Boolean(b.state.season_start) && new Date() > new Date(Date.parse(`${b.state.season_start}T00:00:00Z`) + Number(b.state.weeks) * 7 * 86400_000));
  const today = new Date().toISOString().slice(0, 10);
  const stage: OffseasonStage =
    b.state.status === "drafting" && b.state.draft_kind === "rookie" ? "rookie_draft"
    : seasonOver ? "order_set"
    : b.state.season_start && String(b.state.season_start) > today ? "preseason"
    : "in_season";
  return { b, order, note, seasonOver, championId, nextClass, stage, standings };
}

/** Dynasty HQ overview for a daily-sport league — same shape as football's dynastyOverview. */
export async function dailyDynastyOverview(leagueId: string, userId: string | null) {
  return (await dailyDynastyCore(leagueId, userId)).overview;
}

/** Overview plus each team's players with board values (for the rankings tab and reports). */
async function dailyDynastyCore(leagueId: string, userId: string | null) {
  const db = await admin();
  const h = await import("./hoops.server");
  const ctx = await dailyRookieOrderFor(leagueId);
  const { b, order, nextClass, stage } = ctx;
  await h.ensureHoopsPicks(b).catch(() => null);
  const sport = b.sport as DailySport;
  const [values, rookies, { data: picks }, { data: rosterRows }, { data: lg }, myTeam, squads] = await Promise.all([
    dailyDynastyValues(sport),
    dailyRookies(sport),
    db.from("hoops_draft_picks").select("id, season, round, original_team, owner_team, used, used_player_id").eq("league_id", leagueId).order("season").order("round"),
    db.from("fantasy_rosters").select("team_id, player_id").eq("league_id", leagueId),
    db.from("leagues").select("is_test_league, invite_code, name").eq("id", leagueId).maybeSingle(),
    userId ? (await import("./team-access.server")).myTeamInLeague<{ id: string; name: string }>(leagueId, userId, "id, name") : Promise.resolve(null),
    dailySquads(leagueId, b.sport as DailySport),
  ]);
  const { dailyPickValue, overallOf, slotsFrom, dailyWindows, dailyPastPrime } = await import("./hoops-dynasty");
  const { windowPlans } = await import("./dynasty");
  const teamCount = Math.max(2, b.teams.length);
  const slots = slotsFrom(order);
  const rookieValues = rookies.map((r) => r.value).filter((v) => v > 0);
  const assets = ((picks ?? []) as any[]).map((p) => {
    const out = Math.max(0, Number(p.season) - nextClass);
    const slot = Number(p.season) === nextClass ? slots.get(p.original_team) ?? null : null;
    const fixed = Number(p.season) === nextClass && ctx.seasonOver ? slot : null;
    const mid = Math.ceil(teamCount / 2);
    return {
      id: String(p.id),
      season: Number(p.season),
      round: Number(p.round),
      slot: fixed,
      overallPick: fixed ? overallOf(Number(p.round), fixed, teamCount) : null,
      originalTeamId: String(p.original_team),
      currentTeamId: String(p.owner_team),
      used: Boolean(p.used),
      traded: p.original_team !== p.owner_team,
      value: dailyPickValue(rookieValues, overallOf(Number(p.round), slot ?? mid, teamCount), out),
      low: dailyPickValue(rookieValues, overallOf(Number(p.round), teamCount, teamCount), out),
      high: dailyPickValue(rookieValues, overallOf(Number(p.round), 1, teamCount), out),
      projectedSlot: !fixed && slot ? slot : null,
    };
  });

  const rosterBy = new Map<string, string[]>();
  for (const r of (rosterRows ?? []) as any[]) (rosterBy.get(r.team_id) ?? (rosterBy.set(r.team_id, []), rosterBy.get(r.team_id)!)).push(String(r.player_id));
  const live = assets.filter((a) => !a.used);
  const windows = dailyWindows(sport, b.teams.map((t) => ({
    teamId: t.id,
    players: (rosterBy.get(t.id) ?? []).map((id) => ({ value: values.get(id)?.value ?? 0, age: values.get(id)?.age ?? null })),
    pickValue: live.filter((a) => a.currentTeamId === t.id).reduce((n, a) => n + a.value, 0),
  })));
  const plans = windowPlans(
    b.teams.map((t) => ({
      teamId: t.id,
      window: windows.get(t.id)!.window,
      players: (rosterBy.get(t.id) ?? []).flatMap((id) => {
        const v = values.get(id);
        return v ? [{ id, name: v.name, position: v.position, age: v.age, value: v.value }] : [];
      }),
    })),
    30,
    dailyPastPrime(sport),
  );
  const profiles = b.teams.map((t) => {
    const w = windows.get(t.id)!;
    const mine = live.filter((a) => a.currentTeamId === t.id);
    const pickValue = Math.round(mine.reduce((n, a) => n + a.value, 0) * 10) / 10;
    const plan = plans.get(t.id);
    return {
      teamId: t.id, name: t.name, abbr: t.abbr, logoUrl: t.logo_url,
      playerValue: w.playerValue, pickValue, totalValue: Math.round((w.playerValue + pickValue) * 10) / 10,
      avgAge: w.avgAge, youngValuePct: w.youngPct, window: w.window, windowScore: w.score,
      pickCount: mine.length, firsts: mine.filter((a) => a.round === 1).length,
      advice: plan?.advice ?? "", sell: plan?.sell ?? [], buy: plan?.buy ?? [], open: !t.owner_user_id,
    };
  }).sort((a, b2) => b2.totalValue - a.totalValue);

  // Your roster for the My Squad tab (stash / sign choices).
  const taxiSet = new Set(squads.taxi.map((t) => t.playerId));
  const myIds = myTeam ? (rosterBy.get(myTeam.id) ?? []).filter((id) => !taxiSet.has(id)) : [];
  const { data: myPlayers } = myIds.length
    ? await db.from("fantasy_players").select("id, full_name, positions, experience").eq("sport", sport).in("id", myIds)
    : { data: [] };
  const myRoster = ((myPlayers ?? []) as any[]).map((p) => ({ playerId: String(p.id), name: p.full_name as string, position: Array.isArray(p.positions) ? p.positions.join("/") : "", experience: (p.experience as number | null) ?? null, value: values.get(String(p.id))?.value ?? 0 }))
    .sort((a, c) => c.value - a.value);
  const byTeam = new Map(b.teams.map((t) => [t.id, (rosterBy.get(t.id) ?? []).flatMap((id) => {
    const v = values.get(id);
    return v ? [{ id, name: v.name, position: v.position, age: v.age, value: v.value }] : [];
  })]));
  const overview = {
    enabled: true as const,
    sport,
    daily: true as const,
    myRoster,
    format: (b.league.league_format as string) ?? "dynasty",
    rules: b.dynasty,
    season: Number(b.state.season),
    nextClass,
    isTest: Boolean(lg?.is_test_league),
    inviteCode: (lg?.invite_code as string | null) ?? null,
    leagueName: (lg?.name as string | null) ?? "",
    stage,
    myTeamId: myTeam?.id ?? null,
    picks: assets,
    profiles,
    taxi: squads.taxi,
    contracts: squads.contracts,
    /** Daily extras for the HQ screen. */
    rookieOrder: order,
    rookieOrderNote: ctx.note,
    seasonOver: ctx.seasonOver,
    championId: ctx.championId,
    rookieDraftLive: b.state.status === "drafting" && b.state.draft_kind === "rookie",
  };
  return { overview, byTeam, standings: ctx.standings, b };
}

/**
 * Dynasty rankings for a daily-sport league (Now vs Future), same rows as football:
 * Now = this season (points per week so far, then lineup value), Future = depth-weighted
 * value over the next three seasons on the sport's age curve, plus picks.
 */
export async function dailyDynastyRankings(leagueId: string, userId: string | null) {
  const { overview, byTeam, standings, b } = await dailyDynastyCore(leagueId, userId);
  const sport = overview.sport;
  const { dailyTeamOutlook } = await import("./hoops-dynasty");
  const { windowReason } = await import("./dynasty-outlook");
  const { dynastyBlurbs, dynastyWindow } = await import("./dynasty-blurbs");
  const starters = b.slots.filter((s: any) => !["BN", "IR", "IL", "TAXI"].includes(s.slot)).reduce((n: number, s: any) => n + s.count, 0) || 8;
  const picksBy = new Map<string, { season: number; value: number }[]>();
  for (const pk of overview.picks) if (!pk.used) (picksBy.get(pk.currentTeamId) ?? (picksBy.set(pk.currentTeamId, []), picksBy.get(pk.currentTeamId)!)).push({ season: pk.season, value: pk.value });
  const perWeek = new Map(standings.standings.map((s: any) => {
    const games = (s.wins ?? 0) + (s.losses ?? 0) + (s.ties ?? 0);
    return [s.id, games > 0 ? s.pointsFor / games : 0];
  }));
  const rows = overview.profiles.map((p) => ({ p, o: dailyTeamOutlook(byTeam.get(p.teamId) ?? [], picksBy.get(p.teamId) ?? [], sport, starters, overview.nextClass) }));
  const nowKey = (r: (typeof rows)[number]) => (perWeek.get(r.p.teamId) ?? 0) * 1000 + r.o.nowValue;
  const nowOrder = [...rows].sort((a, c) => nowKey(c) - nowKey(a)).map((r) => r.p.teamId);
  const futOrder = [...rows].sort((a, c) => c.o.futureScore - a.o.futureScore).map((r) => r.p.teamId);
  const n = rows.length;
  const positions: string[] = (b.def?.positions as string[] | undefined) ?? [];
  const roomOf = (teamId: string, pos: string) => [...(byTeam.get(teamId) ?? [])].filter((x) => x.position.split("/").includes(pos)).sort((a, c) => c.value - a.value).slice(0, 2).reduce((s, x) => s + x.value, 0);
  const rankOf = (val: (id: string) => number, high = true) => (id: string) => { const me = val(id); return 1 + rows.filter((r) => (high ? val(r.p.teamId) > me : val(r.p.teamId) < me)).length; };
  const firstsSame = new Set(rows.map((r) => r.p.firsts)).size <= 1;
  const blurbs = dynastyBlurbs(rows.map(({ p, o }) => {
    const roster = byTeam.get(p.teamId) ?? [];
    const total = roster.reduce((s, x) => s + x.value, 0) || 1;
    const top = [...roster].sort((a, c) => c.value - a.value)[0] ?? null;
    return {
      id: p.teamId, name: p.name, nowRank: nowOrder.indexOf(p.teamId) + 1, futureRank: futOrder.indexOf(p.teamId) + 1, n,
      avgStarterAge: o.avgStarterAge, ageRank: rankOf((id) => rows.find((r) => r.p.teamId === id)!.o.avgStarterAge ?? 99, false)(p.teamId),
      firsts: p.firsts, firstsRank: firstsSame ? null : rankOf((id) => rows.find((r) => r.p.teamId === id)!.p.firsts)(p.teamId),
      top: top ? { name: top.name, position: top.position.split("/")[0] ?? "", age: top.age, share: top.value / total } : null,
      young: o.youngest.map((x) => ({ name: x.name, position: x.position.split("/")[0] ?? "", age: x.age })),
      aging: o.aging.map((x) => ({ name: x.name, position: x.position.split("/")[0] ?? "", age: x.age })),
      trend: o.trend,
      rooms: positions.slice(0, 5).map((pos) => ({ position: pos, rank: rankOf((id) => roomOf(id, pos))(p.teamId) })),
      depthRank: rankOf((id) => { const r = [...(byTeam.get(id) ?? [])].sort((a, c) => c.value - a.value); return r.slice(starters, starters + 6).reduce((s, x) => s + x.value, 0); })(p.teamId),
    };
  }), `${leagueId}:${Math.floor((Date.now() - 5 * 3600_000) / (7 * 86400_000))}`);
  const teams = rows.map(({ p, o }) => {
    const nowRank = nowOrder.indexOf(p.teamId) + 1;
    const futureRank = futOrder.indexOf(p.teamId) + 1;
    const pw = perWeek.get(p.teamId) ?? 0;
    return {
      teamId: p.teamId, name: p.name, logoUrl: p.logoUrl, mine: p.teamId === overview.myTeamId, open: p.open,
      nowRank, nowPerWeek: pw > 0 ? Math.round(pw * 10) / 10 : null, futureRank, futureScore: o.futureScore,
      window: dynastyWindow(nowRank, futureRank, n),
      reason: blurbs.get(p.teamId) ?? windowReason({ window: p.window, nowRank, futureRank, teams: n, firsts: p.firsts, avgStarterAge: o.avgStarterAge, youngPct: p.youngValuePct }),
      firsts: p.firsts, totalValue: p.totalValue, outlook: o,
    };
  });
  return { nextClass: overview.nextClass, teams: teams.sort((a, c) => a.nowRank - c.nowRank) };
}

/** Weekly dynasty report for daily sports: window, aging core and taxi players worth promoting. */
export async function dailyDynastyReport(leagueId: string, userId: string) {
  const { overview, byTeam, b } = await dailyDynastyCore(leagueId, userId);
  const ranks = await dailyDynastyRankings(leagueId, userId);
  const teamId = overview.myTeamId;
  const empty = { teamId, days: 0, risers: [], fallers: [], aging: [], promote: [], window: null, nowRank: null, futureRank: null } as {
    teamId: string | null; days: number; risers: never[]; fallers: never[];
    aging: { id: string; name: string; position: string; age: number; value: number; note: string }[];
    promote: { id: string; name: string; position: string; value: number; note: string }[];
    window: string | null; nowRank: number | null; futureRank: number | null;
  };
  if (!teamId) return empty;
  const row = ranks.teams.find((t) => t.teamId === teamId);
  const mine = byTeam.get(teamId) ?? [];
  const { DAILY_SELL_AGE } = await import("./hoops-dynasty");
  const sell = DAILY_SELL_AGE[overview.sport];
  const aging = mine.filter((p) => p.age != null && p.age >= sell && p.value >= 20).sort((a, c) => c.value - a.value).slice(0, 3)
    .map((p) => ({ id: p.id, name: p.name, position: p.position.split("/")[0] ?? "", age: p.age!, value: p.value, note: p.age! > sell ? "past the age value starts to slide" : "at the age value starts to slide" }));
  const myTaxi = new Set(overview.taxi.filter((t) => t.teamId === teamId).map((t) => t.playerId));
  const starters = b.slots.filter((s: any) => !["BN", "IR", "IL", "TAXI"].includes(s.slot)).reduce((n: number, s: any) => n + s.count, 0) || 8;
  const active = mine.filter((p) => !myTaxi.has(p.id)).sort((a, c) => c.value - a.value).slice(0, starters);
  const weakest = active.reduce((m, p) => Math.min(m, p.value), Infinity);
  const promote = mine.filter((p) => myTaxi.has(p.id) && p.value > 0 && p.value >= weakest * 0.9).sort((a, c) => c.value - a.value).slice(0, 3)
    .map((p) => ({ id: p.id, name: p.name, position: p.position.split("/")[0] ?? "", value: p.value, note: p.value >= weakest ? "worth more than one of your starters" : "about as valuable as your weakest starter" }));
  return { ...empty, aging, promote, window: row?.window ?? null, nowRank: row?.nowRank ?? null, futureRank: row?.futureRank ?? null };
}

/** Weekly push for daily-sport dynasty leagues (same once-key as football). */
export async function sendDailyDynastyReports(leagueId: string, week: number) {
  const db = await admin();
  const { data: teams } = await db.from("teams_v2").select("id, owner_user_id").eq("league_id", leagueId).not("owner_user_id", "is", null);
  if (!teams?.length) return 0;
  const n = await import("./notify.server");
  const { reportHeadline } = await import("./dynasty-outlook.server");
  let sent = 0;
  for (const t of teams as any[]) {
    const uid = String(t.owner_user_id);
    const r = await dailyDynastyReport(leagueId, uid).catch(() => null);
    const line = r && reportHeadline(r as never);
    if (!line) continue;
    if (!(await n.once(`dynasty-report:${leagueId}:${week}:${uid}`))) continue;
    await n.notify([uid], "weekly_recap", { title: "Your dynasty this week", body: line.slice(0, 140), path: "/dynasty", group: `dynasty-${leagueId}` }).catch(() => null);
    sent++;
  }
  return sent;
}

/** The rookie class with board values and who has each one. */
export async function dailyRookieBoard(leagueId: string) {
  const db = await admin();
  const h = await import("./hoops.server");
  const b = await h.hoopsLeagueBundle(leagueId);
  const [rookies, { data: ros }] = await Promise.all([
    dailyRookies(b.sport as DailySport),
    db.from("fantasy_rosters").select("team_id, player_id").eq("league_id", leagueId),
  ]);
  const owner = new Map(((ros ?? []) as any[]).map((r) => [String(r.player_id), String(r.team_id)]));
  return rookies.slice(0, 120).map((r, i) => ({ ...r, rank: i + 1, teamId: owner.get(r.id) ?? null }));
}

/** Every unused rookie pick's value (board scale), the same numbers Dynasty HQ shows — used by trade grades. */
export async function dailyPickValues(leagueId: string) {
  const db = await admin();
  const ctx = await dailyRookieOrderFor(leagueId);
  const { b, order, nextClass } = ctx;
  const [rookies, { data: picks }] = await Promise.all([
    dailyRookies(b.sport as DailySport),
    db.from("hoops_draft_picks").select("id, season, round, original_team").eq("league_id", leagueId).eq("used", false),
  ]);
  const { dailyPickValue, overallOf, slotsFrom } = await import("./hoops-dynasty");
  const teamCount = Math.max(2, b.teams.length);
  const slots = slotsFrom(order);
  const values = rookies.map((r) => r.value).filter((v) => v > 0);
  return new Map(((picks ?? []) as any[]).map((p) => {
    const slot = Number(p.season) === nextClass ? slots.get(p.original_team) ?? Math.ceil(teamCount / 2) : Math.ceil(teamCount / 2);
    return [String(p.id), dailyPickValue(values, overallOf(Number(p.round), slot, teamCount), Math.max(0, Number(p.season) - nextClass))];
  }));
}

/* ---------------- Taxi squad and contracts (daily sports) ---------------- */

/**
 * Stash a young player on the taxi squad or promote him back. A stashed player is
 * still yours but can't be in a lineup and doesn't use a roster spot. Same league
 * rules as football: taxi on/off, size, first N seasons, in-season lock, deadline week.
 */
export async function setDailyTaxi(leagueId: string, teamId: string, playerId: string, on: boolean, opts: { /** Second half of a swap: the promote already used the move. */ uncounted?: boolean } = {}) {
  const db = await admin();
  const h = await import("./hoops.server");
  const b = await h.hoopsLeagueBundle(leagueId);
  if (!b.isDynasty) throw new Error("Taxi squads are for dynasty leagues.");
  const rules = b.dynasty;
  if (!rules.taxiEnabled) throw new Error("Taxi squads are off in this league.");
  const { data: rows, error } = await db.from("fantasy_rosters").select("player_id, taxi").eq("league_id", leagueId).eq("team_id", teamId);
  if (error) throw new Error("Taxi squads need the latest update. Publish, then try again.");
  const mine = (rows ?? []) as { player_id: string; taxi: boolean }[];
  const row = mine.find((r) => String(r.player_id) === playerId);
  if (!row) throw new Error("That player is not on your roster.");
  const ctx = await dailyRookieOrderFor(leagueId);
  const inSeason = ctx.stage === "in_season";
  if (rules.taxiLocksInSeason && inSeason) throw new Error("Taxi squads are locked during the season.");
  const { rosterCap, weekOf } = await import("./daily-engine");
  // Taxi move limit and no-return (taxi-moves.ts), the same rules football uses. The count is kept per league year.
  const moves = await import("./taxi-moves.server");
  const { data: lgYear } = await db.from("leagues").select("season_year").eq("id", leagueId).maybeSingle();
  const asMove = (stash: string[], promote: string[]) => ({ season: Number(lgYear?.season_year) || new Date().getFullYear(), teamId, inSeason: inSeason && !opts.uncounted, stash, promote });
  if (!on) {
    if (!row.taxi) return { on: false };
    const active = mine.filter((r) => !r.taxi).length;
    if (active >= rosterCap(b.slots)) throw new Error("Your roster is full. Drop or trade someone before promoting him.");
    await moves.taxiGate(leagueId, rules, asMove([], [playerId]));
    await db.from("fantasy_rosters").update({ taxi: false }).eq("league_id", leagueId).eq("player_id", playerId);
    await moves.taxiRecord(leagueId, rules, asMove([], [playerId]));
    return { on: false };
  }
  if (row.taxi) return { on: true };
  if (mine.filter((r) => r.taxi).length >= rules.taxiSize) throw new Error(`Your taxi squad is full (${rules.taxiSize}).`);
  if (rules.taxiDeadlineWeek > 0 && inSeason && b.state.season_start) {
    const today = new Date().toLocaleDateString("en-CA", { timeZone: "America/New_York" });
    if (weekOf(String(b.state.season_start), today) > rules.taxiDeadlineWeek) throw new Error(`The taxi deadline was Week ${rules.taxiDeadlineWeek}. You can still promote players, but new ones can't be stashed until the offseason.`);
  }
  const { data: fp } = await db.from("fantasy_players").select("experience").eq("sport", b.sport).eq("id", playerId).maybeSingle();
  if ((fp?.experience ?? 99) >= rules.taxiMaxYears) throw new Error(`Only players in their first ${rules.taxiMaxYears} season${rules.taxiMaxYears === 1 ? "" : "s"} can sit on the taxi squad.`);
  // Not out of today's starting lineup: bench him first (a started game is locked).
  const today = new Date().toLocaleDateString("en-CA", { timeZone: "America/New_York" });
  const { data: seat } = await db.from("daily_lineups").select("slot").eq("team_id", teamId).eq("lineup_date", today).eq("player_id", playerId).maybeSingle();
  if (seat && seat.slot !== "BN" && seat.slot !== "IR") throw new Error("He's in today's lineup. Bench him first, then stash him.");
  await moves.taxiGate(leagueId, rules, asMove([playerId], []));
  await db.from("fantasy_rosters").update({ taxi: true }).eq("league_id", leagueId).eq("player_id", playerId);
  await db.from("daily_lineups").delete().eq("team_id", teamId).gte("lineup_date", today).eq("player_id", playerId);
  await moves.taxiRecord(leagueId, rules, asMove([playerId], []));
  return { on: true };
}

/** Taxi squads and contracts for a daily-sport league (names from the sport's player list). */
export async function dailySquads(leagueId: string, sport: DailySport) {
  const db = await admin();
  const [{ data: taxi }, { data: contracts }] = await Promise.all([
    db.from("fantasy_rosters").select("team_id, player_id").eq("league_id", leagueId).eq("taxi", true).then((r: any) => r, () => ({ data: [] })),
    db.from("player_contracts").select("id, team_id, player_id, years_remaining, salary, dead_cap, status").eq("league_id", leagueId),
  ]);
  const ids = [...new Set([...(taxi ?? []), ...(contracts ?? [])].map((r: any) => String(r.player_id)))];
  const names = new Map<string, { name: string; position: string; team: string }>();
  if (ids.length) {
    const { data } = await db.from("fantasy_players").select("id, full_name, positions, team_code").eq("sport", sport).in("id", ids);
    for (const p of (data ?? []) as any[]) names.set(String(p.id), { name: p.full_name, position: Array.isArray(p.positions) ? p.positions.join("/") : "", team: p.team_code ?? "" });
  }
  return {
    taxi: ((taxi ?? []) as any[]).map((t) => ({ id: `${t.team_id}:${t.player_id}`, teamId: String(t.team_id), playerId: String(t.player_id), name: names.get(String(t.player_id))?.name ?? "Player", position: names.get(String(t.player_id))?.position ?? "", nflTeam: names.get(String(t.player_id))?.team ?? "" })),
    contracts: ((contracts ?? []) as any[]).map((c) => ({ id: String(c.id), teamId: String(c.team_id), playerId: String(c.player_id), years: Number(c.years_remaining), salary: Number(c.salary), deadCap: Number(c.dead_cap), status: String(c.status), name: names.get(String(c.player_id))?.name ?? "Player", position: names.get(String(c.player_id))?.position ?? "" })),
  };
}
