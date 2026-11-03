/** ESPN season IDs use the ending year for basketball; BB uses the starting year. */
export interface HistorySource { sport: "nfl" | "nba"; espnId: string; season: number; teams: Record<string, string> }
export const historySeason = (s: HistorySource, espnSeason: number) => espnSeason - (s.sport === "nba" ? 1 : 0);
export const providerSeason = (s: HistorySource, season: number) => season + (s.sport === "nba" ? 1 : 0);
export function historyUrl(s: HistorySource, season: number, query: string) {
  if (!/^\d+$/.test(s.espnId)) throw new Error("Invalid ESPN league ID");
  return `https://lm-api-reads.fantasy.espn.com/apis/v3/games/${s.sport === "nba" ? "fba" : "ffl"}/seasons/${providerSeason(s, season)}/segments/0/leagues/${s.espnId}?${query}`;
}
export const historySlots = (sport: string): Record<number, string> => sport === "nba"
  ? { 0: "PG", 1: "SG", 2: "SF", 3: "PF", 4: "C", 5: "G", 6: "F", 11: "UTIL", 12: "BE", 13: "IR" }
  : { 0: "QB", 1: "TQB", 2: "RB", 3: "RB/WR", 4: "WR", 5: "WR/TE", 6: "TE", 7: "OP", 16: "D/ST", 17: "K", 20: "BE", 21: "IR", 23: "FLEX", 24: "ER" };
export const historyPositions = (sport: string): Record<number, string> => sport === "nba" ? { 1: "PG", 2: "SG", 3: "SF", 4: "PF", 5: "C" } : { 1: "QB", 2: "RB", 3: "WR", 4: "TE", 5: "K", 16: "D/ST" };
/** Daily scoring periods and fantasy matchup weeks are different identities. */
export function matchupWeek(d: any, period: number): number | null {
  const weeks = new Set<number>();
  for (const g of d.schedule ?? []) for (const side of [g.home, g.away]) {
    if (side?.pointsByScoringPeriod && Object.hasOwn(side.pointsByScoringPeriod, String(period))) weeks.add(Number(g.matchupPeriodId));
  }
  return weeks.size === 1 ? [...weeks][0] ?? null : null;
}