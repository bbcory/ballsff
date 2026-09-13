import { ESPN_LEAGUE_ID, ESPN_SEASON, PRO_TEAMS } from "./espn.server";

const BASE = "https://lm-api-reads.fantasy.espn.com/apis/v3/games/ffl/seasons";

const POSITIONS: Record<number, string> = {
  1: "QB",
  2: "RB",
  3: "WR",
  4: "TE",
  5: "K",
  9: "DT",
  10: "LB",
  16: "D/ST",
};

export interface EspnCatalogPlayer {
  week: number;
  playerId: number;
  name: string;
  position: string;
  proTeam: string;
  injury: string;
  onTeamId: number | null;
  /** Overall spot on the consensus board (1 = best). */
  rank: number;
  /** Rank within the player's position. */
  posRank: number;
  /** Average of the expert-source ranks ESPN publishes, when available. */
  consensus: number | null;
  /** How many outside ranking sources fed that average. */
  sources: number;
  adp: number | null;
  percentOwned: number;
  percentStarted: number;
  weekProjection: number;
  seasonProjection: number;
  seasonPoints: number;
  /** Season projected receptions (ESPN stat 53) — used for TE-premium scoring. */
  projReceptions: number;
  /** NFL bye week, 0 when unknown. */
  byeWeek: number;
  opponent: string;
  news: string;
}

export interface EspnPlayerCatalog {
  season: number;
  week: number;
  updatedAt: string;
  players: EspnCatalogPlayer[];
  error: string | null;
}

function num(v: unknown): number {
  return typeof v === "number" && Number.isFinite(v) ? v : 0;
}

/**
 * ESPN's `rankings` buckets are POSITIONAL ranks (scoped by slotId) from several
 * outside sources plus their average (rankSourceId 0). They are NOT overall ranks —
 * the top kicker shows up as rank 1 there — so this only feeds the positional column.
 */
function consensusOf(rankings: any, week: number): { avg: number | null; sources: number } {
  const buckets = [rankings?.[String(week)], rankings?.["0"]].filter(Boolean) as any[][];
  for (const bucket of buckets) {
    const ppr = bucket.filter((r) => r?.rankType === "PPR");
    const avgRow = ppr.find((r) => num(r.rankSourceId) === 0 && typeof r.averageRank === "number");
    if (avgRow) {
      const sources = ppr.filter((r) => num(r.rankSourceId) !== 0 && num(r.rank) > 0).length;
      return { avg: avgRow.averageRank as number, sources };
    }
  }
  return { avg: null, sources: 0 };
}

/** proTeamId → bye week, from ESPN's pro-team schedule. Empty map on failure. */
async function fetchByeWeeks(): Promise<Record<number, number>> {
  try {
    const res = await fetch(`${BASE}/${ESPN_SEASON}?view=proTeamSchedules_wl`, {
      headers: { "User-Agent": "Mozilla/5.0", accept: "application/json" },
    });
    if (!res.ok) return {};
    const data = (await res.json()) as Record<string, any>;
    const teams = (data["settings"]?.proTeams ?? []) as any[];
    const map: Record<number, number> = {};
    for (const t of teams) map[num(t?.id)] = num(t?.byeWeek);
    return map;
  } catch {
    return {};
  }
}

async function fetchProSchedule(week: number): Promise<Record<number, string>> {
  try {
    const res = await fetch(`${BASE}/${ESPN_SEASON}?view=proTeamSchedules_wl`, {
      headers: { "User-Agent": "Mozilla/5.0", accept: "application/json" },
    });
    if (!res.ok) return {};
    const data = (await res.json()) as Record<string, any>;
    const games = (data["settings"]?.proTeams ?? []).flatMap((team: any) => {
      const entries = team?.proGamesByScoringPeriod?.[String(week)] ?? [];
      return entries.map((game: any) => ({ teamId: num(team.id), game }));
    });
    const result: Record<number, string> = {};
    for (const { teamId, game } of games) {
      const home = num(game.homeProTeamId);
      const away = num(game.awayProTeamId);
      const opponent = teamId === home ? away : home;
      if (opponent) result[teamId] = `${teamId === home ? "vs" : "@"} ${PRO_TEAMS[opponent] ?? ""}`;
    }
    return result;
  } catch {
    return {};
  }
}

