/**
 * Automatic weekly recap.
 *
 * Written from our own league data the first time anyone opens the app after
 * the Tuesday-midnight rollover, then stored so everyone reads the same copy.
 */
import { currentWeek, getScoreboard, getStandings, getTeamWeek, leagueWeeks, snapshotWeekScores } from "./lineup.server";
import { seasonAnchor } from "./season-week";

async function admin() {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  return supabaseAdmin;
}

const r1 = (n: number) => Math.round(n * 10) / 10;

export interface RecapMatchup {
  homeName: string;
  awayName: string;
  homeScore: number;
  awayScore: number;
  winner: string;
  margin: number;
  homeTop: { name: string; points: number } | null;
  awayTop: { name: string; points: number } | null;
  note: string;
}

export interface RecapData {
  season: number;
  week: number;
  matchups: RecapMatchup[];
  closest: string;
  blowout: string;
  awards: { label: string; team: string; detail: string }[];
  standings: { seed: number; name: string; record: string; pointsFor: number; inPlayoffs: boolean }[];
  playoffTeams: number;
  transactions: { kind: string; summary: string }[];
  nextWeek: { week: number; games: { home: string; away: string; homeProj: number; awayProj: number }[]; headline: string };
}

/** Build (and store) the recap for one finished week. */
export async function generateRecap(leagueId: string, season: number, week: number) {
  const db = await admin();

  await snapshotWeekScores(leagueId, week).catch(() => null);

  const board = await getScoreboard(leagueId, week);
  const teamWeeks = new Map<string, Awaited<ReturnType<typeof getTeamWeek>>>();
  for (const t of board.teams) {
    const tw = await getTeamWeek(leagueId, t.id, week).catch(() => null);
    if (tw) teamWeeks.set(t.id, tw);
  }

  const topStarter = (teamId: string) => {
    const tw = teamWeeks.get(teamId);
    if (!tw) return null;
    const starters = tw.slots.filter((s) => s.slot !== "BN" && s.slot !== "IR" && s.player);
    if (!starters.length) return null;
    const best = starters.reduce((a, b) => ((b.player?.points ?? 0) > (a.player?.points ?? 0) ? b : a));
    return best.player ? { name: best.player.name, points: r1(best.player.points) } : null;
  };

  const matchups: RecapMatchup[] = board.games.map((g) => {
    const margin = r1(Math.abs(g.home.actual - g.away.actual));
    const winner = g.home.actual === g.away.actual ? "Tie" : g.home.actual > g.away.actual ? g.home.name : g.away.name;
    const upset =
      (g.home.actual > g.away.actual && g.home.projected < g.away.projected) ||
      (g.away.actual > g.home.actual && g.away.projected < g.home.projected);
    return {
      homeName: g.home.name,
      awayName: g.away.name,
      homeScore: r1(g.home.actual),
      awayScore: r1(g.away.actual),
      winner,
      margin,
      homeTop: topStarter(g.home.id),
      awayTop: topStarter(g.away.id),
      note:
        winner === "Tie"
          ? "Dead even — nobody wins, nobody loses."
          : upset
            ? `${winner} won as the underdog by ${margin}.`
            : margin < 5
              ? `${winner} survived by ${margin}.`
              : margin > 40
                ? `${winner} ran away with it by ${margin}.`
                : `${winner} by ${margin}.`,
    };
  });

  const sortedByMargin = [...matchups].sort((a, b) => a.margin - b.margin);
  const closest = sortedByMargin[0]
    ? `${sortedByMargin[0].winner} edged it by just ${sortedByMargin[0].margin} in ${sortedByMargin[0].awayName} at ${sortedByMargin[0].homeName}.`
    : "No games played.";
  const biggest = sortedByMargin[sortedByMargin.length - 1];
  const blowout = biggest ? `${biggest.winner} handed out a ${biggest.margin}-point beating.` : "No games played.";

  // Awards: team of the week, bench regret, busts, luck.
  const awards: RecapData["awards"] = [];
  const scored = board.games
    .flatMap((g) => [g.home, g.away])
    .map((side) => {
      const tw = teamWeeks.get(side.id);
      const bench = (tw?.slots ?? [])
        .filter((s) => s.slot === "BN" && s.player)
        .map((s) => s.player!)
        .sort((a, b) => b.points - a.points);
      const starters = (tw?.slots ?? []).filter((s) => s.slot !== "BN" && s.slot !== "IR" && s.player).map((s) => s.player!);
      const worstStarter = starters.length ? starters.reduce((a, b) => (b.points - b.projected < a.points - a.projected ? b : a)) : null;
      const bestStarter = starters.length ? starters.reduce((a, b) => (b.points - b.projected > a.points - a.projected ? b : a)) : null;
      const game = board.games.find((g) => g.home.id === side.id || g.away.id === side.id);
      const opponent = game ? (game.home.id === side.id ? game.away : game.home) : null;
      return {
        id: side.id,
        name: side.name,
        actual: side.actual,
        projected: side.projected,
        benchPoints: bench.reduce((t, p) => t + p.points, 0),
        topBench: bench[0] ?? null,
        worstStarter,
        bestStarter,
        won: opponent ? side.actual > opponent.actual : false,
        opponentScore: opponent?.actual ?? 0,
      };
    });

  if (scored.length) {
    const best = scored.reduce((a, b) => (b.actual > a.actual ? b : a));
    awards.push({ label: "Team of the week", team: best.name, detail: `${r1(best.actual)} points, the highest in the league.` });

    const worst = scored.reduce((a, b) => (b.actual < a.actual ? b : a));
    awards.push({ label: "Rough week", team: worst.name, detail: `Only ${r1(worst.actual)} points.` });

    const regret = scored.reduce((a, b) => (b.benchPoints > a.benchPoints ? b : a));
    if (regret.topBench) {
      awards.push({
        label: "Left on the bench",
        team: regret.name,
        detail: `${r1(regret.benchPoints)} bench points, led by ${regret.topBench.name} (${r1(regret.topBench.points)}).`,
      });
    }

    const bestCall = scored.filter((s) => s.bestStarter).reduce(
      (a, b) => ((b.bestStarter!.points - b.bestStarter!.projected) > (a.bestStarter!.points - a.bestStarter!.projected) ? b : a),
      scored.find((s) => s.bestStarter)!,
    );
    if (bestCall?.bestStarter) {
      awards.push({
        label: "Best start",
        team: bestCall.name,
        detail: `${bestCall.bestStarter.name} beat his projection by ${r1(bestCall.bestStarter.points - bestCall.bestStarter.projected)}.`,
      });
    }

    const bust = scored.filter((s) => s.worstStarter).reduce(
      (a, b) => ((b.worstStarter!.points - b.worstStarter!.projected) < (a.worstStarter!.points - a.worstStarter!.projected) ? b : a),
      scored.find((s) => s.worstStarter)!,
    );
    if (bust?.worstStarter) {
      awards.push({
        label: "Biggest bust",
        team: bust.name,
        detail: `${bust.worstStarter.name} missed his projection by ${r1(bust.worstStarter.projected - bust.worstStarter.points)}.`,
      });
    }

    const losers = scored.filter((s) => !s.won);
    if (losers.length) {
      const unlucky = losers.reduce((a, b) => (b.actual > a.actual ? b : a));
      awards.push({ label: "Unluckiest", team: unlucky.name, detail: `Scored ${r1(unlucky.actual)} and still lost.` });
    }
    const winners = scored.filter((s) => s.won);
    if (winners.length) {
      const lucky = winners.reduce((a, b) => (b.actual < a.actual ? b : a));
      awards.push({ label: "Luckiest", team: lucky.name, detail: `Won with just ${r1(lucky.actual)} points.` });
    }
  }

  // Standings + playoff picture
  const standingsRes = await getStandings(leagueId).catch(() => null);
  const { data: settingsRow } = await db.from("league_settings").select("schedule_json").eq("league_id", leagueId).maybeSingle();
  const sched = (settingsRow?.schedule_json ?? {}) as { playoff_teams?: number };
  const playoffTeams = Math.max(2, Math.min(8, sched.playoff_teams ?? 6));
  const standings = (standingsRes?.standings ?? []).map((s) => ({
    seed: s.seed,
    name: s.name,
    record: `${s.wins}-${s.losses}${s.ties ? `-${s.ties}` : ""}`,
    pointsFor: r1(s.pointsFor),
    inPlayoffs: s.seed <= playoffTeams,
  }));

  // Transactions inside the week window
  const anchor = seasonAnchor(season);
  const from = new Date(anchor.getTime() + (week - 1) * 7 * 24 * 60 * 60 * 1000).toISOString();
  const to = new Date(anchor.getTime() + week * 7 * 24 * 60 * 60 * 1000).toISOString();
  const { data: txRows } = await db
    .from("league_transactions")
    .select("kind, summary, created_at")
    .eq("league_id", leagueId)
    .gte("created_at", from)
    .lt("created_at", to)
    .order("created_at", { ascending: false })
    .limit(30);
  const transactions = (txRows ?? []).map((t) => ({ kind: t.kind, summary: t.summary ?? "" }));

  // Week ahead
  const weeks = await leagueWeeks(leagueId);
  const upcoming = Math.min(weeks + 4, week + 1);
  const nextBoard = upcoming > week ? await getScoreboard(leagueId, upcoming).catch(() => null) : null;
  const nextGames = (nextBoard?.games ?? []).map((g) => ({
    home: g.home.name,
    away: g.away.name,
    homeProj: r1(g.home.projected),
    awayProj: r1(g.away.projected),
  }));
  const headlineGame = [...nextGames].sort(
    (a, b) => b.homeProj + b.awayProj - (a.homeProj + a.awayProj),
  )[0];

  const data: RecapData = {
    season,
    week,
    matchups,
    closest,
    blowout,
    awards,
    standings,
    playoffTeams,
    transactions,
    nextWeek: {
      week: upcoming,
      games: nextGames,
      headline: headlineGame
        ? `${headlineGame.away} at ${headlineGame.home} is the game to watch, with ${r1(headlineGame.homeProj + headlineGame.awayProj)} projected points between them.`
        : "Schedule for next week is not set yet.",
    },
  };

  const top = scored.length ? scored.reduce((a, b) => (b.actual > a.actual ? b : a)) : null;
  const headline = top ? `Week ${week}: ${top.name} leads the league with ${r1(top.actual)}` : `Week ${week} recap`;
  const summary = [
    top ? `${top.name} put up the week's best score at ${r1(top.actual)}.` : "",
    closest,
    standings[0] ? `${standings[0].name} holds the top seed at ${standings[0].record}.` : "",
  ]
    .filter(Boolean)
    .join(" ");

  await db
    .from("auto_recaps")
    .upsert(
      { league_id: leagueId, season, week, headline, summary, data: JSON.parse(JSON.stringify(data)), generated_at: new Date().toISOString() },
      { onConflict: "league_id,season,week" },
    );

  // Tell each owner how their week finished, then post the recap itself.
  try {
    const n = await import("./notify.server");
    for (const g of board.games) {
      for (const side of [g.home, g.away] as const) {
        const other = side.id === g.home.id ? g.away : g.home;
        await n
          .notifyMatchupResult({
            leagueId,
            teamId: side.id,
            week,
            won: side.actual > other.actual,
            tie: side.actual === other.actual,
            myScore: side.actual,
            theirScore: other.actual,
            opponentName: other.name,
            topPlayer: topStarter(side.id),
          })
          .catch(() => null);
      }
    }
    await n.notifyRecapPosted({ leagueId, week, headline }).catch(() => null);
  } catch {
    // Alerts never block the recap being written.
  }

  return { headline, summary, data, generatedAt: new Date().toISOString() };
}

