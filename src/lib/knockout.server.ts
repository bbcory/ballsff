/**
 * Knockout league I/O: the live Chopping Block, the weekly chop (Tuesday
 * rollover or commissioner), the Graveyard and the Loot Drop. Rules are pure
 * in knockout.ts; this file only reads/writes.
 */
import { chopPlan, chopZones, pickEliminated, rankForChop, type KnockoutRules } from "./knockout";

async function admin() {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  return supabaseAdmin;
}

// The results table is newer than the generated types; keep the cast in one place.
async function results() {
  return (await admin()).from("knockout_results" as never) as unknown as ReturnType<Awaited<ReturnType<typeof admin>>["from"]>;
}

export interface ReleasedPlayer { id: string; name: string; position: string; team: string; points: number }
interface ResultRow {
  team_id: string;
  week: number;
  season: number;
  outcome: "eliminated" | "champion" | "runner_up";
  score: number;
  margin: number;
  survivors: number;
  released: ReleasedPlayer[];
  by_commish: boolean;
  created_at: string;
}

export async function knockoutMeta(leagueId: string) {
  const db = await admin();
  const { data: league } = await db.from("leagues").select("league_format, sport").eq("id", leagueId).maybeSingle();
  const { getLeagueSettings } = await import("./engine.server");
  const settings = await getLeagueSettings(leagueId);
  const enabled = league?.league_format === "knockout" && (!league?.sport || league.sport === "nfl");
  return { enabled, rules: settings.knockout, settings };
}

async function seasonResults(leagueId: string, season: number): Promise<ResultRow[]> {
  const t = await results();
  const { data } = await (t as any).select("*").eq("league_id", leagueId).eq("season", season).order("week");
  return ((data ?? []) as ResultRow[]).map((r) => ({ ...r, score: Number(r.score), margin: Number(r.margin), released: Array.isArray(r.released) ? r.released : [] }));
}

/** True once a team has been knocked out this season. */
export async function isEliminated(leagueId: string, teamId: string) {
  const db = await admin();
  const { data: league } = await db.from("leagues").select("league_format").eq("id", leagueId).maybeSingle();
  if (league?.league_format !== "knockout") return false;
  const { currentWeek } = await import("./lineup.server");
  const { season } = await currentWeek();
  const t = await results();
  const { data } = await (t as any).select("id").eq("league_id", leagueId).eq("season", season).eq("team_id", teamId).eq("outcome", "eliminated").limit(1);
  return Boolean(data?.length);
}

export async function assertNotEliminated(leagueId: string, teamId: string) {
  if (await isEliminated(leagueId, teamId)) throw new Error("This team has been knocked out — it can't make moves anymore.");
}

/** Trades in knockout leagues are off unless the commissioner turned them on. */
export async function assertKnockoutTrades(leagueId: string, teamIds: string[]) {
  const meta = await knockoutMeta(leagueId);
  if (!meta.enabled) return;
  if (!meta.rules.tradesAllowed) throw new Error("Trades are turned off in this knockout league.");
  for (const id of teamIds) await assertNotEliminated(leagueId, id);
}

async function seasonPoints(leagueId: string, beforeWeek: number) {
  const db = await admin();
  const { data } = await db.from("team_week_scores").select("team_id, week, actual").eq("league_id", leagueId).lt("week", beforeWeek);
  const m = new Map<string, number>();
  for (const r of data ?? []) m.set(r.team_id, (m.get(r.team_id) ?? 0) + Number(r.actual ?? 0));
  return m;
}

