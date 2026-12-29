/**
 * Playoffs: seeding, bracket building and round-by-round advancement.
 * Seeds are snapshotted once the regular season ends so later roster moves
 * can never rewrite history. Bracket games live in schedule_matchups with
 * is_playoff = true and a round_name.
 */
import { currentWeek, getStandings, leagueWeeks, snapshotWeekScores } from "./lineup.server";
import { lockStartedRound, seedOrder, type BracketPair } from "./playoff-mode";

async function admin() {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  return supabaseAdmin;
}

export interface PlayoffConfig {
  teams: number;
  weeks: number[];
}

export async function playoffConfig(leagueId: string): Promise<PlayoffConfig> {
  const db = await admin();
  const { data } = await db.from("league_settings").select("schedule_json").eq("league_id", leagueId).maybeSingle();
  const sched = (data?.schedule_json ?? {}) as { playoff_teams?: number; playoff_weeks?: number[] };
  const regular = await leagueWeeks(leagueId);
  const weeks =
    Array.isArray(sched.playoff_weeks) && sched.playoff_weeks.length > 0
      ? [...sched.playoff_weeks].sort((a, b) => a - b)
      : [regular + 1, regular + 2, regular + 3];
  return { teams: Math.max(2, Math.floor(sched.playoff_teams ?? 6)), weeks };
}

/** How many playoff rounds a field of N teams needs (rounded up to a power of two). */
export function roundsFor(teams: number) {
  return Math.max(1, Math.ceil(Math.log2(Math.max(2, teams))));
}

/** round is 0-based, so the last round (totalRounds - 1) is the Championship. */
export function roundLabel(round: number, totalRounds: number) {
  const left = totalRounds - 1 - round;
  if (left === 0) return "Championship";
  if (left === 1) return "Semifinal";
  if (left === 2) return "Quarterfinal";
  return `Round ${round + 1}`;
}

/**
 * Snapshot the final regular-season order into playoff_seeds.
 * Safe to call more than once: existing seeds are kept unless force is set.
 */
/** Playoff Leagues (playoff-league.server) seed and write their own bracket; the regular-season playoff code must never touch them. */
async function isPlayoffLeague(leagueId: string) {
  const { leagueFormatOf } = await import("./lineup.server");
  return (await leagueFormatOf(leagueId)) === "playoff";
}
const PLAYOFF_LEAGUE_MSG = "Playoff Leagues build their bracket automatically.";

/**
 * Weeks whose games come from ESPN (the linked league; written by espn-import syncEspnFinalScores). The bracket and
 * the consolation builder never rewrite these, and seeds for that league are ESPN's, not ours.
 */
async function espnWeeks(leagueId: string, season: number): Promise<Set<number>> {
  const db = await admin();
  const { data } = await db.from("site_settings").select("value").eq("key", "espn_schedule").maybeSingle();
  const v = (data?.value ?? null) as { leagueId?: string; season?: number; weeks?: number[] } | null;
  return new Set(v?.leagueId === leagueId && v.season === season ? v.weeks ?? [] : []);
}

export async function seedPlayoffs(leagueId: string, opts?: { force?: boolean }) {
  if (await isPlayoffLeague(leagueId)) throw new Error(PLAYOFF_LEAGUE_MSG);
  const db = await admin();
  const { season, week: nowWeek } = await currentWeek();
  if ((await espnWeeks(leagueId, season)).size) return { seeded: 0, alreadySeeded: true as const };
  const { teams: fieldSize } = await playoffConfig(leagueId);
  // Never from unfinished standings: not until the last regular-season week is final (playoff-timing.ts).
  const regular = await leagueWeeks(leagueId);
  const timing = await import("./playoff-timing");
  if (!timing.canSeed(nowWeek, regular)) throw new Error(timing.seedWaitMessage(regular));

  const { data: existing } = await db
    .from("playoff_seeds")
    .select("id")
    .eq("league_id", leagueId)
    .eq("season", season)
    .limit(1);
  if ((existing ?? []).length > 0 && !opts?.force) return { seeded: 0, alreadySeeded: true as const };
  if (opts?.force) await db.from("playoff_seeds").delete().eq("league_id", leagueId).eq("season", season);

  const { standings } = await getStandings(leagueId);
  const rows = standings.slice(0, fieldSize).map((t, i) => ({
    league_id: leagueId,
    season,
    team_id: t.id,
    seed: i + 1,
    bracket: "championship",
  }));
  const consolation = standings.slice(fieldSize).map((t, i) => ({
    league_id: leagueId,
    season,
    team_id: t.id,
    seed: fieldSize + i + 1,
    bracket: "consolation",
  }));
  if (rows.length === 0) throw new Error("No standings to seed from yet.");
  await db.from("playoff_seeds").insert([...rows, ...consolation]);
  return { seeded: rows.length, alreadySeeded: false as const };
}