/** Read the latest recap, writing it on first request after the week rolls over. */
export async function getRecap(leagueId: string, opts?: { season?: number | undefined; week?: number | undefined }) {
  const db = await admin();
  const now = await currentWeek();
  const season = opts?.season ?? now.season;
  const week = opts?.week ?? now.week - 1;
  if (week < 1) return { recap: null as null | { headline: string; summary: string; data: RecapData; generatedAt: string } };

  const { data: existing } = await db
    .from("auto_recaps")
    .select("headline, summary, data, generated_at")
    .eq("league_id", leagueId)
    .eq("season", season)
    .eq("week", week)
    .maybeSingle();

  if (existing) {
    return {
      recap: {
        headline: existing.headline,
        summary: existing.summary,
        data: existing.data as unknown as RecapData,
        generatedAt: existing.generated_at,
      },
    };
  }

  const built = await generateRecap(leagueId, season, week).catch(() => null);
  return { recap: built };
}

/** Every recap we have for a league, newest first (headlines only). */
export async function listRecaps(leagueId: string) {
  const db = await admin();
  const { data } = await db
    .from("auto_recaps")
    .select("season, week, headline, summary, generated_at")
    .eq("league_id", leagueId)
    .order("season", { ascending: false })
    .order("week", { ascending: false })
    .limit(30);
  return {
    recaps: (data ?? []).map((r) => ({
      season: r.season,
      week: r.week,
      headline: r.headline,
      summary: r.summary,
      generatedAt: r.generated_at,
    })),
  };
}