export async function fetchEspnPlayerCatalog(week: number): Promise<EspnPlayerCatalog> {
  const wk = week > 0 ? week : 1;
  const empty: EspnPlayerCatalog = {
    season: ESPN_SEASON,
    week: wk,
    updatedAt: new Date().toISOString(),
    players: [],
    error: null,
  };

  try {
    const filter = {
      players: {
        limit: 1500,
        offset: 0,
        sortPercOwned: { sortPriority: 1, sortAsc: false },
        filterStatsForTopScoringPeriodIds: {
          value: 2,
          additionalValue: [`00${ESPN_SEASON}`, `10${ESPN_SEASON}`, `11${ESPN_SEASON}${wk}`],
        },
      },
    };

    const url = `${BASE}/${ESPN_SEASON}/segments/0/leagues/${ESPN_LEAGUE_ID}?view=kona_player_info`;
    const res = await fetch(url, {
      headers: {
        "User-Agent": "Mozilla/5.0",
        accept: "application/json",
        "x-fantasy-filter": JSON.stringify(filter),
      },
    });
    if (!res.ok) return { ...empty, error: `ESPN returned ${res.status}.` };

    const data = (await res.json()) as Record<string, any>;
    const raw = (data["players"] ?? []) as any[];
    const [byes, opponents] = await Promise.all([fetchByeWeeks(), fetchProSchedule(wk)]);

    const rows = raw
      .map((entry) => {
        const p = entry?.player ?? {};
        const position = POSITIONS[num(p.defaultPositionId)] ?? "";
        const stats = (p.stats ?? []) as any[];
        const weekProj = stats.find(
          (s) => num(s.statSourceId) === 1 && num(s.statSplitTypeId) === 1 && num(s.scoringPeriodId) === wk,
        );
        const seasonProj = stats.find(
          (s) => num(s.statSourceId) === 1 && num(s.statSplitTypeId) === 0 && num(s.seasonId) === ESPN_SEASON,
        );
        const seasonActual = stats.find(
          (s) => num(s.statSourceId) === 0 && num(s.statSplitTypeId) === 0 && num(s.seasonId) === ESPN_SEASON,
        );
        const { avg, sources } = consensusOf(p.rankings, wk);
        const draftRank = num(p.draftRanksByRankType?.PPR?.rank) || null;
        const ownership = p.ownership ?? {};

        return {
          week: wk,
          playerId: num(p.id),
          name: String(p.fullName ?? "Unknown"),
          position,
          proTeam: PRO_TEAMS[num(p.proTeamId)] ?? "",
          injury: p.injuryStatus && p.injuryStatus !== "ACTIVE" ? String(p.injuryStatus) : "",
          onTeamId: num(entry?.onTeamId) || null,
          rank: 0,
          posRank: 0,
          consensus: avg,
          sources,
          adp: num(ownership.averageDraftPosition) || null,
          percentOwned: Math.round(num(ownership.percentOwned) * 10) / 10,
          percentStarted: Math.round(num(ownership.percentStarted) * 10) / 10,
          weekProjection: Math.round(num(weekProj?.appliedTotal) * 10) / 10,
          seasonProjection: Math.round(num(seasonProj?.appliedTotal) * 10) / 10,
          seasonPoints: Math.round(num(seasonActual?.appliedTotal) * 10) / 10,
          projReceptions: Math.round(num(seasonProj?.stats?.["53"]) * 10) / 10,
          byeWeek: byes[num(p.proTeamId)] ?? 0,
          opponent: opponents[num(p.proTeamId)] ?? "",
          news: String(p.seasonOutlook ?? "").trim(),
          _draftRank: draftRank,
        };
      })
      .filter((r) => r.position !== "" && r.position !== "DT" && r.position !== "LB");

    // ESPN's overall board is draftRanksByRankType.PPR.rank (Gibbs 1, Bijan 2, Chase 3...).
    // Everyone outside that board falls back to season projection and ownership.
    rows.sort((a, b) => {
      const ta = a._draftRank ? 0 : 1;
      const tb = b._draftRank ? 0 : 1;
      if (ta !== tb) return ta - tb;
      if (ta === 0) return (a._draftRank ?? 0) - (b._draftRank ?? 0);
      return (
        b.percentOwned - a.percentOwned ||
        b.seasonProjection - a.seasonProjection ||
        b.seasonPoints - a.seasonPoints
      );
    });

    const posCount: Record<string, number> = {};
    const players: EspnCatalogPlayer[] = rows.map((r, i) => {
      posCount[r.position] = (posCount[r.position] ?? 0) + 1;
      const { _draftRank, ...rest } = r;
      return { ...rest, rank: i + 1, posRank: posCount[r.position] ?? 1 };
    });

    return { ...empty, players };
  } catch (error) {
    return { ...empty, error: error instanceof Error ? error.message : "Could not reach ESPN." };
  }
}

