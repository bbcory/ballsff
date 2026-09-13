/**
 * Everything the player quick-view card needs, built entirely on our own data:
 * profile, this week's live line, the season point log, the NFL schedule and
 * cached news headlines.
 */
import { DEFAULT_SCORING, type ScoringRules } from "./league-settings";
import { scoreStatLine, type StatLine } from "./scoring";
import { currentWeek } from "./lineup.server";
import { gameStateByTeam } from "./nfl-live.server";

async function admin() {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  return supabaseAdmin;
}

const NEWS_FEED = "https://site.api.espn.com/apis/site/v2/sports/football/nfl/news?limit=50";
const NEWS_MAX_AGE_MS = 15 * 60_000;

export interface NewsItem {
  headline: string;
  summary: string;
  published: string;
  link: string;
}

interface FeedArticle {
  headline?: string;
  description?: string;
  published?: string;
  links?: { web?: { href?: string } };
}

/** Public NFL headlines that mention this player, cached per player. */
async function playerNews(playerId: string, fullName: string): Promise<NewsItem[]> {
  const db = await admin();
  const { data: cached } = await db
    .from("player_news")
    .select("items, fetched_at")
    .eq("player_id", playerId)
    .maybeSingle();
  if (cached && Date.now() - new Date(cached.fetched_at).getTime() < NEWS_MAX_AGE_MS) {
    return (cached.items ?? []) as unknown as NewsItem[];
  }

  let articles: FeedArticle[] = [];
  try {
    const res = await fetch(NEWS_FEED, { headers: { accept: "application/json" } });
    if (!res.ok) throw new Error(String(res.status));
    articles = ((await res.json()) as { articles?: FeedArticle[] }).articles ?? [];
  } catch {
    return (cached?.items ?? []) as unknown as NewsItem[];
  }

  const needle = fullName.toLowerCase();
  const last = needle.split(" ").slice(-1)[0] ?? needle;
  const items: NewsItem[] = articles
    .filter((a) => {
      const hay = `${a.headline ?? ""} ${a.description ?? ""}`.toLowerCase();
      return hay.includes(needle) || (last.length > 4 && hay.includes(last));
    })
    .slice(0, 5)
    .map((a) => ({
      headline: (a.headline ?? "").trim(),
      summary: (a.description ?? "").trim(),
      published: a.published ?? "",
      link: a.links?.web?.href ?? "",
    }));

  await db
    .from("player_news")
    .upsert(
      { player_id: playerId, items: items as unknown as never, fetched_at: new Date().toISOString() },
      { onConflict: "player_id" },
    );
  return items;
}

/** Remaining NFL schedule for a team, from the public season schedule feed. */
async function teamSchedule(abbr: string): Promise<Array<{ week: number; opponent: string; kickoff: string | null }>> {
  if (!abbr) return [];
  try {
    const res = await fetch(
      `https://site.api.espn.com/apis/site/v2/sports/football/nfl/teams/${abbr.toLowerCase()}/schedule`,
      { headers: { accept: "application/json" } },
    );
    if (!res.ok) throw new Error(String(res.status));
    const json = (await res.json()) as {
      events?: Array<{
        week?: { number?: number };
        date?: string;
        competitions?: Array<{
          competitors?: Array<{ homeAway?: string; team?: { abbreviation?: string } }>;
        }>;
      }>;
    };
    return (json.events ?? [])
      .map((e) => {
        const comp = e.competitions?.[0];
        const mine = comp?.competitors?.find((c) => c.team?.abbreviation?.toUpperCase() === abbr.toUpperCase());
        const other = comp?.competitors?.find((c) => c !== mine);
        return {
          week: e.week?.number ?? 0,
          opponent: `${mine?.homeAway === "home" ? "vs" : "@"} ${other?.team?.abbreviation ?? "—"}`,
          kickoff: e.date ?? null,
        };
      })
      .filter((g) => g.week > 0);
  } catch {
    return [];
  }
}

async function leagueScoring(leagueId: string): Promise<ScoringRules> {
  const db = await admin();
  const { data } = await db.from("league_settings").select("scoring_json").eq("league_id", leagueId).maybeSingle();
  return { ...DEFAULT_SCORING, ...((data?.scoring_json ?? {}) as Partial<ScoringRules>) };
}

const POSITION_BASELINE: Record<string, number> = { QB: 17, RB: 10, WR: 9, TE: 7, K: 7, DEF: 7 };

async function playerMatchupGrade(
  position: string,
  opponent: string | null,
  season: number,
  week: number,
  scoring: ScoringRules,
) {
  if (!opponent || week <= 1) return 5;
  const db = await admin();
  const [{ data: players }, { data: priorGames }] = await Promise.all([
    db.from("nfl_players").select("id, nfl_team").eq("position", position),
    db.from("nfl_games").select("week, home_team, away_team").eq("season", season).lt("week", week),
  ]);
  const ids = (players ?? []).map((player) => player.id);
  if (ids.length === 0) return 5;
  const { data: stats } = await db
    .from("player_stats")
    .select("player_id, week, stats_json")
    .eq("season", season)
    .lt("week", week)
    .in("player_id", ids);
  const teamByPlayer = new Map((players ?? []).map((player) => [player.id, player.nfl_team]));
  const opponentByWeekTeam = new Map<string, string>();
  for (const gameRow of priorGames ?? []) {
    opponentByWeekTeam.set(`${gameRow.week}:${gameRow.home_team}`, gameRow.away_team);
    opponentByWeekTeam.set(`${gameRow.week}:${gameRow.away_team}`, gameRow.home_team);
  }
  const samples = (stats ?? [])
    .filter((row) => opponentByWeekTeam.get(`${row.week}:${teamByPlayer.get(row.player_id)}`) === opponent)
    .map((row) => scoreStatLine((row.stats_json ?? {}) as StatLine, position, scoring));
  if (samples.length < 2) return 5;
  const average = samples.reduce((sum, value) => sum + value, 0) / samples.length;
  const baseline = POSITION_BASELINE[position] ?? 7;
  return Math.max(1, Math.min(10, Math.round(5 + ((average - baseline) / Math.max(baseline, 1)) * 5)));
}

