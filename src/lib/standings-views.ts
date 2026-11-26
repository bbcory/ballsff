/**
 * Standings views (Nov 26, 2026): the same table by division, by conference (league in
 * baseball) or as one league-wide list, plus a team's spot in each for its profile.
 * Division order is the feed's own (it applies tiebreakers); conference and league-wide
 * lists are ordered by win percentage (points in soccer), then wins.
 */
import type { SportKey } from "./sports-config";

export interface ViewTeam {
  code: string;
  name: string;
  wins: number;
  losses: number;
  ties: number;
  otLosses: number;
  winPct: number;
  pointsFor?: number | undefined;
}

export interface ViewGroup<T extends ViewTeam = ViewTeam> {
  group: string;
  parent: string;
  teams: T[];
}

export type StandingsView = "division" | "conference" | "league";

/** "Conference" everywhere except baseball, where the AL and NL are "leagues". */
export function conferenceWord(sport: SportKey) {
  return sport === "mlb" ? "League" : "Conference";
}

/** True when a sport's standings come as divisions inside conferences. */
export function hasViews(groups: ViewGroup[]) {
  const parents = new Set(groups.map((g) => g.parent).filter(Boolean));
  return parents.size >= 1 && groups.length > parents.size;
}

function better(sport: SportKey) {
  return (a: ViewTeam, b: ViewTeam) => {
    if (sport === "soccer") return (b.pointsFor ?? 0) - (a.pointsFor ?? 0) || b.wins - a.wins;
    // Hockey: points (2 per win, 1 per OT loss) when records are close in games played.
    if (sport === "nhl") return b.wins * 2 + b.otLosses - (a.wins * 2 + a.otLosses) || b.winPct - a.winPct;
    return b.winPct - a.winPct || b.wins - a.wins || a.losses - b.losses;
  };
}

export function standingsView<T extends ViewTeam>(groups: ViewGroup<T>[], view: StandingsView, sport: SportKey, leagueName = "League"): ViewGroup<T>[] {
  if (view === "division" || !hasViews(groups)) return groups;
  const cmp = better(sport);
  if (view === "league") return [{ group: leagueName, parent: "", teams: groups.flatMap((g) => g.teams).sort(cmp) }];
  const byParent = new Map<string, T[]>();
  for (const g of groups) {
    const key = g.parent || g.group;
    byParent.set(key, [...(byParent.get(key) ?? []), ...g.teams]);
  }
  return [...byParent.entries()].map(([parent, teams]) => ({ group: parent, parent: "", teams: [...teams].sort(cmp) }));
}

export interface TeamSpot {
  rank: number;
  of: number;
  name: string;
}

/** Where one team sits in its division, conference and the whole league. */
export function teamSpots(groups: ViewGroup[], code: string, sport: SportKey): { division?: TeamSpot; conference?: TeamSpot; league?: TeamSpot } {
  const c = code.toUpperCase();
  const spot = (list: ViewGroup[]): TeamSpot | undefined => {
    for (const g of list) {
      const i = g.teams.findIndex((t) => t.code.toUpperCase() === c);
      if (i >= 0) return { rank: i + 1, of: g.teams.length, name: g.group };
    }
    return undefined;
  };
  const out: { division?: TeamSpot; conference?: TeamSpot; league?: TeamSpot } = {};
  const division = spot(groups);
  if (division) out.division = division;
  if (hasViews(groups)) {
    const conf = spot(standingsView(groups, "conference", sport));
    const league = spot(standingsView(groups, "league", sport));
    if (conf) out.conference = conf;
    if (league) out.league = league;
  }
  return out;
}

/** 1st, 2nd, 3rd, 4th… */
export function ordinal(n: number) {
  const s = ["th", "st", "nd", "rd"], v = n % 100;
  return `${n}${s[(v - 20) % 10] ?? s[v] ?? s[0]}`;
}

/** Seasons that span two calendar years are shown as "2025-26". */
export function seasonLabel(sport: SportKey, year: number) {
  return ["nba", "nhl", "ncaamb", "ncaawb", "soccer"].includes(sport) ? `${year - 1}-${String(year).slice(2)}` : String(year);
}

/** The current season and the nine before it. */
export function seasonOptions(current: number) {
  return Array.from({ length: 10 }, (_, i) => current - i);
}
