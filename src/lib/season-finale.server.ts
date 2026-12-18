/**
 * Season finale I/O. Once a league's championship is decided, the weekly job
 * (and the nightly sweep) freezes the final results, the Awards Night lineup
 * and every team's Season Wrapped into league_seasons, pays the finale awards
 * once, and tells the league. Site admins can preview a season in progress.
 */
import { pagedQuery } from "@/lib/paged-read";
import { ceremonyOrder, finaleAwards, playoffOutcomes, type CeremonyEntry, type PlayoffGameIn, type SeedIn, type StandingIn } from "./season-finale";
import { buildSeasonWraps, type FinaleView, type LeagueWrap, type TeamWrap } from "./season-wrap";
export type { FinaleView };
import { computeSuperlatives, type SuperlativesInput } from "./superlatives";

/* eslint-disable @typescript-eslint/no-explicit-any */
async function admin() {
  return (await import("@/integrations/supabase/client.server")).supabaseAdmin as any;
}

export interface SeasonFinale {
  season: number;
  sport: string;
  leagueName: string;
  done: boolean;
  championTeamId: string | null;
  runnerUpTeamId: string | null;
  teams: { id: string; name: string; logo: string | null; ownerUserId: string | null }[];
  ceremony: CeremonyEntry[];
  league: LeagueWrap;
  wraps: Record<string, TeamWrap>;
}

/** Normalize either playoff screen shape (football or daily sports) into games + seeds. */
function normalizePlayoffs(p: any): { seeds: SeedIn[]; games: PlayoffGameIn[] } {
  const seeds: SeedIn[] = (p?.seeds ?? []).map((s: any) => ({ teamId: s.teamId, seed: Number(s.seed), bracket: s.bracket ?? "championship" }));
  const games: PlayoffGameIn[] = (p?.games ?? []).map((g: any) => ({
    week: Number(g.week), round: String(g.round ?? "Playoffs"), final: !!g.final,
    home: { id: g.home.id, seed: g.home.seed ?? null, points: Number(g.home.points ?? 0) },
    away: { id: g.away.id, seed: g.away.seed ?? null, points: Number(g.away.points ?? 0) },
  }));
  return { seeds, games };
}

/** Regular-season standings from head-to-head games (wins, then points). */
function standingsFrom(input: SuperlativesInput, regular: number, teamIds: string[]): StandingIn[] {
  const m = new Map(teamIds.map((id) => [id, { teamId: id, w: 0, l: 0, t: 0, pf: 0 }]));
  for (const g of input.games) {
    if (g.week > regular || !input.weeks.includes(g.week)) continue;
    const a = input.score(g.home, g.week)?.actual ?? 0, b = input.score(g.away, g.week)?.actual ?? 0;
    if (a === 0 && b === 0) continue;
    const h = m.get(g.home), w = m.get(g.away);
    if (!h || !w) continue;
    h.pf += a; w.pf += b;
    if (a > b) { h.w++; w.l++; } else if (b > a) { w.w++; h.l++; } else { h.t++; w.t++; }
  }
  const pct = (s: StandingIn) => (s.w + s.t / 2) / Math.max(1, s.w + s.l + s.t);
  return [...m.values()].sort((a, b) => pct(b) - pct(a) || b.pf - a.pf);
}

async function leagueRow(leagueId: string) {
  const db = await admin();
  const { data } = await db.from("leagues").select("id, name, sport, league_format").eq("id", leagueId).maybeSingle();
  return data as { id: string; name: string; sport: string | null; league_format: string | null } | null;
}