export interface EspnPlayerWeek {
  week: number;
  opponent: string;
  points: number;
  passingYards: number;
  passingTouchdowns: number;
  interceptions: number;
  rushingYards: number;
  rushingTouchdowns: number;
  receptions: number;
  receivingYards: number;
  receivingTouchdowns: number;
}

/** One week of a player's NFL season: opponent, matchup difficulty and points. */
export interface EspnPlayerGame {
  week: number;
  /** "vs DAL" / "@ KC", empty on a bye. */
  opponent: string;
  home: boolean;
  bye: boolean;
  /** 1 = brutal matchup, 10 = smash spot. 0 when unknown (bye / no data). */
  rating: number;
  ratingLabel: string;
  projection: number;
  projectionIsEstimate: boolean;
  actual: number | null;
  played: boolean;
}

export interface EspnPlayerDetail {
  player: EspnCatalogPlayer | null;
  weeks: EspnPlayerWeek[];
  schedule: EspnPlayerGame[];
  error: string | null;
}

interface ProGame {
  week: number;
  opponentId: number;
  home: boolean;
}

/** Whole-season pro schedule in one request: proTeamId → games, plus bye weeks. */
async function fetchFullProSchedule(): Promise<{
  games: Record<number, ProGame[]>;
  byes: Record<number, number>;
  lastWeek: number;
}> {
  const out = { games: {} as Record<number, ProGame[]>, byes: {} as Record<number, number>, lastWeek: 0 };
  try {
    const res = await fetch(`${BASE}/${ESPN_SEASON}?view=proTeamSchedules_wl`, {
      headers: { "User-Agent": "Mozilla/5.0", accept: "application/json" },
    });
    if (!res.ok) return out;
    const data = (await res.json()) as Record<string, any>;
    for (const team of (data["settings"]?.proTeams ?? []) as any[]) {
      const teamId = num(team?.id);
      if (!teamId) continue;
      out.byes[teamId] = num(team?.byeWeek);
      const byPeriod = (team?.proGamesByScoringPeriod ?? {}) as Record<string, any[]>;
      const games: ProGame[] = [];
      for (const [period, entries] of Object.entries(byPeriod)) {
        const week = Number(period);
        if (!Number.isFinite(week)) continue;
        const game = entries?.[0];
        if (!game) continue;
        const home = num(game.homeProTeamId) === teamId;
        games.push({ week, opponentId: home ? num(game.awayProTeamId) : num(game.homeProTeamId), home });
        if (week > out.lastWeek) out.lastWeek = week;
      }
      games.sort((a, b) => a.week - b.week);
      out.games[teamId] = games;
    }
    return out;
  } catch {
    return out;
  }
}

const RATING_LABELS = ["Brutal", "Brutal", "Tough", "Tough", "Even", "Even", "Favorable", "Favorable", "Smash", "Smash"];

/**
 * proTeamId → 1-10 matchup rating for offensive players facing that defense.
 * Derived from each D/ST unit's own fantasy production in the ESPN catalog:
 * the best defenses are the hardest matchups (1), the worst are the easiest (10).
 */
function buildMatchupRatings(catalog: EspnPlayerCatalog): Record<number, number> {
  const abbrevToId: Record<string, number> = {};
  for (const [id, abbrev] of Object.entries(PRO_TEAMS)) abbrevToId[abbrev] = Number(id);

  const units = catalog.players
    .filter((p) => p.position === "D/ST" && abbrevToId[p.proTeam])
    .map((p) => ({
      teamId: abbrevToId[p.proTeam] as number,
      strength: p.seasonPoints > 0 ? p.seasonPoints : p.seasonProjection,
    }))
    .sort((a, b) => b.strength - a.strength);

  const ratings: Record<number, number> = {};
  const n = units.length;
  if (n < 2) return ratings;
  units.forEach((unit, i) => {
    ratings[unit.teamId] = Math.min(10, Math.max(1, Math.round(1 + (i / (n - 1)) * 9)));
  });
  return ratings;
}