/** Live Chopping Block + Graveyard + Loot Drop for one league. */
export async function knockoutBoard(leagueId: string, userId: string, weekArg?: number) {
  const meta = await knockoutMeta(leagueId);
  const mineIds = new Set(await (await import("./team-access.server")).managedTeamIds(userId, leagueId));
  const lineup = await import("./lineup.server");
  const { season, week: nowWeek } = await lineup.currentWeek();
  const week = weekArg ?? nowWeek;
  const db = await admin();
  const [board, past, { data: teams }, sp] = await Promise.all([
    lineup.getScoreboard(leagueId, week),
    seasonResults(leagueId, season),
    db.from("teams_v2").select("id, name, abbr, logo_url, owner_user_id").eq("league_id", leagueId),
    seasonPoints(leagueId, week),
  ]);
  const plan = chopPlan((teams ?? []).length, meta.rules);
  const outBefore = new Set(past.filter((r) => r.outcome === "eliminated" && r.week < week).map((r) => r.team_id));
  const choppedThisWeek = past.filter((r) => r.outcome === "eliminated" && r.week === week);
  const teamById = new Map((teams ?? []).map((t) => [t.id, t]));
  const totals = new Map(board.teamTotals.map((t) => [t.id, t]));
  const alive = (teams ?? []).filter((t) => !outBefore.has(t.id)).map((t) => {
    const tot = totals.get(t.id);
    return {
      teamId: t.id,
      name: t.name,
      abbr: t.abbr,
      logo: t.logo_url,
      mine: mineIds.has(t.id),
      points: tot?.actual ?? 0,
      projected: tot?.projected ?? 0,
      liveProjected: tot?.liveProjected ?? 0,
      yetToPlay: tot?.yetToPlay ?? 0,
      inPlay: tot?.inPlay ?? 0,
      bestStarter: tot?.top?.[0]?.points ?? 0,
      bench: tot?.bench ?? 0,
      seasonPoints: Math.round((sp.get(t.id) ?? 0) * 100) / 100,
    };
  });
  // Order by where each team is headed: live projection while games remain.
  const ranked = rankForChop(alive.map((a) => ({ ...a, points: a.liveProjected || a.points }))).map((r) => alive.find((a) => a.teamId === r.teamId)!);
  const cuts = plan.get(week) ?? 0;
  const zones = chopZones(ranked.length, cuts);
  const cutIdx = ranked.length - cuts - 1;
  const lineValue = cuts > 0 && cutIdx >= 0 ? ranked[cutIdx]!.liveProjected : null;

  // Where every released player is now.
  const releasedIds = past.flatMap((r) => r.released.map((p) => p.id));
  const owner = new Map<string, string>();
  if (releasedIds.length) {
    const { data: spots } = await db.from("roster_spots").select("player_id, team_id").eq("league_id", leagueId).in("player_id", releasedIds);
    for (const s of spots ?? []) owner.set(s.player_id, teamById.get(s.team_id)?.name ?? "");
  }
  const { data: waiverRows } = releasedIds.length
    ? await db.from("league_waiver_assets").select("player_key, waiver_until").eq("league_id", leagueId).in("player_key", releasedIds)
    : { data: [] as Array<{ player_key: string; waiver_until: string }> };
  const waiverUntil = new Map((waiverRows ?? []).filter((w) => new Date(w.waiver_until).getTime() > Date.now()).map((w) => [w.player_key, w.waiver_until]));
  const where = (id: string) => owner.get(id) ? { status: "claimed" as const, team: owner.get(id)! } : waiverUntil.has(id) ? { status: "waivers" as const, until: waiverUntil.get(id)! } : { status: "free" as const };

  const graveyard = past
    .filter((r) => r.outcome === "eliminated")
    .sort((a, b) => b.week - a.week || a.score - b.score)
    .map((r) => ({
      teamId: r.team_id,
      name: teamById.get(r.team_id)?.name ?? "Team",
      logo: teamById.get(r.team_id)?.logo_url ?? null,
      mine: mineIds.has(r.team_id),
      week: r.week,
      score: r.score,
      margin: r.margin,
      survivors: r.survivors,
      byCommish: r.by_commish,
      released: r.released.map((p) => ({ ...p, now: where(p.id) })),
    }));
  const latestWeek = graveyard[0]?.week ?? null;
  const loot = latestWeek === null ? [] : graveyard.filter((g) => g.week === latestWeek).flatMap((g) => g.released.map((p) => ({ ...p, from: g.name })))
    .sort((a, b) => b.points - a.points);
  const champion = past.find((r) => r.outcome === "champion");
  const firstCut = [...plan].find(([, n]) => n > 0)?.[0] ?? null;
  return {
    enabled: meta.enabled,
    rules: meta.rules as KnockoutRules,
    season,
    week,
    weeks: board.weeks,
    live: board.live,
    cuts,
    isFinal: week === meta.rules.finalWeek,
    firstCut,
    plan: [...plan].map(([w, n]) => ({ week: w, cuts: n })),
    teams: ranked.map((t, i) => ({ ...t, rank: i + 1, zone: zones[i]!, gap: lineValue === null ? null : Math.round((t.liveProjected - lineValue) * 100) / 100 })),
    choppedThisWeek: choppedThisWeek.map((r) => teamById.get(r.team_id)?.name ?? "Team"),
    graveyard,
    loot: { week: latestWeek, players: loot },
    champion: champion ? { name: teamById.get(champion.team_id)?.name ?? "Team", week: champion.week, score: champion.score } : null,
    teamCount: (teams ?? []).length,
    faab: meta.settings.waivers.faab_budget,
    bench: meta.settings.slots.find((s) => s.slot === "BN")?.count ?? 0,
  };
}