export async function buildSeasonFinale(leagueId: string): Promise<SeasonFinale | null> {
  const lg = await leagueRow(leagueId);
  if (!lg) return null;
  const db = await admin();
  const { isDailySport } = await import("./fantasy-sports");
  const sport = lg.sport || "nfl";
  const daily = isDailySport(sport);
  const { data: teamRows } = await db.from("teams_v2").select("id, name, logo_url, owner_user_id").eq("league_id", leagueId);
  const teams = ((teamRows ?? []) as any[]).map((t) => ({ id: t.id as string, name: t.name as string, logo: (t.logo_url ?? null) as string | null, ownerUserId: (t.owner_user_id ?? null) as string | null }));
  if (teams.length < 2) return null;

  let input: SuperlativesInput, season: number, regular: number, playoffsRaw: any;
  if (daily) {
    const h = await import("./hoops.server");
    const { getLeagueSettings } = await import("./engine.server");
    const [lore, settings, po] = await Promise.all([h.hoopsLoreGames(leagueId), getLeagueSettings(leagueId), h.getHoopsPlayoffs(leagueId)]);
    const sc = new Map<string, { actual: number; projected: number }>();
    for (const g of lore.games) {
      sc.set(`${g.home}:${g.week}`, { actual: g.homePts, projected: g.homePts });
      sc.set(`${g.away}:${g.week}`, { actual: g.awayPts, projected: g.awayPts });
    }
    // Playoff scores come from the bracket (lore only covers scheduled matchups).
    for (const g of po?.games ?? []) {
      if (!g.final) continue;
      sc.set(`${g.home.id}:${g.week}`, { actual: Number(g.home.points), projected: Number(g.home.points) });
      sc.set(`${g.away.id}:${g.week}`, { actual: Number(g.away.points), projected: Number(g.away.points) });
    }
    season = lore.season;
    regular = lore.regularWeeks || Math.max(0, ...lore.games.filter((g) => !g.playoff).map((g) => g.week));
    const weeks = [...new Set([...lore.games.map((g) => g.week), ...(po?.games ?? []).filter((g: any) => g.final).map((g: any) => Number(g.week))])].sort((a, b) => a - b);
    input = {
      teams: teams.map((t) => ({ id: t.id, name: t.name })), weeks,
      games: lore.games.filter((g) => !g.playoff).map((g) => ({ week: g.week, home: g.home, away: g.away })),
      score: (id, w) => sc.get(`${id}:${w}`) ?? null, lineup: () => null,
      facts: new Map(), slots: settings.slots, draft: [], trades: [], acquisitions: [], whatIf: [],
    };
    playoffsRaw = po;
  } else {
    const { buildSuperlativesInput } = await import("./superlatives.server");
    const ctx = await buildSuperlativesInput(leagueId);
    input = ctx.input; season = ctx.season; regular = ctx.regular;
    playoffsRaw = await (await import("./playoffs.server")).getPlayoffs(leagueId);
  }

  const { seeds, games } = normalizePlayoffs(playoffsRaw);
  const teamIds = teams.map((t) => t.id);
  const { byTeam, champion, runnerUp, finalGame } = playoffOutcomes(seeds, games, teamIds);
  const standings = standingsFrom(input, regular, teamIds);
  const names = new Map(teams.map((t) => [t.id, t.name]));
  const regWeeks = input.weeks.filter((w) => w <= regular);
  let seasonAwards: ReturnType<typeof computeSuperlatives> = [];
  try { seasonAwards = computeSuperlatives({ ...input, weeks: regWeeks }); } catch (e) { console.error("finale awards", e); }

  const playoffWeeks = [...new Set(games.map((g) => g.week))];
  const finale = finaleAwards({
    names, standings, outcomes: byTeam, champion, runnerUp, finalGame,
    playoffStars: daily ? undefined : (teamId) => {
      const tot = new Map<string, number>();
      for (const w of playoffWeeks) for (const id of input.lineup(teamId, w)?.starters ?? []) tot.set(id, (tot.get(id) ?? 0) + (input.facts.get(id)?.pts[w] ?? 0));
      const best = [...tot.entries()].sort((a, b) => b[1] - a[1])[0];
      return best ? { name: input.facts.get(best[0])?.name ?? "Player", pts: best[1] } : null;
    },
  });
  const ceremony = ceremonyOrder(seasonAwards, finale);
  // Consolation ladder title (every league, Dec 15, 2026): the teams that missed play for it; it shows on the
  // team's Wrapped, the saved standings and next season's waiver bonus (league setting).
  let consolation: { championId: string; runnerUpId: string | null } | null = null;
  if (!daily) consolation = await (await import("./playoffs.server")).consolationResult(leagueId).catch(() => null);
  if (consolation) {
    for (const [id, tag] of [[consolation.championId, "champion"], [consolation.runnerUpId, "runner-up"]] as const) {
      const o = id ? byTeam.get(id) : undefined;
      if (o && o.status === "missed") { o.consolation = tag; if (tag === "champion") o.label = "Consolation champion"; }
    }
  }
  const { teams: wraps, league } = buildSeasonWraps({
    season, leagueName: lg.name, sport, teams: teams.map((t) => ({ id: t.id, name: t.name, logo: t.logo })),
    input, regularWeeks: regular, outcomes: byTeam, awards: seasonAwards, ceremony, standings,
  });
  return { season, sport, leagueName: lg.name, done: !!champion, championTeamId: champion, runnerUpTeamId: runnerUp, teams, ceremony, league: { ...league, consolation }, wraps };
}

