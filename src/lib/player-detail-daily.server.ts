import type { Availability, PlayerDetail } from "./player-detail.server";
import type { DailySport, StatLine } from "./fantasy-sports";


/**
 * The player card for basketball, hockey, baseball and college leagues.
 * Same shape as the NFL card (so every screen opens it the same way), filled
 * from the daily engine: fantasy_players, box scores in fantasy_player_games,
 * hoops_game_times for the schedule and fantasy_rosters for ownership.
 * Players are matched by id only — daily-sport ids are ESPN athlete ids.
 */

export type DailyDetailExtras = {
  /** Per-game season averages, labeled with the sport's category names. */
  avgLine: string;
  gp: number;
  /** Rank at each eligible position, e.g. "PG #12 · SG #20". */
  posRanks: string;
  owned: number | null;
  basis: string | null;
  games: { date: string; opp: string; points: number; line: string }[];
  upcoming: { date: string; opp: string; startsAt: string | null }[];
};

async function admin() {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  return supabaseAdmin;
}

function easternDay(d = new Date()) {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "America/New_York" }).format(d);
}

function r1(n: number) {
  return Math.round(n * 10) / 10;
}

/** "24.1 PTS · 7.2 REB · 5.0 AST" from the sport's own category labels. */
function statLine(line: StatLine | null | undefined, sport: DailySport, defs: { key: string; label: string }[], max = 6): string {
  if (!line) return "";
  const out: string[] = [];
  for (const c of defs) {
    const v = Number((line as Record<string, number>)[c.key]);
    if (!Number.isFinite(v) || v === 0) continue;
    out.push(`${sport === "mlb" && /AVG|OBP|SLG|OPS/.test(c.label) ? v.toFixed(3) : r1(v)} ${c.label}`);
    if (out.length >= max) break;
  }
  return out.join(" · ");
}