async function seedsFor(leagueId: string, season: number) {
  const db = await admin();
  const { data } = await db
    .from("playoff_seeds")
    .select("team_id, seed, bracket")
    .eq("league_id", leagueId)
    .eq("season", season)
    .order("seed");
  return data ?? [];
}

async function weekWinner(leagueId: string, week: number, homeId: string, awayId: string) {
  const db = await admin();
  const { data } = await db
    .from("team_week_scores")
    .select("team_id, actual")
    .eq("league_id", leagueId)
    .eq("week", week)
    .in("team_id", [homeId, awayId]);
  const get = (id: string) => Number((data ?? []).find((r) => r.team_id === id)?.actual ?? 0);
  const h = get(homeId);
  const a = get(awayId);
  if (h === 0 && a === 0) return null;
  if (h === a) return homeId; // higher seed is always the home side
  return h > a ? homeId : awayId;
}

async function writeRound(
  leagueId: string,
  week: number,
  round: number,
  totalRounds: number,
  pairs: { home: string; away: string; homeSeed: number; awaySeed: number }[],
) {
  const db = await admin();
  // Leave the consolation games (writeConsolation) alone: they share the playoff weeks.
  await db.from("schedule_matchups").delete().eq("league_id", leagueId).eq("week", week).or("round_name.is.null,round_name.not.ilike.Consolation*");
  if (pairs.length === 0) return;
  await db.from("schedule_matchups").insert(
    pairs.map((p) => ({
      league_id: leagueId,
      week,
      home_team_id: p.home,
      away_team_id: p.away,
      is_playoff: true,
      round_name: roundLabel(round, totalRounds),
      home_seed: p.homeSeed,
      away_seed: p.awaySeed,
    })),
  );
}

/** Whether any NFL game of this week has kicked off. */
async function weekStarted(season: number, week: number) {
  const db = await admin();
  const { data } = await db
    .from("nfl_games")
    .select("id")
    .eq("season", season)
    .eq("week", week)
    .or(`status.neq.pre,kickoff.lte.${new Date().toISOString()}`)
    .limit(1);
  return (data ?? []).length > 0;
}

/** This week's saved championship-bracket games (consolation games left out). */
async function savedRound(leagueId: string, week: number): Promise<BracketPair[]> {
  const db = await admin();
  const { data } = await db
    .from("schedule_matchups")
    .select("home_team_id, away_team_id, home_seed, away_seed, round_name")
    .eq("league_id", leagueId)
    .eq("week", week)
    .eq("is_playoff", true);
  return (data ?? [])
    .filter((r) => !String(r.round_name ?? "").toLowerCase().startsWith("consolation") && r.home_team_id && r.away_team_id)
    .map((r) => ({ home: r.home_team_id as string, away: r.away_team_id as string, homeSeed: Number(r.home_seed ?? 0), awaySeed: Number(r.away_seed ?? 0) }));
}

/**
 * Build (or rebuild) the bracket up to the current week. Round one comes from
 * the seeds; later rounds come from the winners of the week before.
 */