export async function fetchEspnPlayerDetail(playerId: number, week: number): Promise<EspnPlayerDetail> {
  const catalog = await fetchEspnPlayerCatalog(week);
  const player = catalog.players.find((item) => item.playerId === playerId) ?? null;
  if (!player) return { player: null, weeks: [], schedule: [], error: catalog.error ?? "Player not found." };

  const ratings = buildMatchupRatings(catalog);

  try {
    const filter = {
      players: {
        filterIds: { value: [playerId] },
        filterStatsForTopScoringPeriodIds: {
          value: Math.max(week, 1),
          additionalValue: Array.from({ length: 18 }, (_, index) => `11${ESPN_SEASON}${index + 1}`),
        },
      },
    };
    const [res, pro] = await Promise.all([
      fetch(`${BASE}/${ESPN_SEASON}/segments/0/leagues/${ESPN_LEAGUE_ID}?view=kona_playercard`, {
        headers: { "User-Agent": "Mozilla/5.0", accept: "application/json", "x-fantasy-filter": JSON.stringify(filter) },
      }),
      fetchFullProSchedule(),
    ]);

    const abbrevToId: Record<string, number> = {};
    for (const [id, abbrev] of Object.entries(PRO_TEAMS)) abbrevToId[abbrev] = Number(id);

    const data = res.ok ? ((await res.json()) as Record<string, any>) : {};
    const rawPlayer = (data["players"]?.[0]?.player ?? {}) as any;
    const proTeamId = num(rawPlayer.proTeamId) || abbrevToId[player.proTeam] || 0;
    const stats = (rawPlayer.stats ?? []) as any[];

    const label = (id: number, home: boolean) => `${home ? "vs" : "@"} ${PRO_TEAMS[id] ?? ""}`.trim();

    const weeks = stats
      .filter((stat) => num(stat.statSourceId) === 0 && num(stat.statSplitTypeId) === 1 && num(stat.scoringPeriodId) > 0)
      .map((stat) => {
        const s = stat.stats ?? {};
        const scoringWeek = num(stat.scoringPeriodId);
        const game = pro.games[proTeamId]?.find((g) => g.week === scoringWeek);
        return {
          week: scoringWeek,
          opponent: game ? label(game.opponentId, game.home) : "",
          points: Math.round(num(stat.appliedTotal) * 10) / 10,
          passingYards: num(s["3"]), passingTouchdowns: num(s["4"]), interceptions: num(s["20"]),
          rushingYards: num(s["24"]), rushingTouchdowns: num(s["25"]), receptions: num(s["53"]),
          receivingYards: num(s["42"]), receivingTouchdowns: num(s["43"]),
        };
      })
      .sort((a, b) => b.week - a.week);

    // ESPN only publishes projections for scored/current weeks; later weeks get an
    // estimate from the season projection, nudged by the matchup rating.
    const projByWeek = new Map<number, number>();
    for (const stat of stats) {
      if (num(stat.statSourceId) !== 1 || num(stat.statSplitTypeId) !== 1) continue;
      const w = num(stat.scoringPeriodId);
      if (w > 0) projByWeek.set(w, Math.round(num(stat.appliedTotal) * 10) / 10);
    }
    const actualByWeek = new Map<number, number>();
    for (const row of weeks) actualByWeek.set(row.week, row.points);

    const byeWeek = pro.byes[proTeamId] ?? player.byeWeek ?? 0;
    const lastWeek = pro.lastWeek || 18;
    const baseline =
      player.seasonProjection > 0 ? player.seasonProjection / Math.max(lastWeek - (byeWeek ? 1 : 0), 1) : player.weekProjection;

    const schedule: EspnPlayerGame[] = Array.from({ length: lastWeek }, (_, index) => {
      const w = index + 1;
      const game = pro.games[proTeamId]?.find((g) => g.week === w) ?? null;
      const bye = !game;
      const rating = game ? ratings[game.opponentId] ?? 0 : 0;
      const actual = actualByWeek.has(w) ? (actualByWeek.get(w) as number) : null;
      const played = w < Math.max(week, 1) && actual !== null;
      const espnProj = projByWeek.get(w);
      const estimate = rating ? baseline * (0.85 + ((rating - 1) / 9) * 0.3) : baseline;
      const projection = bye ? 0 : Math.round((espnProj ?? estimate) * 10) / 10;
      return {
        week: w,
        opponent: game ? label(game.opponentId, game.home) : "",
        home: game?.home ?? false,
        bye,
        rating,
        ratingLabel: rating ? RATING_LABELS[rating - 1] ?? "" : "",
        projection,
        projectionIsEstimate: !bye && espnProj === undefined,
        actual,
        played,
      };
    });

    return { player, weeks, schedule, error: null };
  } catch {
    return { player, weeks: [], schedule: [], error: null };
  }
}