/** Cheap check before the heavy build: is the last playoff week behind us? */
async function pastPlayoffs(leagueId: string, sport: string) {
  const { isDailySport } = await import("./fantasy-sports");
  if (isDailySport(sport)) {
    const h = await import("./hoops.server");
    const po = await h.getHoopsPlayoffs(leagueId).catch(() => null);
    return { season: po?.season ?? 0, done: !!po?.bracket?.champion };
  }
  const { currentWeek } = await import("./lineup.server");
  const { playoffConfig } = await import("./playoffs.server");
  const [{ season, week }, cfg] = await Promise.all([currentWeek(), playoffConfig(leagueId)]);
  const { roundsFor } = await import("./playoffs.server");
  const lastWeek = cfg.weeks[Math.min(cfg.weeks.length, roundsFor(cfg.teams)) - 1] ?? cfg.weeks.at(-1) ?? 99;
  return { season, done: week > lastWeek };
}

/**
 * Freeze the season once the champion is known. Idempotent: the row is the
 * marker, and points use awardOnce-style ledger checks.
 */
export async function finalizeSeasonIfDone(leagueId: string, opts?: { force?: boolean }) {
  const lg = await leagueRow(leagueId);
  if (!lg || lg.league_format === "knockout") return { finalized: false as const, reason: "not a bracket league" };
  const sport = lg.sport || "nfl";
  const check = await pastPlayoffs(leagueId, sport);
  if (!check.done && !opts?.force) return { finalized: false as const, reason: "season in progress" };
  const db = await admin();
  const { data: have } = await db.from("league_seasons").select("season").eq("league_id", leagueId).eq("season", check.season).maybeSingle();
  if (have && !opts?.force) return { finalized: false as const, reason: "already final" };

  const f = await buildSeasonFinale(leagueId);
  if (!f?.done) return { finalized: false as const, reason: "no champion yet" };
  const { error } = await db.from("league_seasons").upsert({
    league_id: leagueId, season: f.season, sport: f.sport, champion_team_id: f.championTeamId, runner_up_team_id: f.runnerUpTeamId,
    standings: f.league.standings, ceremony: f.ceremony, league_wrap: f.league, team_wraps: f.wraps, finalized_at: new Date().toISOString(),
  }, { onConflict: "league_id,season" });
  if (error) throw new Error(`league_seasons: ${error.message}`);
  const cons = (f.league as { consolation?: { championId: string } | null }).consolation;
  if (cons?.championId && !have) {
    const champName = f.teams.find((t) => t.id === cons.championId)?.name ?? "A team";
    await db.from("league_transactions").insert({
      league_id: leagueId, kind: "commissioner", summary: `${champName} won the ${f.season} consolation title.`, detail: { season: f.season, consolation: cons },
    }).then(() => null, () => null);
  }

  // Finale awards that pay (Regular Season Champ, Cinderella). Champions are paid by the title reward.
  const owner = new Map(f.teams.map((t) => [t.id, t.ownerUserId]));
  for (const e of f.ceremony) {
    const uid = owner.get(e.teamId);
    if (!uid || e.points <= 0) continue;
    const ref = `${leagueId}:${f.season}:finale:${e.key}`;
    const { data: paid } = await db.from("predict_ledger").select("id").eq("user_id", uid).eq("ref_type", "season_finale").eq("ref_id", ref).limit(1);
    if (!paid?.length) await db.rpc("predict_award", { _uid: uid, _amount: e.points, _reason: `Awards Night: ${e.title}`, _ref_type: "season_finale", _ref_id: ref, _capped: false });
  }

  try {
    const n = await import("./notify.server");
    const ids = [...new Set(f.teams.map((t) => t.ownerUserId).filter((x): x is string => !!x))];
    if (ids.length && (await n.once(`season-finale:${leagueId}:${f.season}`))) {
      const champ = f.teams.find((t) => t.id === f.championTeamId)?.name ?? "Your champion";
      await n.notify(ids, "playoffs", {
        title: `${f.leagueName}: Awards Night is live`,
        body: `${champ} won it all. See every award, then open your Season Wrapped.`,
        path: `/awards-night/${leagueId}`,
      });
    }
  } catch (e) { console.error("finale notify", e); }
  return { finalized: true as const, season: f.season };
}