export async function buildPlayoffBracket(leagueId: string) {
  if (await isPlayoffLeague(leagueId)) throw new Error(PLAYOFF_LEAGUE_MSG);
  const db = await admin();
  const { season, week: nowWeek } = await currentWeek();
  const cfg = await playoffConfig(leagueId);
  const seeds = (await seedsFor(leagueId, season)).filter((s) => s.bracket === "championship");
  if (seeds.length < 2) return { rounds: 0, champion: null as string | null };

  const totalRounds = roundsFor(seeds.length);
  const bracketSize = 2 ** totalRounds;
  const seedOf = new Map(seeds.map((s) => [s.team_id, s.seed]));

  // Byes: the top seeds sit out round one when the field is not a power of two.
  const byes = bracketSize - seeds.length;
  const bySeed = [...seeds].sort((a, b) => a.seed - b.seed).map((s) => s.team_id);
  // Standard bracket order (1 v 8, 4 v 5, 2 v 7, 3 v 6): the top seeds only meet in the final,
  // and with byes the 1 seed plays the lowest seed left.
  let slots: (string | null)[] = seedOrder(bracketSize).map((sd) => (sd <= seeds.length ? bySeed[sd - 1]! : null));

  let champion: string | null = null;
  const fromEspn = await espnWeeks(leagueId, season);

  for (let round = 0; round < totalRounds; round++) {
    const week = cfg.weeks[round];
    if (!week) break;

    // The round in bracket order: a team with a bye goes straight through, everyone else plays.
    const entries: ({ bye: string | null } | { pair: BracketPair })[] = [];
    for (let i = 0; i < slots.length; i += 2) {
      const a = slots[i] ?? null;
      const b = slots[i + 1] ?? null;
      if (!a || !b) {
        entries.push({ bye: a ?? b ?? null });
        continue;
      }
      const sa = seedOf.get(a) ?? 99;
      const sb = seedOf.get(b) ?? 99;
      const home = sa <= sb ? a : b;
      const away = home === a ? b : a;
      entries.push({ pair: { home, away, homeSeed: seedOf.get(home) ?? 0, awaySeed: seedOf.get(away) ?? 0 } });
    }

    // Once this week's NFL games have started, the saved pairings stand (Dec 21, 2026): stat corrections to last
    // week land Friday, after Thursday's game, and used to be able to swap a team into or out of the round mid-week.
    const started = fromEspn.has(week) || (week <= nowWeek && (await weekStarted(season, week).catch(() => false)));
    const saved = started ? await savedRound(leagueId, week) : [];
    const locked = started && saved.length > 0;
    if (locked) {
      const kept = lockStartedRound(entries.flatMap((e) => ("pair" in e ? [e.pair] : [])), saved);
      let k = 0;
      for (let n = 0; n < entries.length; n++) if ("pair" in entries[n]!) entries[n] = { pair: kept[k++]! };
    }

    const pairs: BracketPair[] = [];
    const advanced: (string | null)[] = [];
    for (const e of entries) {
      if ("bye" in e) {
        advanced.push(e.bye);
        continue;
      }
      const { home, away } = e.pair;
      pairs.push(e.pair);
      if (week < nowWeek) {
        // (ESPN's own score for a week it supplies stands: syncEspnFinalScores wrote it.)
        if (!fromEspn.has(week)) await snapshotWeekScores(leagueId, week).catch(() => null);
        advanced.push(await weekWinner(leagueId, week, home, away));
      } else {
        advanced.push(null);
      }
    }

    if (!locked) await writeRound(leagueId, week, round, totalRounds, pairs);

    if (advanced.some((t) => t === null) && round < totalRounds - 1) {
      slots = advanced;
      break; // later rounds cannot be filled until this one finishes
    }
    if (round === totalRounds - 1) champion = advanced[0] ?? null;
    slots = advanced;
  }

  await writeConsolation(leagueId).catch(() => null);
  if (champion) await db.from("leagues").update({ status: "complete" }).eq("id", leagueId);
  void byes;
  return { rounds: totalRounds, champion };
}

/** Bracket for the UI: every playoff game with team names and seeds. */
/**
 * The consolation ladder as real matchups (Dec 15, 2026, Cory: "it should essentially act as a regular game
 * like the playoffs"): each game the ladder can know so far is saved in schedule_matchups (is_playoff, round
 * name "Consolation …", seeds), so My Team, Scores and the matchup screens show it like any other game.
 * Rewritten with the bracket (maintainPlayoffs → buildPlayoffBracket). getPlayoffs and the championship code
 * skip these rows (isConsolationRound).
 */