/**
 * Cut the lowest team(s) for a finished week and release their rosters to
 * waivers. Idempotent per league/week. In the final week, crowns the champion.
 */
export async function runKnockoutChop(leagueId: string, week: number, opts: { byCommish?: boolean } = {}) {
  const meta = await knockoutMeta(leagueId);
  if (!meta.enabled) return { skipped: "not a knockout league" };
  const lineup = await import("./lineup.server");
  const { season } = await lineup.currentWeek();
  const db = await admin();
  const past = await seasonResults(leagueId, season);
  if (past.some((r) => r.week === week)) return { skipped: "already decided" };
  if (past.some((r) => r.outcome === "champion")) return { skipped: "season over" };
  const { data: teams } = await db.from("teams_v2").select("id, name").eq("league_id", leagueId);
  const plan = chopPlan((teams ?? []).length, meta.rules);
  const isFinal = week === meta.rules.finalWeek;
  const cuts = plan.get(week) ?? 0;
  if (!cuts && !isFinal) return { skipped: "no cut this week" };

  const out = new Set(past.filter((r) => r.outcome === "eliminated").map((r) => r.team_id));
  const board = await lineup.getScoreboard(leagueId, week);
  await lineup.snapshotWeekScores(leagueId, week, board).catch(() => null);
  const sp = await seasonPoints(leagueId, week);
  const alive = board.teamTotals.filter((t) => !out.has(t.id)).map((t) => ({
    teamId: t.id,
    points: t.actual,
    bestStarter: t.top?.[0]?.points ?? 0,
    bench: t.bench ?? 0,
    seasonPoints: sp.get(t.id) ?? 0,
  }));
  // A week nobody played (league joined mid-season) never knocks anyone out.
  if (!alive.some((t) => t.points > 0)) return { skipped: "no scores for that week" };
  const t = await results();

  if (isFinal) {
    const ranked = rankForChop(alive);
    const rows = ranked.map((r, i) => ({ league_id: leagueId, season, week, team_id: r.teamId, outcome: i === 0 ? "champion" : "runner_up", score: r.points, margin: i === 0 ? Math.round((r.points - (ranked[1]?.points ?? 0)) * 100) / 100 : 0, survivors: ranked.length, by_commish: Boolean(opts.byCommish) }));
    const { error } = await (t as any).insert(rows);
    if (error) throw new Error("Could not record the championship.");
    const name = (teams ?? []).find((x) => x.id === ranked[0]?.teamId)?.name ?? "A team";
    await announce(leagueId, { title: "🏆 Knockout champion", body: `${name} outlasted the league and won the title with ${ranked[0]?.points.toFixed(1)} points.`, path: "/knockout" });
    return { champion: ranked[0]?.teamId };
  }

  const chopped = pickEliminated(alive, cuts);
  const survivors = alive.length - chopped.length;
  for (const c of chopped) {
    // Record the knockout first: a roster is only ever released for a saved result.
    const { error } = await (t as any).insert({ league_id: leagueId, season, week, team_id: c.teamId, outcome: "eliminated", score: c.points, margin: c.margin, survivors, released: [], by_commish: Boolean(opts.byCommish) });
    if (error) throw new Error("Could not record the knockout.");
    const released = await releaseRoster(leagueId, c.teamId, season, week);
    await ((await results()) as any).update({ released }).eq("league_id", leagueId).eq("season", season).eq("team_id", c.teamId);
    const name = (teams ?? []).find((x) => x.id === c.teamId)?.name ?? "A team";
    const stars = released.slice(0, 3).map((p) => p.name).join(", ");
    await announce(leagueId, {
      title: `🪓 Week ${week}: ${name} is out`,
      body: `${name} scored ${c.points.toFixed(1)}, ${c.margin.toFixed(1)} short of safety. ${released.length} players hit waivers${stars ? `, including ${stars}` : ""}.`,
      path: "/waivers",
    });
  }
  return { eliminated: chopped.map((c) => c.teamId) };
}

