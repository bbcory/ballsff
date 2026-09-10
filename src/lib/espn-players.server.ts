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
          _draftRank: draftRank,
        };
      })
      .filter((r) => r.position !== "" && r.position !== "DT" && r.position !== "LB");

    // Consensus expert ranks only cover the draftable core, so fall back to ESPN's own
    // draft board and then to projections/ownership for the long tail.
    rows.sort((a, b) => {
      const tier = (r: typeof a) => (r.consensus !== null ? 0 : r._draftRank ? 1 : 2);
      const ta = tier(a);
      const tb = tier(b);
      if (ta !== tb) return ta - tb;
      if (ta === 0) return (a.consensus ?? 0) - (b.consensus ?? 0);
      if (ta === 1) return (a._draftRank ?? 0) - (b._draftRank ?? 0);
      return b.seasonProjection - a.seasonProjection || b.percentOwned - a.percentOwned;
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