export async function writeConsolation(leagueId: string) {
  const db = await admin();
  const { season, week: nowWeek } = await currentWeek();
  const cfg = await playoffConfig(leagueId);
  const seeds = await seedsFor(leagueId, season);
  const cons = seeds.filter((s) => s.bracket !== "championship");
  if (cons.length < 2 || cfg.weeks.length === 0) return { games: 0 };
  const past = cfg.weeks.filter((w) => w < nowWeek);
  const { data: scores } = past.length
    ? await db.from("team_week_scores").select("team_id, week, actual").eq("league_id", leagueId).in("week", past)
    : { data: [] as { team_id: string; week: number; actual: number }[] };
  const pts = new Map((scores ?? []).map((r) => [`${r.team_id}:${r.week}`, Number(r.actual ?? 0)]));
  const { consolationGames } = await import("./playoff-mode");
  const games = consolationGames({
    seeds: seeds.map((x) => ({ teamId: x.team_id, seed: x.seed, bracket: x.bracket })),
    weeks: cfg.weeks, nowWeek, score: (t, w) => pts.get(`${t}:${w}`) ?? null,
  });
  // Same rule as the championship bracket: a consolation week whose NFL games have started keeps its saved games.
  const { data: savedCons } = await db.from("schedule_matchups").select("week").eq("league_id", leagueId).in("week", cfg.weeks).ilike("round_name", "Consolation%");
  const savedWeeks = new Set((savedCons ?? []).map((r) => Number(r.week)));
  const lockedWeeks = new Set<number>();
  for (const w of await espnWeeks(leagueId, season)) lockedWeeks.add(w);
  for (const w of cfg.weeks) if (w <= nowWeek && savedWeeks.has(w) && (await weekStarted(season, w).catch(() => false))) lockedWeeks.add(w);
  const open = cfg.weeks.filter((w) => !lockedWeeks.has(w));
  if (open.length) await db.from("schedule_matchups").delete().eq("league_id", leagueId).in("week", open).ilike("round_name", "Consolation%");
  const fresh = games.filter((g) => !lockedWeeks.has(g.week));
  if (fresh.length) {
    await db.from("schedule_matchups").insert(fresh.map((g) => ({
      league_id: leagueId, week: g.week, home_team_id: g.home.id, away_team_id: g.away.id,
      is_playoff: true, round_name: g.round, home_seed: g.home.seed, away_seed: g.away.seed,
    })));
  }
  return { games: games.length, locked: lockedWeeks.size };
}

export async function getPlayoffs(leagueId: string) {
  const db = await admin();
  const { season, week: nowWeek } = await currentWeek();
  const cfg = await playoffConfig(leagueId);
  const [{ data: allGames }, { data: teams }, seeds] = await Promise.all([
    db
      .from("schedule_matchups")
      .select("id, week, home_team_id, away_team_id, round_name, home_seed, away_seed")
      .eq("league_id", leagueId)
      .eq("is_playoff", true)
      .order("week"),
    db.from("teams_v2").select("id, name, abbr, logo_url").eq("league_id", leagueId),
    seedsFor(leagueId, season),
  ]);

  const teamById = new Map((teams ?? []).map((t) => [t.id, t]));
  // The championship bracket only: consolation games are saved alongside (writeConsolation).
  const games = (allGames ?? []).filter((g) => !/^consolation/i.test(String(g.round_name ?? "")));
  const weeksPlayed = games.map((g) => g.week).filter((w) => w < nowWeek);
  const { data: scores } = weeksPlayed.length
    ? await db.from("team_week_scores").select("team_id, week, actual").eq("league_id", leagueId).in("week", weeksPlayed)
    : { data: [] };
  const score = (teamId: string, week: number) =>
    Number((scores ?? []).find((s) => s.team_id === teamId && s.week === week)?.actual ?? 0);
  // Teams that missed the playoffs still score each week: the consolation ladder reads these.
  const consolationIds = seeds.filter((s) => s.bracket !== "championship").map((s) => s.team_id as string);
  const pastWeeks = cfg.weeks.filter((w) => w < nowWeek);
  const { data: consScores } = consolationIds.length && pastWeeks.length
    ? await db.from("team_week_scores").select("team_id, week, actual").eq("league_id", leagueId).in("team_id", consolationIds).in("week", pastWeeks)
    : { data: [] as { team_id: string; week: number; actual: number }[] };

  return {
    season,
    week: nowWeek,
    playoffWeeks: cfg.weeks,
    fieldSize: cfg.teams,
    seeded: seeds.length > 0,
    seeds: seeds.map((s) => ({
      seed: s.seed,
      bracket: s.bracket,
      teamId: s.team_id,
      name: teamById.get(s.team_id)?.name ?? "Team",
      logo: teamById.get(s.team_id)?.logo_url ?? null,
    })),
    games: games.map((g) => ({
      id: g.id,
      week: g.week,
      round: g.round_name ?? "Playoffs",
      home: {
        id: g.home_team_id,
        seed: g.home_seed,
        name: teamById.get(g.home_team_id)?.name ?? "Team",
        logo: teamById.get(g.home_team_id)?.logo_url ?? null,
        points: score(g.home_team_id, g.week),
      },
      away: {
        id: g.away_team_id,
        seed: g.away_seed,
        name: teamById.get(g.away_team_id)?.name ?? "Team",
        logo: teamById.get(g.away_team_id)?.logo_url ?? null,
        points: score(g.away_team_id, g.week),
      },
      final: g.week < nowWeek,
    })),
    consolationScores: (consScores ?? []).map((r) => ({ teamId: r.team_id as string, week: r.week as number, points: Number(r.actual ?? 0) })),
  };
}