async function releaseRoster(leagueId: string, teamId: string, season: number, week: number): Promise<ReleasedPlayer[]> {
  const db = await admin();
  const { data: spots } = await db.from("roster_spots").select("player_id, nfl_players(full_name, position, nfl_team)").eq("league_id", leagueId).eq("team_id", teamId);
  const ids = (spots ?? []).map((s) => s.player_id);
  const pts = new Map<string, number>();
  if (ids.length) {
    const { data: stats } = await db.from("player_stats").select("player_id, pts_ppr").eq("season", season).lte("week", week).in("player_id", ids);
    for (const r of stats ?? []) pts.set(r.player_id, (pts.get(r.player_id) ?? 0) + Number(r.pts_ppr ?? 0));
  }
  const released = (spots ?? []).map((s) => {
    const p = s.nfl_players as { full_name?: string; position?: string; nfl_team?: string } | null;
    return { id: s.player_id, name: p?.full_name ?? "Player", position: p?.position ?? "", team: p?.nfl_team ?? "", points: Math.round((pts.get(s.player_id) ?? 0) * 10) / 10 };
  }).sort((a, b) => b.points - a.points);
  if (!ids.length) return released;
  await db.from("roster_spots").delete().eq("league_id", leagueId).eq("team_id", teamId);
  await db.from("lineup_slots").update({ player_id: null }).eq("league_id", leagueId).in("player_id", ids);
  await db.from("league_waiver_claims").update({ status: "cancelled" } as never).eq("league_id", leagueId).eq("team_id", teamId).eq("status", "pending");
  const w = await import("./waivers.server");
  for (const id of ids) await w.placeOnWaivers(leagueId, id).catch(() => null);
  return released;
}

async function announce(leagueId: string, msg: { title: string; body: string; path: string }) {
  const db = await admin();
  const { data: members } = await db.from("league_members").select("user_id").eq("league_id", leagueId).eq("status", "active");
  const ids = (members ?? []).map((m) => m.user_id).filter(Boolean) as string[];
  if (!ids.length) return;
  const { notify } = await import("./notify.server");
  await notify(ids, "waivers", msg).catch(() => null);
}

/** Tuesday rollover: settle every knockout league's finished week(s), oldest first. */
export async function runAllKnockoutChops() {
  const db = await admin();
  const { data: leagues } = await db.from("leagues").select("id, sport").eq("league_format", "knockout");
  const { currentWeek } = await import("./lineup.server");
  const { week } = await currentWeek();
  const done: Array<{ leagueId: string; week: number; result: unknown }> = [];
  for (const l of (leagues ?? []).filter((x) => !x.sport || x.sport === "nfl")) {
    for (let w = 1; w < week; w++) {
      const result = await runKnockoutChop(l.id, w).catch((e) => ({ error: e instanceof Error ? e.message : "failed" }));
      done.push({ leagueId: l.id, week: w, result });
    }
  }
  return done;
}
