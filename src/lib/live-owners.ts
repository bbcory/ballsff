import { canonicalTeamCode } from "./nfl-team-codes";

type Owner = { playerId?: string | undefined; playerTeam?: string | undefined };

/**
 * The owners to show for the player on a play card (Dec 13, 2026). Normally every owner listed.
 * When two of our player records carry the same ESPN id (a data error), the list mixes two
 * different players' owners; then only the record on the play's NFL team is kept, and if that
 * can't settle it nothing is shown rather than a wrong team. Pure.
 */
export function ownersForPlay<T extends Owner>(owners: T[] | undefined, playTeam: string): T[] | undefined {
  if (!owners?.length) return owners;
  const records = new Set(owners.map((o) => o.playerId ?? ""));
  if (records.size <= 1) return owners;
  const team = canonicalTeamCode(playTeam);
  const onTeam = owners.filter((o) => o.playerTeam && canonicalTeamCode(o.playerTeam) === team);
  const kept = new Set(onTeam.map((o) => o.playerId ?? ""));
  return kept.size === 1 ? onTeam : [];
}

/**
 * Which of the asker's leagues count for "who has him" (Dec 13, 2026; Cory: the feed said Jaidan
 * had Amon-Ra St. Brown in the dynasty league and Carson had him in the regular league, neither
 * true). Every league the asker ever had a team in was read, so a practice/test copy, an archived
 * league, last season's league or an unstarted playoff spin-off could answer with rosters that
 * aren't the real ones now. Only this season's live leagues count. Pure.
 */
type LeagueRow = { id: string; name: string; sport: string | null; is_test_league: boolean | null; status: string | null; season_year: number | null; league_format: string | null };
async function seasonFor(sport: string): Promise<number> {
  if (sport === "nfl") return (await (await import("./lineup.server")).currentWeek()).season;
  // Daily sports' seasons start in the fall and are labeled by their start year.
  const now = new Date();
  return now.getUTCFullYear() - (now.getUTCMonth() < 6 ? 1 : 0);
}

export function liveOwnerLeagues<T extends { id: string; is_test_league?: boolean | null; status?: string | null; season_year?: number | null; league_format?: string | null }>(leagues: T[], season: number): T[] {
  return leagues.filter((l) => !l.is_test_league
    && !/^(archived|done|complete|completed|deleted|cancelled)$/i.test(l.status ?? "")
    && (l.season_year == null || l.season_year >= season)
    && !(l.league_format === "playoff" && !/^(active|in_season|in)$/i.test(l.status ?? "")));
}