/**
 * "If the season ended today" bracket. Built from the live standings rather
 * than the snapshotted seeds, with higher seeds projected to win each round.
 */
export async function getProjectedBracket(leagueId: string) {
  const cfg = await playoffConfig(leagueId);
  const { standings, week } = await getStandings(leagueId);
  const field = standings.slice(0, cfg.teams);
  if (field.length < 2) return { week, fieldSize: cfg.teams, weeks: cfg.weeks, rounds: [], champion: null };

  const totalRounds = roundsFor(field.length);
  const bracketSize = 2 ** totalRounds;
  type Entry = { teamId: string; seed: number; name: string; logo: string | null } | null;
  const bySeed: Entry[] = [];
  for (let i = 0; i < bracketSize; i++) {
    const t = field[i];
    bySeed.push(t ? { teamId: t.id, seed: i + 1, name: t.name, logo: t.logo_url ?? null } : null);
  }
  let slots: Entry[] = seedOrder(bracketSize).map((sd) => bySeed[sd - 1] ?? null);

  const rounds: {
    round: number;
    label: string;
    week: number | null;
    games: { home: Entry; away: Entry; bye: boolean }[];
  }[] = [];

  for (let round = 0; round < totalRounds; round++) {
    const games: { home: Entry; away: Entry; bye: boolean }[] = [];
    const next: Entry[] = [];
    for (let i = 0; i < slots.length; i += 2) {
      const a = slots[i] ?? null;
      const b = slots[i + 1] ?? null;
      if (a && !b) {
        games.push({ home: a, away: null, bye: true });
        next.push(a);
        continue;
      }
      if (!a && b) {
        games.push({ home: b, away: null, bye: true });
        next.push(b);
        continue;
      }
      if (!a || !b) {
        next.push(null);
        continue;
      }
      const home = a.seed <= b.seed ? a : b;
      const away = home === a ? b : a;
      games.push({ home, away, bye: false });
      next.push(home); // chalk: the better seed is projected through
    }
    rounds.push({ round, label: roundLabel(round, totalRounds), week: cfg.weeks[round] ?? null, games });
    slots = next;
  }

  return {
    week,
    fieldSize: cfg.teams,
    weeks: cfg.weeks,
    rounds,
    champion: slots[0] ?? null,
  };
}

async function redoEarlySeeds(leagueId: string, season: number, regular: number) {
  const db = await admin();
  if ((await espnWeeks(leagueId, season)).size) return false;
  const { data } = await db.from("playoff_seeds").select("created_at").eq("league_id", leagueId).eq("season", season).order("created_at", { ascending: true }).limit(1);
  const first = (data ?? [])[0] as { created_at: string } | undefined;
  if (!first) return false;
  const cfg = await playoffConfig(leagueId);
  const firstWeek = cfg.weeks[0] ?? regular + 1;
  const { weekStart } = await import("./season-week");
  const { data: games } = await db.from("nfl_games").select("kickoff").eq("season", season).eq("week", firstWeek).lte("kickoff", new Date().toISOString()).limit(1);
  const timing = await import("./playoff-timing");
  const redo = timing.redoEarlySeeds({
    seededAt: Date.parse(first.created_at),
    firstPlayoffWeekStart: weekStart(season, regular + 1).getTime(),
    firstPlayoffKickedOff: (games ?? []).length > 0,
  });
  if (!redo) return false;
  await db.from("playoff_seeds").delete().eq("league_id", leagueId).eq("season", season);
  // The Race to the 1.01 keeps its season numbers for a few hours; drop them so it rebuilds from the new field.
  await db.from("lab_cache").delete().like("key", `pickrace:%:${leagueId}:${season}:%`);
  return true;
}

