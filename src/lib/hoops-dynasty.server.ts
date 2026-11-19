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
  const { order, note } = dailyRookieOrder({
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
export async function dailyDynastyOverview(leagueId: string, userId: string) {
  const db = await admin();
  const h = await import("./hoops.server");
  const ctx = await dailyRookieOrderFor(leagueId);
  const { b, order, nextClass, stage } = ctx;
  await h.ensureHoopsPicks(b).catch(() => null);
  const sport = b.sport as DailySport;
  const [values, rookies, { data: picks }, { data: rosterRows }, { data: lg }, myTeam] = await Promise.all([
    dailyDynastyValues(sport),
    dailyRookies(sport),
    db.from("hoops_draft_picks").select("id, season, round, original_team, owner_team, used, used_player_id").eq("league_id", leagueId).order("season").order("round"),
    db.from("fantasy_rosters").select("team_id, player_id").eq("league_id", leagueId),
    db.from("leagues").select("is_test_league, invite_code, name").eq("id", leagueId).maybeSingle(),
    (await import("./team-access.server")).myTeamInLeague<{ id: string; name: string }>(leagueId, userId, "id, name"),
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

  return {
    enabled: true as const,
    sport,
    daily: true as const,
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
    taxi: [] as never[],
    contracts: [] as never[],
    /** Daily extras for the HQ screen. */
    rookieOrder: order,
    rookieOrderNote: ctx.note,
    seasonOver: ctx.seasonOver,
    championId: ctx.championId,
    rookieDraftLive: b.state.status === "drafting" && b.state.draft_kind === "rookie",
  };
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
