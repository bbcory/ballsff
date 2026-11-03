/** Pure helpers for imported ESPN league history (older seasons). */
import type { SeriesGame } from "./rivalry-series";

export interface HistoryFranchise {
  season: number;
  espn_team_id: number;
  owner_ids: string[];
  team_name: string;
  team_id: string | null;
  former_label: string | null;
}

export interface HistoryMatchup {
  season: number;
  week: number;
  home_espn_id: number;
  away_espn_id: number;
  home_pts: number;
  away_pts: number;
  is_playoff: boolean;
}

export const formerId = (label: string) => `former:${label.trim().toLowerCase()}`;

/** Resolve a historical franchise to the id rivalries use: a current team, a former member, or null (unmapped). */
export function resolveFranchise(f: Pick<HistoryFranchise, "team_id" | "former_label">): string | null {
  if (f.team_id) return f.team_id;
  if (f.former_label && f.former_label.trim()) return formerId(f.former_label);
  return null;
}

/** Turn imported matchups into series games. Unmapped franchises and self-matches are skipped. */
export function historyGames(franchises: HistoryFranchise[], matchups: HistoryMatchup[]): SeriesGame[] {
  const map = new Map(franchises.map((f) => [`${f.season}:${f.espn_team_id}`, resolveFranchise(f)]));
  const out: SeriesGame[] = [];
  for (const m of matchups) {
    const h = map.get(`${m.season}:${m.home_espn_id}`);
    const a = map.get(`${m.season}:${m.away_espn_id}`);
    if (!h || !a || h === a) continue;
    out.push({ season: m.season, week: m.week, homeId: h, awayId: a, homePts: Number(m.home_pts), awayPts: Number(m.away_pts), playoff: m.is_playoff });
  }
  return out;
}

/** Former-member pseudo teams for display. */
export function formerTeams(franchises: HistoryFranchise[]): { id: string; name: string; owner_user_id: null }[] {
  const seen = new Map<string, string>();
  for (const f of franchises) {
    if (f.team_id || !f.former_label?.trim()) continue;
    seen.set(formerId(f.former_label), f.former_label.trim());
  }
  return [...seen].map(([id, label]) => ({ id, name: `${label} (Former)`, owner_user_id: null }));
}

/** Suggest a mapping from owner GUIDs already linked elsewhere. */
export function suggestTeam(ownerIds: string[], ownerToTeam: Map<string, string>): string | null {
  const teams = new Set(ownerIds.map((o) => ownerToTeam.get(o)).filter((t): t is string => Boolean(t)));
  return teams.size === 1 ? [...teams][0] ?? null : null;
}
