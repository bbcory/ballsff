export const ESPN_LEAGUE_ID = "1275383238";
export const ESPN_SEASON = 2026;

const BASE = "https://lm-api-reads.fantasy.espn.com/apis/v3/games/ffl/seasons";

export interface EspnTeam {
  id: number;
  name: string;
  abbrev: string;
  logo: string | null;
  owner: string;
  wins: number;
  losses: number;
  ties: number;
  pointsFor: number;
  pointsAgainst: number;
  /** ESPN's own seed (its tiebreakers applied). 0 = not sent. */
  playoffSeed: number;
  streak: string;
  roster: {
    playerId: number;
    name: string;
    position: string;
    slot: string;
    injury: string;
    proTeam: string;
  }[];
}

export interface EspnMatchup {
  week: number;
  homeTeamId: number;
  awayTeamId: number | null;
  homeScore: number;
  awayScore: number;
  winner: string;
  /** NONE, WINNERS_BRACKET, WINNERS_CONSOLATION_LADDER or LOSERS_CONSOLATION_LADDER. */
  tier: string;
}

export interface EspnLeague {
  leagueId: string;
  season: number;
  name: string;
  size: number;
  currentWeek: number;
  drafted: boolean;
  teams: EspnTeam[];
  matchups: EspnMatchup[];
  /** Regular-season length, playoff field and what breaks a tie, from ESPN's schedule settings. 0 / "" = not sent. */
  playoffs: { regularWeeks: number; teams: number; tieRule: string };
  /** The league's scoring rules as ESPN lists them (only items worth points). */
  scoringItems: { statId: number; points: number; pointsOverrides?: Record<string, number> }[];
  error: string | null;
}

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

const SLOTS: Record<number, string> = {
  0: "QB",
  2: "RB",
  4: "WR",
  6: "TE",
  16: "D/ST",
  17: "K",
  20: "BE",
  21: "IR",
  23: "FLEX",
};

export const PRO_TEAMS: Record<number, string> = {
  0: "FA",
  1: "ATL",
  2: "BUF",
  3: "CHI",
  4: "CIN",
  5: "CLE",
  6: "DAL",
  7: "DEN",
  8: "DET",
  9: "GB",
  10: "TEN",
  11: "IND",
  12: "KC",
  13: "LV",
  14: "LAR",
  15: "MIA",
  16: "MIN",
  17: "NE",
  18: "NO",
  19: "NYG",
  20: "NYJ",
  21: "PHI",
  22: "ARI",
  23: "PIT",
  24: "LAC",
  25: "SF",
  26: "SEA",
  27: "TB",
  28: "WSH",
  29: "CAR",
  30: "JAX",
  33: "BAL",
  34: "HOU",
};

const SLOT_ORDER = ["QB", "RB", "WR", "TE", "FLEX", "D/ST", "K", "BE", "IR"];

function slotRank(slot: string) {
  const i = SLOT_ORDER.indexOf(slot);
  return i === -1 ? 99 : i;
}

function num(v: unknown): number {
  return typeof v === "number" && Number.isFinite(v) ? v : 0;
}

// ESPN leaves totalPoints at 0 until a matchup is finalized; live scoring lands in totalPointsLive.
function sideScore(side: any): number {
  return Math.max(num(side?.totalPoints), num(side?.totalPointsLive));
}

function sideProjected(side: any): number {
  return Math.max(num(side?.totalProjectedPoints), num(side?.totalProjectedPointsLive));
}