/**
 * Called by the scheduled job: once the regular season is over, seed the
 * bracket and keep it moving as each playoff week finishes.
 */
export async function maintainPlayoffs(leagueId: string) {
  if (await isPlayoffLeague(leagueId)) return { skipped: true as const };
  const { week: nowWeek, season } = await currentWeek();
  const regular = await leagueWeeks(leagueId);
  if (nowWeek <= regular) return { skipped: true as const };
  // Seeds saved before the regular season ended (Dec 14, 2026: the bracket could be seeded mid-week)
  // are redone once from the final standings, as long as no first-round game has kicked off.
  await redoEarlySeeds(leagueId, season, regular).catch(() => null);
  await seedPlayoffs(leagueId).catch(() => null);
  const res = await buildPlayoffBracket(leagueId);

  try {
    const n = await import("./notify.server");
    const seeds = await seedsFor(leagueId, season);
    await n
      .notifyPlayoffSeeding({
        leagueId,
        seeds: seeds
          .filter((s) => s.bracket === "championship")
          .map((s) => ({ teamId: s.team_id as string, seed: s.seed as number })),
        missed: seeds
          .filter((s) => s.bracket !== "championship")
          .map((s) => s.team_id as string),
      })
      .catch(() => null);

    // Round stakes for this week's games, and eliminations from last week's.
    try {
      const { buildBracketView, playoffSituation } = await import("./playoff-mode");
      const po = await getPlayoffs(leagueId);
      const seedsIn = po.seeds.map((x) => ({ teamId: x.teamId, seed: x.seed, bracket: x.bracket }));
      const view = buildBracketView({
        seeds: seedsIn, weeks: po.playoffWeeks, nowWeek,
        games: po.games.map((g) => ({ week: g.week, round: g.round, final: g.final, home: { id: g.home.id, seed: g.home.seed, points: g.home.points }, away: { id: g.away.id, seed: g.away.seed, points: g.away.points } })),
      });
      for (const s of seedsIn.filter((x) => x.bracket === "championship")) {
        const sit = playoffSituation(view, { myTeamId: s.teamId, nowWeek, regularWeeks: regular, seeds: seedsIn });
        if (sit.myStatus === "alive" && sit.myGame && sit.opponent?.teamId && sit.stakes) {
          await n.notifyPlayoffRound({ leagueId, week: nowWeek, teamId: s.teamId, opponentId: sit.opponent.teamId, label: sit.roundLabel ?? "Playoffs", stakes: sit.stakes }).catch(() => null);
        } else if (sit.myStatus === "eliminated" && sit.eliminatedBy && sit.eliminatedIn && !res.champion) {
          await n.notifyEliminated({ leagueId, teamId: s.teamId, byId: sit.eliminatedBy, label: sit.eliminatedIn, season }).catch(() => null);
        }
      }
    } catch (e) {
      console.error("playoff round alerts", e);
    }

    // The final round only resolves once its games are scored.
    if (res.champion) {
      await n.notifyChampion({ leagueId, teamId: res.champion }).catch(() => null);
    }
  } catch {
    // Alerts never block the bracket.
  }

  return { skipped: false as const, ...res };
}


/** The consolation ladder's result for the current season (football), or null until its last game is final. */
export async function consolationResult(leagueId: string) {
  const [po, { currentWeek }, pm] = await Promise.all([getPlayoffs(leagueId), import("./lineup.server"), import("./playoff-mode")]);
  const { week: nowWeek } = await currentWeek();
  const seeds = po.seeds.map((x) => ({ teamId: x.teamId, seed: x.seed, bracket: x.bracket }));
  if (!seeds.some((x) => x.bracket === "consolation")) return null;
  const scores = new Map((po.consolationScores ?? []).map((r) => [`${r.teamId}:${r.week}`, r.points]));
  const cons = pm.consolationView({ seeds, weeks: po.playoffWeeks, nowWeek, score: (t, w) => scores.get(`${t}:${w}`) ?? null });
  return pm.consolationFinish(cons?.view);
}