export async function getDailyPlayerDetail(leagueId: string, playerId: string, userId: string, sport: DailySport) {
  const db = await admin();
  const [{ FANTASY_SPORTS, fantasyPoints }, { loadPool }, { getLeagueSettings }] = await Promise.all([
    import("./fantasy-sports"),
    import("./hoops.server"),
    import("./engine.server"),
  ]);
  const def = FANTASY_SPORTS[sport];
  const { data: ls } = await db.from("league_settings").select("scoring_json").eq("league_id", leagueId).maybeSingle();
  const sj = ls?.scoring_json as Record<string, number> | null;
  const weights = sj && typeof sj === "object" && Object.keys(def.defaultPoints).some((k) => k in sj) ? sj : def.defaultPoints;

  const pool = await loadPool(db as never, weights, sport);
  const p = pool.find((x) => x.id === playerId);
  if (!p) throw new Error("That player is not in our database.");

  const today = easternDay();
  const team = p.team ?? "";
  const [spotRes, myTeam, waiverRes, gamesRes, schedRes, pickRes, teamCountRes, settings] = await Promise.all([
    db.from("fantasy_rosters").select("team_id").eq("league_id", leagueId).eq("player_id", playerId).maybeSingle(),
    import("./team-access.server").then((m) => m.myTeamInLeague<{ id: string; name: string }>(leagueId, userId, "id, name")),
    db.from("league_waiver_assets").select("waiver_until").eq("league_id", leagueId).eq("asset_sport", sport).eq("player_key", playerId).maybeSingle(),
    db
      .from("fantasy_player_games")
      .select("game_id, game_date, opp_code, team_code, stats, final")
      .eq("sport", sport)
      .eq("player_id", playerId)
      .order("game_date", { ascending: false })
      .limit(12),
    team
      ? db
          .from("hoops_game_times")
          .select("game_id, game_date, starts_at, home_code, away_code, state")
          .eq("sport", sport)
          .gte("game_date", today)
          .or(`home_code.eq.${team},away_code.eq.${team}`)
          .order("game_date")
          .limit(6)
      : Promise.resolve({ data: [] as { game_id: string; game_date: string; starts_at: string | null; home_code: string; away_code: string; state: string }[] }),
    db.from("hoops_picks").select("overall, team_id").eq("league_id", leagueId).eq("player_id", playerId).maybeSingle(),
    db.from("teams_v2").select("id", { count: "exact", head: true }).eq("league_id", leagueId),
    getLeagueSettings(leagueId),
  ]);

  const ownerTeamId = (spotRes.data?.team_id as string | undefined) ?? null;
  const { data: ownerTeam } = ownerTeamId
    ? await db.from("teams_v2").select("id, name").eq("id", ownerTeamId).maybeSingle()
    : { data: null as { id: string; name: string } | null };

  const games = (gamesRes.data ?? []).map((g) => ({
    id: String(g.game_id),
    date: String(g.game_date),
    opp: g.opp_code ? String(g.opp_code) : "",
    points: r1(fantasyPoints((g.stats ?? {}) as unknown as StatLine, weights)),
    line: statLine(g.stats as unknown as StatLine, sport, def.categories, 5),
    final: Boolean(g.final),
  }));

  const schedule = (schedRes.data ?? []).map((g) => {
    const home = g.home_code === team;
    return { id: String(g.game_id), date: String(g.game_date), startsAt: g.starts_at ?? null, opp: `${home ? "vs" : "@"} ${home ? g.away_code : g.home_code}`, state: String(g.state ?? "pre") };
  });
  const tonight = schedule.find((g) => g.date === today) ?? null;
  const tonightLine = tonight ? games.find((g) => g.id === tonight.id) ?? null : null;
  const status = (tonight ? (tonight.state === "post" ? "post" : tonight.state === "in" ? "in" : "pre") : "bye") as "pre" | "in" | "post" | "bye";
  const pointsToday = tonightLine?.points ?? 0;

  const waiverUntil = (waiverRes.data?.waiver_until as string | undefined) ?? null;
  const onWaivers = Boolean(waiverUntil && new Date(waiverUntil).getTime() > Date.now());
  const availability: Availability = ownerTeamId ? "rostered" : onWaivers ? "waivers" : "free_agent";

  let rosterCount = 0;
  const rosterLimit = settings.slots.reduce((sum, s) => sum + s.count, 0);
  if (myTeam) {
    const { count } = await db.from("fantasy_rosters").select("player_id", { count: "exact", head: true }).eq("league_id", leagueId).eq("team_id", myTeam.id);
    rosterCount = count ?? 0;
  }

  const teams = teamCountRes.count ?? 0;
  const overall = (pickRes.data?.overall as number | undefined) ?? null;

  // News tagged with this athlete's ESPN id (never matched by name).
  let news: { headline: string; summary: string; link: string; published: string }[] = [];
  try {
    const n = await import("./news.server");
    const feed = sport === "nba" ? await n.latestNbaNews(50) : await n.latestSportNews(sport, 50);
    news = feed
      .filter((item) => (item.athleteIds ?? []).includes(playerId))
      .slice(0, 6)
      .map((item) => ({ headline: item.headline, summary: item.summary, link: item.url, published: item.publishedAt }));
  } catch {
    news = [];
  }

  const posRanks = p.posRanks
    ? Object.entries(p.posRanks)
        .sort((a, b) => a[1] - b[1])
        .map(([k, v]) => `${k} #${v}`)
        .join(" · ")
    : "";
  const seasonPoints = r1(games.reduce((t, g) => t + g.points, 0));

  const detail: PlayerDetail = {
    injuryReturn: null,
    season: Number(today.slice(0, 4)),
    week: 0,
    player: {
      id: p.id,
      name: p.name,
      position: p.positions.join("/") || "UTIL",
      nflTeam: team,
      injury: p.injury ?? "",
      status: "",
      headshot: p.headshot,
      espnId: p.id,
      rank: p.rank,
      adp: p.market?.adp ?? null,
      age: p.age,
      yearsExp: p.experience,
      number: null,
    },
    why: { source: "none", builtAt: null, version: null, lines: [], notes: [] },
    live: {
      points: pointsToday,
      projected: r1(p.proj),
      liveProjected: status === "post" ? pointsToday : r1(p.proj),
      gameStatus: status,
      period: 0,
      clock: "",
      kickoff: tonight?.startsAt ?? null,
      opponent: tonight?.opp ?? "No game today",
      matchupGrade: null,
      matchupDetail: null,
      statLine: tonightLine?.line ?? "",
      isRedZone: false,
      gameScore: "",
      gameId: "",
    },
    seasonPoints,
    log: [],
    schedule: [],
    news,
    availability,
    waiverUntil,
    owner: ownerTeam ? { id: ownerTeam.id, name: ownerTeam.name, isMine: ownerTeam.id === myTeam?.id } : null,
    myTeamId: myTeam?.id ?? null,
    draft: overall && teams ? { round: Math.ceil(overall / teams), pick: ((overall - 1) % teams) + 1, overall, team: "" } : null,
    rosterCount,
    rosterLimit,
    rosterFull: Boolean(myTeam) && rosterLimit > 0 && rosterCount >= rosterLimit,
    sport,
    daily: {
      avgLine: statLine(p.avg, sport, def.categories, 6),
      gp: p.gp,
      posRanks,
      owned: p.market?.owned ?? null,
      basis: p.basis ?? null,
      games: games.map(({ date, opp, points, line }) => ({ date, opp, points, line })),
      upcoming: schedule.map(({ date, opp, startsAt }) => ({ date, opp, startsAt })),
    },
  };
  return detail;
}
