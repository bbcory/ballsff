import { liveInjuryCode, situationalLiveProjection } from "./live-projection";
/**
 * Everything the player quick-view card needs, built entirely on our own data:
 * profile, this week's live line, the season point log, the NFL schedule and
 * cached news headlines.
 */
import type { DailyDetailExtras } from "./player-detail-daily.server";
import type { DailySport } from "./fantasy-sports";
import { DEFAULT_SCORING, type ScoringRules } from "./league-settings";
import { scoreStatLine, type StatLine, scoreProjection } from "./scoring";
import { currentWeek } from "./lineup.server";
import { gameStateByTeam, type TeamGameState } from "./nfl-live.server";
import { ensureDvp, getGradeTableFast, type GradeTable, type MatchupGradeDetail } from "./matchup-grade.server";
import { formatStatLine } from "./stat-line";
import { fetchWithTimeout } from "./http-timeout.server";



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
export async function playerNews(playerId: string, fullName: string): Promise<NewsItem[]> {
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
    // One copy of the headlines feed for everyone (5 min), not one download per player card.
    const { durableFeed } = await import("./lab-cache.server");
    articles = await durableFeed("nfl-news-feed:v1", 5 * 60_000, 6 * 3_600_000, async () => {
      const res = await fetchWithTimeout(NEWS_FEED, { headers: { accept: "application/json" } });
      if (!res.ok) throw new Error(String(res.status));
      return (((await res.json()) as { articles?: FeedArticle[] }).articles ?? []).map((a) => ({ headline: a.headline, description: a.description, published: a.published, links: { web: { href: a.links?.web?.href } } })) as FeedArticle[];
    });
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

async function leagueScoring(leagueId: string): Promise<ScoringRules> {
  const db = await admin();
  const { data } = await db.from("league_settings").select("scoring_json").eq("league_id", leagueId).maybeSingle();
  return { ...DEFAULT_SCORING, ...((data?.scoring_json ?? {}) as Partial<ScoringRules>) };
}

export interface OutlookWeek {
  week: number;
  opponent: string;
  bye: boolean;
  projected: number;
  grade: number | null;
  gradeDetail: MatchupGradeDetail | null;
  /** Kickoff time when the game is on the stored schedule. */
  kickoff?: string | null;
  /** "bb" = our model (this week, next week, the nightly look-ahead); "feed" = the outside week feed. */
  source?: "bb" | "feed";
}

interface WeekProjection {
  week?: number;
  opponent?: string | null;
  is_away_team?: boolean | null;
  stats?: Record<string, number> | null;
}

/**
 * Week-by-week outlook straight from the public per-player projection feed:
 * opponent, bye weeks and a league-scored projection. The matchup grade comes
 * from how that opponent defends this player's position.
 */
async function playerOutlook(
  sleeperId: string,
  position: string,
  season: number,
  scoring: ScoringRules,
  grades: GradeTable,
  /** The team's real schedule by week ("bye" when the league plays that week and the team doesn't). */
  known: Map<number, { opponent: string; away: boolean; kickoff?: string | null } | "bye">,
): Promise<OutlookWeek[]> {
  if (!sleeperId) return [];
  let weeks: Record<string, WeekProjection | null>;
  try {
    // Kept in the shared cache (30 min fresh, a day while refreshing) so the card doesn't
    // wait on the outside feed every time it opens.
    const { durableFeed } = await import("./lab-cache.server");
    weeks = await durableFeed(`player-outlook:v1:${season}:${sleeperId}`, 30 * 60_000, 86_400_000, async () => {
      const res = await fetchWithTimeout(
        `https://api.sleeper.app/projections/nfl/player/${sleeperId}?season_type=regular&season=${season}&grouping=week`,
        { headers: { accept: "application/json" } },
      );
      if (!res.ok) throw new Error(String(res.status));
      const raw = (await res.json()) as Record<string, WeekProjection | null>;
      return Object.fromEntries(Object.entries(raw ?? {}).map(([k, v]) => [k, v ? { week: v.week, opponent: v.opponent, is_away_team: v.is_away_team, stats: v.stats } : null])) as Record<string, WeekProjection | null>;
    });
  } catch {
    return [];
  }

  return Object.entries(weeks ?? {})
    .flatMap(([key, value]) => {
      const week = Number(value?.week ?? key);
      // The feed sends nothing for a week when it has no projection for the player (a backup,
      // an injured player). That is not a bye: only the real schedule can say so.
      const real = known.get(week);
      if (!value && !real) return [];
      const bye = !value && real === "bye";
      const projected = value?.stats
        ? Math.round(scoreStatLine(value.stats as StatLine, position, scoring) * 100) / 100
        : 0;
      const fromSchedule = real && real !== "bye" ? real : null;
      const away = value?.is_away_team ?? fromSchedule?.away ?? false;
      const code = (value?.opponent ?? fromSchedule?.opponent ?? "").toUpperCase();
      return [{
        week,
        bye,
        projected,
        opponent: bye ? "BYE" : `${away ? "@" : "vs"} ${code || "—"}`,
        grade: bye || !code ? null : grades.grade(code, position, !away),
        gradeDetail: bye || !code ? null : grades.detail(code, position, !away),
        kickoff: fromSchedule?.kickoff ?? null,
      }];
    })
    .filter((row) => row.week > 0)
    .sort((a, b) => a.week - b.week);
}



export type Availability = "rostered" | "free_agent" | "waivers" | "locked";

export async function getPlayerDetail(leagueId: string, playerId: string, userId: string) {
  const db = await admin();
  const [{ season, week }, { data: player }, scoring] = await Promise.all([
    currentWeek(),
    db
      .from("nfl_players")
      .select("id, full_name, position, nfl_team, injury_status, status, headshot_url, ppr_rank, proj_ppr, adp_ppr, age, years_exp, number, external_id, external_source, espn_id")
      .eq("id", playerId)
      .maybeSingle(),
    leagueScoring(leagueId),
  ]);
  if (!player) throw new Error("That player is not in our database.");

  // Everything below starts at once (Nov 24, 2026: the card was waiting on these one after another).
  void import("./background.server").then(({ runInBackground }) => { if (!runInBackground(() => ensureDvp(season, week))) void ensureDvp(season, week).catch(() => null); }).catch(() => null);
  const gradesP = getGradeTableFast(season, scoring, week);
  const slateP = player.nfl_team
    ? db.from("nfl_games").select("week, home_team, away_team, kickoff, home_score, away_score, status, external_id").eq("season", season).lte("week", 18).then((r) => r.data ?? [])
    : Promise.resolve([]);
  const newsP = playerNews(player.id, player.full_name).catch(() => [] as NewsItem[]);
  const lockP = player.nfl_team ? import("./waivers.server").then((w) => w.gameLockedUntil("nfl", playerId, leagueId)).catch(() => null) : Promise.resolve(null);
  const settingsP = import("./engine.server").then((m) => m.getLeagueSettings(leagueId)).catch(() => null);
  // Expected return for an injured player, shown at the top of the card (Nov 29, 2026, Cory).
  const injuryP = player.injury_status && player.espn_id
    ? capped(injuryReturnFor(String(player.espn_id), player.injury_status, newsP), 1_800, null)
    : Promise.resolve(null);

  const [{ data: spot }, { data: myTeam }, { data: waiver }, { data: statRows }, { data: projRow }, games, { data: draftRow }, appProj] =
    await Promise.all([
      db
        .from("roster_spots")
        .select("team_id, teams_v2(id, name, owner_user_id)")
        .eq("league_id", leagueId)
        .eq("player_id", playerId)
        .maybeSingle(),
      (await import("./team-access.server")).myTeamInLeague<{ id: string; name: string }>(leagueId, userId, "id, name").then((t) => ({ data: t })),
      db
        .from("league_waiver_assets")
        .select("waiver_until")
        .eq("league_id", leagueId)
        .eq("asset_sport", "nfl")
        .eq("player_key", playerId)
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
      db
        .from("draft_picks_v2")
        .select("round, pick_in_round, overall_pick, team_id, teams_v2(name)")
        .eq("league_id", leagueId)
        .eq("player_id", playerId)
        .order("picked_at", { ascending: false })
        .limit(1)
        .maybeSingle(),
      // Same engine and rules the league's matchups use, so numbers match everywhere.
      // No short time limit and no silent swap to the outside feed (Dec 12, 2026: the card showed 3.2
      // for a player My Team and the Lab had at 4.7, because this read was cut off at 2 seconds and the
      // card then showed the feed's raw number). One row by id; a failure is retried once.
      (async () => {
        const m = await import("./projection.server");
        if (!(await m.leagueUsesAppProjections(leagueId).catch(() => true))) return { map: new Map(), known: true, feedLeague: true };
        for (let i = 0; i < 2; i += 1) {
          try { return { map: await m.appProjections(season, week, scoring, [playerId]), known: true, feedLeague: false }; } catch { /* retry */ }
        }
        return { map: new Map(), known: false, feedLeague: false };
      })(),
    ]);

  const game = (games as Map<string, TeamGameState>).get(player.nfl_team) ?? null;
  const [grades, slate] = await Promise.all([gradesP, slateP]);
  // The team's real schedule from stored games: who it plays, and true byes (the week has a full
  // slate stored and this team isn't in it).
  const known = new Map<number, { opponent: string; away: boolean; kickoff?: string | null } | "bye">();
  /** His team's finished games by week, for the game log (opponent, result, box score link). */
  const played = new Map<number, { opponent: string; away: boolean; result: string; score: string; gameId: string }>();
  if (player.nfl_team) {
    const perWeek = new Map<number, number>();
    for (const g of slate) {
      perWeek.set(g.week, (perWeek.get(g.week) ?? 0) + 1);
      const home = g.home_team === player.nfl_team;
      if (!home && g.away_team !== player.nfl_team) continue;
      known.set(g.week, { opponent: home ? g.away_team : g.home_team, away: !home, kickoff: g.kickoff });
      const us = home ? g.home_score : g.away_score, them = home ? g.away_score : g.home_score;
      const done = g.status === "post";
      played.set(g.week, { opponent: home ? g.away_team : g.home_team, away: !home, result: done ? (us > them ? "W" : us < them ? "L" : "T") : "", score: done || g.status === "in" ? `${us}-${them}` : "", gameId: g.external_id ?? "" });
    }
    for (const [w, n] of perWeek) if (n >= 10 && !known.has(w)) known.set(w, "bye");
  }
  // Our own numbers for the weeks ahead: next week's saved run and the nightly look-ahead.
  const bbAheadP: Promise<Map<number, number>> = capped((async () => {
    const out = new Map<number, number>();
    if (week >= 18) return out;
    const later = Array.from({ length: Math.max(0, 18 - (week + 1)) }, (_, i) => week + 2 + i);
    const [nextRun, ahead] = await Promise.all([
      import("./projection.server").then((m) => m.appProjections(season, week + 1, scoring, [playerId])).catch(() => new Map()),
      import("./projection-ahead.server").then((m) => m.aheadForPlayer(season, later, playerId)).catch(() => new Map()),
    ]);
    const n = (nextRun as Map<string, { points: number }>).get(playerId);
    if (n) out.set(week + 1, Math.round(n.points * 100) / 100);
    for (const [w, row] of ahead as Map<number, { s: Record<string, number> }>) out.set(w, Math.round(scoreStatLine(row.s as StatLine, player.position, scoring) * 100) / 100);
    return out;
  })(), 1_500, new Map<number, number>());
  const [news, outlook, injuryRaw, bbAhead] = await Promise.all([
    capped(newsP, 1_500, [] as NewsItem[]),
    capped(playerOutlook(
      player.external_source === "sleeper" ? player.external_id : "",
      player.position,
      season,
      scoring,
      grades,
      known,
    ), 2_500, [] as OutlookWeek[]),
    injuryP,
    bbAheadP,
  ]);
  // Which NFL week he'd be back for: his team's first game on or after the return date.
  const teamGames = [...known.entries()]
    .filter((e): e is [number, { opponent: string; away: boolean; kickoff?: string | null }] => e[1] !== "bye" && Boolean(e[1].kickoff))
    .sort((a, b) => a[0] - b[0]);
  const injuryReturn = injuryRaw
    ? (() => {
        const backWeek = injuryRaw.newsWeek ?? (injuryRaw.earliest
          ? teamGames.find(([w, g]) => w >= week && g.kickoff!.slice(0, 10) >= injuryRaw.earliest!)?.[0] ?? null
          : null);
        // NFL injured reserve: a player must miss at least four games. When nobody has given a
        // timeline, the first week he's allowed back is still a real fact.
        let irWeek: number | null = null;
        if (injuryRaw.ir && injuryRaw.since) {
          const missed = teamGames.filter(([, g]) => g.kickoff!.slice(0, 10) >= injuryRaw.since!);
          irWeek = missed[4]?.[0] ?? null;
        }
        const noTimeline = injuryRaw.basis === "none" && !injuryRaw.seasonOver;
        return {
          ...injuryRaw,
          week: backWeek ?? (noTimeline ? irWeek : null),
          irWeek,
          label: noTimeline && irWeek ? (irWeek <= week ? "Allowed back from IR now; no return date given" : `Allowed back from IR in Week ${irWeek} at the earliest`) : injuryRaw.label,
          source: noTimeline && irWeek ? "No timeline reported. NFL rule: four games minimum on IR, counted from when he went on IR." : injuryRaw.source,
        };
      })()
    : null;
  const matchupGrade =
    (game ? grades.grade(game.opponent, player.position, game.isHome) : null) ??
    outlook.find((row) => row.week === week)?.grade ??
    null;
  const matchupDetail =
    (game ? grades.detail(game.opponent, player.position, game.isHome) : null) ??
    outlook.find((row) => row.week === week)?.gradeDetail ??
    null;




  const log = (statRows ?? []).map((r) => {
    const g = played.get(r.week);
    return {
      week: r.week,
      points: Math.round(scoreStatLine((r.stats_json ?? {}) as StatLine, player.position, scoring) * 100) / 100,
      statLine: formatStatLine((r.stats_json ?? {}) as StatLine, player.position),
      opponent: g ? `${g.away ? "@" : "vs"} ${g.opponent}` : "",
      result: g?.result ?? "",
      score: g?.score ?? "",
      gameId: g?.gameId ?? "",
    };
  });
  const seasonPoints = Math.round(log.reduce((t, r) => t + r.points, 0) * 100) / 100;

  const thisWeek = log.find((r) => r.week === week)?.points ?? 0;
  const appRead = appProj as { map: Map<string, { points: number; builtAt?: string | null; version?: string | null; contributions: Record<string, unknown> | null }>; known: boolean; feedLeague: boolean };
  const app = appRead.map.get(playerId);
  const feedPoints = Math.round(scoreProjection((projRow?.stats_json ?? {}) as StatLine, player.position, scoring) * 100) / 100;
  // Same rule as My Team and matchups (lineup.server rosterWithPoints): a quarterback the model
  // had as the backup who is actually playing gets a starter's number.
  const projected = (await import("./projection-selection")).playingQbProjection({
    position: player.position,
    // The one rule every weekly screen uses (projection-selection): not playing = 0, our number when
    // we have one, the feed only when our model has no row for him at all.
    projected: Math.round((await import("./projection-selection")).selectWeeklyProjection({
      position: player.position, team: player.nfl_team ?? "", injury: player.injury_status, onBye: !game && (games as Map<string, TeamGameState>).size > 0,
      appPoints: app?.points, appKnown: Boolean(app), feedStats: (projRow?.stats_json ?? null) as StatLine | null, scoring,
      prior: log.filter((r) => r.week < week).map((r) => r.points),
    }) * 100) / 100,
    feedPoints,
    passAttempts: Number((((statRows ?? []).find((r) => r.week === week)?.stats_json ?? {}) as Record<string, number>)["pass_att"] ?? 0),
  });
  // Same situational engine as My Team / matchups so every screen agrees.
  const liveProjected =
    game?.status === "post" ? thisWeek : game?.status === "in" ? situationalLiveProjection({ points: thisWeek, projected, position: player.position, game, liveInjury: liveInjuryCode(((statRows ?? []).find((r) => r.week === week)?.stats_json ?? undefined) as Record<string, number> | undefined) }).liveProjected : projected;

  // A free agent whose team already played this week is on waivers until the league's clear day
  // (same rule the add checks), so the card offers a claim instead of an add that fails.
  let waiverUntil = waiver?.waiver_until && new Date(waiver.waiver_until).getTime() > Date.now() ? waiver.waiver_until : null;
  if (!spot && player.nfl_team) {
    const lock = await lockP;
    if (lock && (!waiverUntil || lock > waiverUntil)) waiverUntil = lock;
  }
  const onWaivers = Boolean(waiverUntil && new Date(waiverUntil).getTime() > Date.now());
  const kickedOff = Boolean(game && game.status !== "pre");
  const availability: Availability = spot ? "rostered" : onWaivers ? "waivers" : kickedOff ? "locked" : "free_agent";

  const owner = (spot?.teams_v2 ?? null) as { id: string; name: string; owner_user_id: string | null } | null;

  let rosterCount = 0;
  let rosterLimit = 0;
  if (myTeam) {
    const [{ count }, settings] = await Promise.all([
      db
        .from("roster_spots")
        .select("id", { count: "exact", head: true })
        .eq("league_id", leagueId)
        .eq("team_id", myTeam.id),
      settingsP,
    ]);
    rosterCount = count ?? 0;
    rosterLimit = (settings?.slots ?? []).reduce((sum, s) => sum + s.count, 0);
  }

  return {
    injuryReturn,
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
      espnId: (player.espn_id as string | null) ?? null,
      rank: player.ppr_rank,
      adp: player.adp_ppr,
      age: player.age,
      yearsExp: player.years_exp,
      number: player.number,
    },
    why: projectionWhy(app ?? null, { feedLeague: appRead.feedLeague, readFailed: !appRead.known, feedPoints, notPlaying: (await import("./injury-status")).notPlaying(player.injury_status) }),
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
      matchupDetail,
      statLine: formatStatLine(
        ((statRows ?? []).find((r) => r.week === week)?.stats_json ?? {}) as StatLine,
        player.position,
      ),
      isRedZone: game?.isRedZone ?? false,
      gameScore: game ? `${game.awayTeam} ${game.awayScore}-${game.homeScore} ${game.homeTeam}` : "",
      gameId: game?.gameId ?? "",
    },

    seasonPoints,
    log,
    // This week = the league's own projection (same as My Team); next week = our saved model
    // run; weeks after that = the nightly look-ahead (projection-ahead.server). The outside
    // week feed only fills a week we haven't built.
    schedule: outlook.filter((g) => g.week >= week).map((g): OutlookWeek => {
      if (g.bye) return g;
      if (g.week === week) return { ...g, projected, source: "bb" };
      const bb = bbAhead.get(g.week);
      return bb != null ? { ...g, projected: bb, source: "bb" } : { ...g, source: "feed" };
    }),
    news,
    availability,
    waiverUntil,
    owner: owner ? { id: owner.id, name: owner.name, isMine: owner.id === myTeam?.id } : null,
    myTeamId: myTeam?.id ?? null,
    draft: draftRow
      ? {
          round: draftRow.round,
          pick: draftRow.pick_in_round,
          overall: draftRow.overall_pick,
          team: ((draftRow.teams_v2 as { name: string } | null)?.name) ?? "",
        }
      : null,
    rosterCount,
    rosterLimit,
    rosterFull: Boolean(myTeam) && rosterLimit > 0 && rosterCount >= rosterLimit,
    sport: "nfl" as "nfl" | DailySport,
    /** Filled only for basketball, hockey, baseball and college (player-detail-daily.server.ts). */
    daily: null as DailyDetailExtras | null,
  };
}