export async function fetchEspnLeague(): Promise<EspnLeague> {
  const empty: EspnLeague = {
    leagueId: ESPN_LEAGUE_ID,
    season: ESPN_SEASON,
    name: "",
    size: 0,
    currentWeek: 1,
    drafted: false,
    teams: [],
    matchups: [],
    playoffs: { regularWeeks: 0, teams: 0, tieRule: "" },
    scoringItems: [],
    error: null,
  };

  try {
    const url = `${BASE}/${ESPN_SEASON}/segments/0/leagues/${ESPN_LEAGUE_ID}?view=mTeam&view=mSettings&view=mRoster&view=mMatchupScore`;
    const res = await fetch(url, {
      headers: { "User-Agent": "Mozilla/5.0", accept: "application/json" },
    });
    if (!res.ok) {
      return { ...empty, error: `ESPN returned ${res.status}. The league may be private or the season not started.` };
    }
    const data = (await res.json()) as Record<string, any>;

    const members = new Map<string, string>();
    for (const m of (data["members"] ?? []) as any[]) {
      const name = [m.firstName, m.lastName].filter(Boolean).join(" ").trim() || m.displayName || "";
      members.set(String(m.id), name);
    }

    const teams: EspnTeam[] = ((data["teams"] ?? []) as any[]).map((t) => {
      const overall = t.record?.overall ?? {};
      const streakLen = num(overall.streakLength);
      const streakType = overall.streakType === "WIN" ? "W" : overall.streakType === "LOSS" ? "L" : "";
      const entries = (t.roster?.entries ?? []) as any[];
      return {
        id: num(t.id),
        name: String(t.name ?? `Team ${t.id}`),
        abbrev: String(t.abbrev ?? ""),
        logo: typeof t.logo === "string" ? t.logo : null,
        owner: members.get(String(t.primaryOwner)) ?? "",
        wins: num(overall.wins),
        losses: num(overall.losses),
        ties: num(overall.ties),
        pointsFor: num(overall.pointsFor),
        pointsAgainst: num(overall.pointsAgainst),
        playoffSeed: num(t.playoffSeed),
        streak: streakType && streakLen ? `${streakType}${streakLen}` : "—",
        roster: entries
          .map((e) => {
            const p = e.playerPoolEntry?.player ?? {};
            return {
              playerId: num(p.id),
              name: String(p.fullName ?? "Unknown"),
              position: POSITIONS[num(p.defaultPositionId)] ?? "",
              slot: SLOTS[num(e.lineupSlotId)] ?? "",
              injury: p.injuryStatus && p.injuryStatus !== "ACTIVE" ? String(p.injuryStatus) : "",
              proTeam: PRO_TEAMS[num(p.proTeamId)] ?? "",
            };
          })
          .sort((a, b) => slotRank(a.slot) - slotRank(b.slot) || a.name.localeCompare(b.name)),
      };
    });

    const matchups: EspnMatchup[] = ((data["schedule"] ?? []) as any[])
      .filter((m) => m.home)
      .map((m) => ({
        week: num(m.matchupPeriodId),
        homeTeamId: num(m.home?.teamId),
        awayTeamId: m.away ? num(m.away.teamId) : null,
        homeScore: sideScore(m.home),
        awayScore: sideScore(m.away),
        winner: String(m.winner ?? "UNDECIDED"),
        tier: String(m.playoffTierType ?? "NONE"),
      }));

    return {
      ...empty,
      name: String(data["settings"]?.name ?? "ESPN League"),
      size: num(data["settings"]?.size) || teams.length,
      currentWeek: num(data["status"]?.currentMatchupPeriod) || 1,
      drafted: Boolean(data["draftDetail"]?.drafted),
      teams,
      matchups,
      playoffs: {
        regularWeeks: num(data["settings"]?.scheduleSettings?.matchupPeriodCount),
        teams: num(data["settings"]?.scheduleSettings?.playoffTeamCount),
        tieRule: String(data["settings"]?.scheduleSettings?.playoffSeedingRule ?? ""),
      },
      scoringItems: ((data["settings"]?.scoringSettings?.scoringItems ?? []) as any[])
        .map((i) => ({ statId: num(i.statId), points: num(i.points), ...(i.pointsOverrides && typeof i.pointsOverrides === "object" ? { pointsOverrides: Object.fromEntries(Object.entries(i.pointsOverrides as Record<string, unknown>).map(([k, v]) => [k, num(v)])) } : {}) })),
    };
  } catch (error) {
    return {
      ...empty,
      error: error instanceof Error ? error.message : "Could not reach ESPN.",
    };
  }
}