export type Availability = "rostered" | "free_agent" | "waivers" | "locked";

export async function getPlayerDetail(leagueId: string, playerId: string, userId: string) {
  const db = await admin();
  const { season, week } = await currentWeek();

  const [{ data: player }, scoring] = await Promise.all([
    db
      .from("nfl_players")
      .select("id, full_name, position, nfl_team, injury_status, status, headshot_url, ppr_rank, proj_ppr, adp_ppr, age, years_exp, number")
      .eq("id", playerId)
      .maybeSingle(),
    leagueScoring(leagueId),
  ]);
  if (!player) throw new Error("That player is not in our database.");

  const [{ data: spot }, { data: myTeam }, { data: waiver }, { data: statRows }, { data: projRow }, games] =
    await Promise.all([
      db
        .from("roster_spots")
        .select("team_id, teams_v2(id, name, owner_user_id)")
        .eq("league_id", leagueId)
        .eq("player_id", playerId)
        .maybeSingle(),
      db.from("teams_v2").select("id, name").eq("league_id", leagueId).eq("owner_user_id", userId).maybeSingle(),
      db
        .from("league_waiver_players")
        .select("waiver_until")
        .eq("league_id", leagueId)
        .eq("player_id", playerId)
        .maybeSingle(),
      db
        .from("player_stats")
        .select("week, stats_json")
        .eq("player_id", playerId)
        .eq("season", season)
        .order("week"),
      db
        .from("player_projections")
        .select("stats_json")
        .eq("player_id", playerId)
        .eq("season", season)
        .eq("week", week)
        .maybeSingle(),
      gameStateByTeam(season, week).catch(() => new Map()),
    ]);

  const game = (games as Map<string, { status: string; period: number; clock: string; secondsRemaining: number; opponent: string; isHome: boolean; kickoff: string | null }>).get(player.nfl_team) ?? null;
  const [news, schedule, matchupGrade] = await Promise.all([
    playerNews(player.id, player.full_name),
    teamSchedule(player.nfl_team),
    playerMatchupGrade(player.position, game?.opponent ?? null, season, week, scoring),
  ]);

  const log = (statRows ?? []).map((r) => ({
    week: r.week,
    points: Math.round(scoreStatLine((r.stats_json ?? {}) as StatLine, player.position, scoring) * 100) / 100,
  }));
  const seasonPoints = Math.round(log.reduce((t, r) => t + r.points, 0) * 100) / 100;

  const thisWeek = log.find((r) => r.week === week)?.points ?? 0;
  const projected =
    Math.round(scoreStatLine((projRow?.stats_json ?? {}) as StatLine, player.position, scoring) * 100) / 100;
  const remainingShare = game && game.status === "in" ? Math.min(1, Math.max(0, game.secondsRemaining / 3600)) : 0;
  const liveProjected =
    game?.status === "post" ? thisWeek : game?.status === "in" ? Math.round((thisWeek + projected * remainingShare) * 100) / 100 : projected;

  const waiverUntil = waiver?.waiver_until ?? null;
  const onWaivers = Boolean(waiverUntil && new Date(waiverUntil).getTime() > Date.now());
  const kickedOff = Boolean(game && game.status !== "pre");
  const availability: Availability = spot ? "rostered" : kickedOff ? "locked" : onWaivers ? "waivers" : "free_agent";

  const owner = (spot?.teams_v2 ?? null) as { id: string; name: string; owner_user_id: string | null } | null;

  let rosterCount = 0;
  let rosterLimit = 0;
  if (myTeam) {
    const { getLeagueSettings } = await import("./engine.server");
    const [{ count }, settings] = await Promise.all([
      db
        .from("roster_spots")
        .select("id", { count: "exact", head: true })
        .eq("league_id", leagueId)
        .eq("team_id", myTeam.id),
      getLeagueSettings(leagueId),
    ]);
    rosterCount = count ?? 0;
    rosterLimit = settings.slots.reduce((sum, s) => sum + s.count, 0);
  }

  return {
    season,
    week,
    player: {
      id: player.id,
      name: player.full_name,
      position: player.position,
      nflTeam: player.nfl_team,
      injury: player.injury_status ?? "",
      status: player.status ?? "",
      headshot: player.headshot_url,
      rank: player.ppr_rank,
      adp: player.adp_ppr,
      age: player.age,
      yearsExp: player.years_exp,
      number: player.number,
    },
    live: {
      points: thisWeek,
      projected,
      liveProjected,
      gameStatus: (game?.status ?? "bye") as "pre" | "in" | "post" | "bye",
      period: game?.period ?? 0,
      clock: game?.clock ?? "",
      kickoff: game?.kickoff ?? null,
      opponent: game ? `${game.isHome ? "vs" : "@"} ${game.opponent}` : "BYE",
      matchupGrade,
    },
    seasonPoints,
    log,
    schedule: schedule.filter((g) => g.week >= week).slice(0, 8),
    news,
    availability,
    waiverUntil,
    owner: owner ? { id: owner.id, name: owner.name, isMine: owner.owner_user_id === userId } : null,
    myTeamId: myTeam?.id ?? null,
    rosterCount,
    rosterLimit,
    rosterFull: Boolean(myTeam) && rosterLimit > 0 && rosterCount >= rosterLimit,
  };
}

export type PlayerDetail = Awaited<ReturnType<typeof getPlayerDetail>>;