export type PlayerDetail = Awaited<ReturnType<typeof getPlayerDetail>>;


/**
 * A promise that answers within `ms`: past that the fallback is used and the work keeps
 * running after the reply (it fills the shared caches, so the next open has it).
 */
async function capped<T>(p: Promise<T>, ms: number, fallback: T): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const late = new Promise<T>((resolve) => { timer = setTimeout(() => resolve(fallback), ms); });
  const safe = p.catch(() => fallback);
  const out = await Promise.race([safe, late]);
  if (timer) clearTimeout(timer);
  if (out === fallback) {
    void import("./background.server").then(({ runInBackground }) => runInBackground(() => safe)).catch(() => null);
  }
  return out;
}

/** The expected-return read for an injured player: the team's date when given, else a typical range. */
async function injuryReturnFor(espnId: string, status: string, newsP: Promise<NewsItem[]>) {
  const [{ getStatusBoard }, { injuryOutlook }, { matchInjury }, { statusLevel }] = await Promise.all([
    import("./status-board.server"),
    import("./injury-outlook"),
    import("./injury-library"),
    import("./status-board"),
  ]);
  const db = await admin();
  const [board, { data: stint }] = await Promise.all([
    getStatusBoard("nfl").catch(() => []),
    db.from("injury_stints").select("started_on").eq("sport", "nfl").eq("athlete_id", espnId).is("returned_on", null).order("started_on", { ascending: false }).limit(1).maybeSingle(),
  ]);
  const row = board.find((r) => r.athleteId === espnId) ?? null;
  const level = row?.level ?? statusLevel(status);
  if (!level || level === "probable") return null;
  const text = row ? `${row.status} ${row.reason} ${row.detail}` : status;
  const o = injuryOutlook({
    key: row ? matchInjury(row.reason, row.detail)?.key ?? null : null,
    sport: "nfl",
    level,
    status: row?.status ?? status,
    text,
    since: (stint as { started_on?: string } | null)?.started_on ?? null,
    returnDate: row?.returnDate || null,
  });
  const ir = /injured reserve|^ir$|\bir\b/i.test(row?.status ?? status);
  // News: a timeline reported by the team or reporters, and when he went on IR (Nov 29, 2026).
  const news = await Promise.race([newsP, new Promise<NewsItem[]>((r) => setTimeout(() => r([]), 900))]).catch(() => [] as NewsItem[]);
  const { timelineFromNews, irPlacedOn } = await import("./injury-timeline");
  const since = (stint as { started_on?: string } | null)?.started_on ?? (ir ? irPlacedOn(news) : null);
  const base = { label: o.label, short: o.short, source: o.source, earliest: o.earliest, latest: o.latest, seasonOver: o.seasonOver, injury: row?.reason ?? "", basis: o.basis as string, ir, since, newsWeek: null as number | null };
  if (o.basis !== "team") {
    const t = timelineFromNews(news);
    if (t) {
      const day = (iso: string) => new Date(`${iso}T12:00:00Z`).toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "UTC" });
      const reported = `Reported ${day(t.published.slice(0, 10))}: "${t.quote}"`;
      if (t.seasonOver) return { ...base, seasonOver: true, label: "Out for the season", short: "Season", source: reported, basis: "news" };
      if (t.week) return { ...base, label: `Targeting Week ${t.week}`, short: `Wk ${t.week}`, source: reported, basis: "news", newsWeek: t.week, earliest: null, latest: null };
      if (t.earliest) {
        const label = t.latest ? `Back between ${day(t.earliest)} and ${day(t.latest)}` : `Back ${day(t.earliest)} at the earliest`;
        return { ...base, label, short: day(t.earliest), source: reported, basis: "news", earliest: t.earliest, latest: t.latest };
      }
      if (t.soon) return { ...base, label: "Practicing again; could be back within a week or two", short: "Soon", source: reported, basis: "news" };
    }
  }
  if (!o.label && !o.seasonOver && !ir) return null;
  return base;
}