export interface EspnBoxPlayer {
  playerId: number;
  name: string;
  position: string;
  slot: string;
  injury: string;
  proTeam: string;
  points: number;
  projected: number;
}

export interface EspnBoxTeam {
  teamId: number;
  total: number;
  projected: number;
  projectedOriginal: number;
  players: EspnBoxPlayer[];
}

export interface EspnBoxscore {
  week: number;
  home: EspnBoxTeam | null;
  away: EspnBoxTeam | null;
  winner: string;
  error: string | null;
}

function boxSide(side: any, week: number): EspnBoxTeam | null {
  if (!side) return null;
  const entries = (side.rosterForCurrentScoringPeriod?.entries ??
    side.rosterForMatchupPeriod?.entries ??
    []) as any[];
  const players: EspnBoxPlayer[] = entries.map((e) => {
    const p = e.playerPoolEntry?.player ?? {};
    const stats = (p.stats ?? []) as any[];
    const actual = stats.find((s) => num(s.scoringPeriodId) === week && num(s.statSourceId) === 0);
    const proj = stats.find((s) => num(s.scoringPeriodId) === week && num(s.statSourceId) === 1);
    return {
      playerId: num(p.id),
      name: String(p.fullName ?? "Unknown"),
      position: POSITIONS[num(p.defaultPositionId)] ?? "",
      slot: SLOTS[num(e.lineupSlotId)] ?? "",
      injury: p.injuryStatus && p.injuryStatus !== "ACTIVE" ? String(p.injuryStatus) : "",
      proTeam: PRO_TEAMS[num(p.proTeamId)] ?? "",
      points: num(actual?.appliedTotal ?? e.playerPoolEntry?.appliedStatTotal),
      projected: num(proj?.appliedTotal),
    };
  });
  players.sort((a, b) => slotRank(a.slot) - slotRank(b.slot) || b.projected - a.projected);
  const starterSum = players
    .filter((p) => p.slot && p.slot !== "BE" && p.slot !== "IR")
    .reduce((sum, p) => sum + p.points, 0);
  const original = num(side.totalProjectedPoints);
  const live = num(side.totalProjectedPointsLive) || original || sideProjected(side);
  return {
    teamId: num(side.teamId),
    total: Math.max(sideScore(side), starterSum),
    projected: live,
    projectedOriginal: original || live,
    players,
  };
}

export async function fetchEspnBoxscore(week: number, homeTeamId: number): Promise<EspnBoxscore> {
  const empty: EspnBoxscore = { week, home: null, away: null, winner: "UNDECIDED", error: null };
  try {
    const url = `${BASE}/${ESPN_SEASON}/segments/0/leagues/${ESPN_LEAGUE_ID}?view=mMatchup&view=mMatchupScore&view=mRoster&scoringPeriodId=${week}`;
    const res = await fetch(url, { headers: { "User-Agent": "Mozilla/5.0", accept: "application/json" } });
    if (!res.ok) return { ...empty, error: `ESPN returned ${res.status}.` };
    const data = (await res.json()) as Record<string, any>;
    const game = ((data["schedule"] ?? []) as any[]).find(
      (m) => num(m.matchupPeriodId) === week && num(m.home?.teamId) === homeTeamId,
    );
    if (!game) return { ...empty, error: "That matchup could not be found." };
    return {
      week,
      home: boxSide(game.home, week),
      away: boxSide(game.away, week),
      winner: String(game.winner ?? "UNDECIDED"),
      error: null,
    };
  } catch (error) {
    return { ...empty, error: error instanceof Error ? error.message : "Could not reach ESPN." };
  }
}