/**
 * Nightly sweep for leagues whose last playoff week ended without a weekly job
 * running afterwards (daily sports stop queuing once the regular season ends).
 */
export async function sweepSeasonFinales(budgetMs = 40_000) {
  const started = Date.now();
  const db = await admin();
  const { data: leagues } = await pagedQuery(db.from("leagues").select("id, league_format").or("league_format.is.null,and(league_format.neq.knockout,league_format.neq.playoff)"), 2000);
  const { data: done } = await db.from("league_seasons").select("league_id, season").gte("season", new Date().getUTCFullYear() - 1);
  const have = new Set(((done ?? []) as any[]).map((r) => r.league_id));
  let finalized = 0, checked = 0;
  for (const l of (leagues ?? []) as any[]) {
    if (Date.now() - started > budgetMs) break;
    if (have.has(l.id)) continue;
    checked++;
    const r = await finalizeSeasonIfDone(l.id).catch(() => null);
    if (r?.finalized) finalized++;
  }
  return { checked, finalized };
}

/* ------------------------------------------------------------ reads */


export async function getFinaleView(leagueId: string, userId: string, opts: { preview: boolean }): Promise<FinaleView> {
  const db = await admin();
  const lg = await leagueRow(leagueId);
  const { data: teamRows } = await db.from("teams_v2").select("id, name, logo_url, owner_user_id").eq("league_id", leagueId);
  const teams = ((teamRows ?? []) as any[]).map((t) => ({ id: t.id as string, name: t.name as string, logo: (t.logo_url ?? null) as string | null }));
  const myTeamId = ((teamRows ?? []) as any[]).find((t) => t.owner_user_id === userId)?.id ?? null;
  const { data: row } = await db.from("league_seasons").select("*").eq("league_id", leagueId).order("season", { ascending: false }).limit(1).maybeSingle();
  if (row) {
    const wraps = (row.team_wraps ?? {}) as Record<string, TeamWrap>;
    return {
      leagueId, state: "final", season: row.season, leagueName: lg?.name ?? "League", sport: row.sport, championTeamId: row.champion_team_id,
      teams, ceremony: row.ceremony ?? [], league: row.league_wrap ?? null, myWrap: myTeamId ? wraps[myTeamId] ?? null : null, myTeamId, waitingNote: null,
    };
  }
  // Knocked out before the championship is decided (missed the field once the regular season is over, or lost
  // in the bracket): the team's own Wrapped opens now instead of waiting for the final (Dec 14, 2026, Cory).
  // Only the team's own story; Awards Night and the league slides still wait for the champion.
  if (myTeamId && (lg?.sport ?? "nfl") === "nfl" && (await teamIsOut(leagueId, myTeamId).catch(() => false))) {
    const { durableFeed } = await import("./lab-cache.server");
    const { currentWeek } = await import("./lineup.server");
    const { week } = await currentWeek();
    const f = await durableFeed<SeasonFinale | null>(`finale-early:v1:${leagueId}:${week}`, 30 * 60_000, 24 * 3600_000, () => buildSeasonFinale(leagueId));
    const wrap = f?.wraps[myTeamId] ?? null;
    if (f && wrap) {
      return {
        leagueId, state: "early", season: f.season, leagueName: f.leagueName, sport: f.sport, championTeamId: null, teams,
        ceremony: [], league: null, myWrap: wrap, myTeamId,
        waitingNote: "Awards Night opens the moment your championship is decided. Your own Season Wrapped is ready now.",
      };
    }
  }
  if (opts.preview) {
    const { durableFeed } = await import("./lab-cache.server");
    const f = await durableFeed<SeasonFinale | null>(`finale-preview:v1:${leagueId}`, 30 * 60_000, 24 * 3600_000, () => buildSeasonFinale(leagueId));
    if (f) {
      return {
        leagueId, state: "preview", season: f.season, leagueName: f.leagueName, sport: f.sport, championTeamId: f.championTeamId, teams,
        ceremony: f.ceremony, league: f.league, myWrap: myTeamId ? f.wraps[myTeamId] ?? Object.values(f.wraps)[0] ?? null : Object.values(f.wraps)[0] ?? null, myTeamId, waitingNote: null,
      };
    }
  }
  return {
    leagueId, state: "waiting", season: new Date().getFullYear(), leagueName: lg?.name ?? "League", sport: lg?.sport ?? "nfl", championTeamId: null, teams,
    ceremony: [], league: null, myWrap: null, myTeamId, waitingNote: "Awards Night and Season Wrapped open the moment your championship is decided.",
  };
}