// ---------------------------------------------------------------------------
// Per-week matchup grades for every NFL team (used on the boxscore screen)
// ---------------------------------------------------------------------------

export interface TeamMatchupGrade {
  /** "vs DAL" / "@ KC", empty on a bye. */
  opponent: string;
  /** 1 = brutal matchup, 10 = smash spot. 0 on a bye / no data. */
  rating: number;
  ratingLabel: string;
}

/**
 * proTeam abbrev → matchup grade for one scoring week, so the boxscore can
 * badge every player without a per-player request.
 */
export async function fetchWeekMatchupGrades(week: number): Promise<Record<string, TeamMatchupGrade>> {
  const out: Record<string, TeamMatchupGrade> = {};
  try {
    const [catalog, pro] = await Promise.all([fetchEspnPlayerCatalog(week), fetchFullProSchedule()]);
    const ratings = buildMatchupRatings(catalog);
    for (const [id, abbrev] of Object.entries(PRO_TEAMS)) {
      const teamId = Number(id);
      const game = pro.games[teamId]?.find((g) => g.week === week) ?? null;
      if (!game) {
        out[abbrev] = { opponent: "", rating: 0, ratingLabel: "" };
        continue;
      }
      const rating = ratings[game.opponentId] ?? 0;
      out[abbrev] = {
        opponent: `${game.home ? "vs" : "@"} ${PRO_TEAMS[game.opponentId] ?? ""}`.trim(),
        rating,
        ratingLabel: rating ? RATING_LABELS[rating - 1] ?? "" : "",
      };
    }
    return out;
  } catch {
    return out;
  }
}


// ---------------------------------------------------------------------------
// Daily board snapshots → rank movement vs. the previous snapshot
// ---------------------------------------------------------------------------

export interface EspnRankMovement {
  /** playerId → previous overall rank. */
  prev: Record<number, number>;
  /** Date of the snapshot being compared against, or null if this is the first. */
  comparedTo: string | null;
}

const SNAPSHOT_LIMIT = 400;

function todayUtc(): string {
  return new Date().toISOString().slice(0, 10);
}

/**
 * Returns each player's previous overall rank compared to the last stored
 * snapshot. If no snapshot exists for today yet, the current board is saved
 * as today's snapshot and movement is measured against the one before it.
 */
export async function getEspnRankMovement(week: number): Promise<EspnRankMovement> {
  const none: EspnRankMovement = { prev: {}, comparedTo: null };
  try {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const today = todayUtc();

    const { data: snaps } = await supabaseAdmin
      .from("espn_rank_snapshots")
      .select("snapshot_date, ranks")
      .order("snapshot_date", { ascending: false })
      .limit(2);

    const list = (snaps ?? []) as { snapshot_date: string; ranks: Record<string, number> }[];
    const todays = list.find((s) => s.snapshot_date === today);
    const previous = list.find((s) => s.snapshot_date !== today);

    if (!todays) {
      const catalog = await fetchEspnPlayerCatalog(week);
      if (catalog.error || catalog.players.length === 0) return none;
      const ranks: Record<string, number> = {};
      for (const p of catalog.players.slice(0, SNAPSHOT_LIMIT)) ranks[String(p.playerId)] = p.rank;
      await supabaseAdmin.from("espn_rank_snapshots").upsert(
        { snapshot_date: today, week, ranks },
        { onConflict: "snapshot_date" },
      );
    }

    if (!previous) return none;
    const prev: Record<number, number> = {};
    for (const [id, rank] of Object.entries(previous.ranks ?? {})) {
      const n = Number(rank);
      if (Number.isFinite(n)) prev[Number(id)] = n;
    }
    return { prev, comparedTo: previous.snapshot_date };
  } catch {
    return none;
  }
}