/** What the projection is made of, in plain lines, for the player card ("Why this number"). */
export interface ProjectionWhy {
  source: "bb" | "feed" | "none";
  builtAt: string | null;
  version: string | null;
  lines: Array<{ label: string; points: number }>;
  notes: string[];
}
const WHY_LABELS: Array<[string, string]> = [
  ["base", "His own play this season"],
  ["market", "Outside weekly projection"],
  ["matchup", "Opponent"],
  ["gameScript", "Expected score and game flow"],
  ["weather", "Weather"],
  ["style", "How this defense handles his type"],
  ["slot", "Where he lines up vs this defense"],
  ["pace", "Game pace"],
  ["volume", "Red-zone and deep work"],
  ["pressure", "Pass rush"],
  ["routes", "Routes run"],
  ["trench", "Line play"],
  ["context", "Season level (injuries, touchdown luck)"],
  ["handoff", "Work from a teammate who is out"],
  ["qb", "Backup quarterback"],
  ["qbSwitch", "New quarterback"],
  ["availability", "Injury tag or part-time role"],
  ["calibration", "Correction from past weeks"],
  ["noRole", "No sign he plays"],
];
export function projectionWhy(
  app: { builtAt?: string | null; version?: string | null; contributions: Record<string, unknown> | null } | null,
  opts: { feedLeague: boolean; readFailed: boolean; feedPoints: number; notPlaying: boolean },
): ProjectionWhy {
  if (opts.feedLeague) return { source: "feed", builtAt: null, version: null, lines: [], notes: ["This league is set to use the outside feed's projections."] };
  if (!app) {
    return { source: opts.readFailed ? "none" : "feed", builtAt: null, version: null, lines: [], notes: [opts.readFailed ? "Our projection didn't load just now. Pull to refresh." : opts.feedPoints > 0 ? "Our model has no number for him this week, so this is the outside feed's." : "No projection for him this week."] };
  }
  const c = (app.contributions ?? {}) as Record<string, unknown>;
  const lines: ProjectionWhy["lines"] = [];
  for (const [key, label] of WHY_LABELS) {
    const v = Number(c[key] ?? 0);
    if (Number.isFinite(v) && Math.abs(v) >= 0.05) lines.push({ label, points: Math.round(v * 10) / 10 });
  }
  const notes = Array.isArray(c["notes"]) ? (c["notes"] as unknown[]).filter((n): n is string => typeof n === "string").slice(0, 8) : [];
  if (opts.notPlaying) notes.unshift("Not expected to play: projected at 0.");
  else if (opts.feedPoints > 0) notes.push(`The outside feed has him at ${opts.feedPoints.toFixed(1)} this week.`);
  return { source: "bb", builtAt: app.builtAt ?? null, version: app.version ?? null, lines, notes };
}