/** Finished seasons the user can open a Wrapped for, newest first. */
export async function listMyFinales(userId: string) {
  const db = await admin();
  const { data: mine } = await db.from("teams_v2").select("id, league_id, name").eq("owner_user_id", userId);
  const leagueIds = [...new Set(((mine ?? []) as any[]).map((t) => t.league_id as string))];
  if (!leagueIds.length) return [];
  const [{ data: rows }, { data: leagues }, { data: views }] = await Promise.all([
    db.from("league_seasons").select("league_id, season, sport, champion_team_id, finalized_at").in("league_id", leagueIds).order("season", { ascending: false }),
    db.from("leagues").select("id, name").in("id", leagueIds),
    db.from("season_finale_views").select("league_id, season, awards_seen_at, wrapped_seen_at").eq("user_id", userId),
  ]);
  const ln = new Map(((leagues ?? []) as any[]).map((l) => [l.id, l.name as string]));
  const seen = new Map(((views ?? []) as any[]).map((v) => [`${v.league_id}:${v.season}`, v]));
  const myTeam = new Map(((mine ?? []) as any[]).map((t) => [t.league_id as string, t.id as string]));
  return ((rows ?? []) as any[]).map((r) => {
    const v = seen.get(`${r.league_id}:${r.season}`);
    return {
      leagueId: r.league_id as string, season: r.season as number, sport: r.sport as string, leagueName: ln.get(r.league_id) ?? "League",
      champion: r.champion_team_id === myTeam.get(r.league_id), finalizedAt: r.finalized_at as string,
      awardsSeen: !!v?.awards_seen_at, wrappedSeen: !!v?.wrapped_seen_at,
    };
  });
}

export async function markFinaleSeen(userId: string, leagueId: string, season: number, what: "awards" | "wrapped") {
  const db = await admin();
  const col = what === "awards" ? "awards_seen_at" : "wrapped_seen_at";
  await db.from("season_finale_views").upsert({ user_id: userId, league_id: leagueId, season, [col]: new Date().toISOString() }, { onConflict: "user_id,league_id,season" });
}

/**
 * Is this team's season over while the playoffs go on? Football only: the regular season is over (the app's
 * week is past it) and the team either isn't in the championship field or lost a finished bracket game.
 * Same rules as the playoff screens (playoff-mode playoffSituation).
 */
/** Which of these teams are out (missed the field, or lost a finished bracket game): one bracket read for all. */
export async function teamsOut(leagueId: string, teamIds: string[]): Promise<Set<string>> {
  const [{ currentWeek, leagueWeeks }, playoffs, { buildBracketView, playoffSituation }] = await Promise.all([
    import("./lineup.server"), import("./playoffs.server"), import("./playoff-mode"),
  ]);
  const [{ week: nowWeek }, regular] = await Promise.all([currentWeek(), leagueWeeks(leagueId)]);
  const none = new Set<string>();
  if (nowWeek <= regular || !teamIds.length) return none;
  const po = await playoffs.getPlayoffs(leagueId);
  const seedsIn = po.seeds.map((x) => ({ teamId: x.teamId, seed: x.seed, bracket: x.bracket }));
  if (!seedsIn.some((x) => x.bracket === "championship")) return none;
  const view = buildBracketView({
    seeds: seedsIn, weeks: po.playoffWeeks, nowWeek,
    games: po.games.map((g) => ({ week: g.week, round: g.round, final: g.final, home: { id: g.home.id, seed: g.home.seed, points: g.home.points }, away: { id: g.away.id, seed: g.away.seed, points: g.away.points } })),
  });
  const out = new Set<string>();
  for (const teamId of new Set(teamIds)) {
    const sit = playoffSituation(view, { myTeamId: teamId, nowWeek, regularWeeks: regular, seeds: seedsIn });
    if (sit.myStatus === "missed" || sit.myStatus === "eliminated") out.add(teamId);
  }
  return out;
}

export async function teamIsOut(leagueId: string, teamId: string): Promise<boolean> {
  return (await teamsOut(leagueId, [teamId])).has(teamId);
}
