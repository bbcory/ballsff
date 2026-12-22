/**
 * Rebuild NHL — the starting-league data pack. Built offline by scripts/rebuild-data/nhl-build.ts
 * from public data (NHL feed, SportsDataverse box scores, CapWages contract pages) and served as a
 * static file (public/rebuild-data/nhl.v<N>.json). Never hand-edit the file: rebuild it.
 */
import type { HCoach, HGame, HPick, HPlayer, HPos, HStat, HTeam } from "./types";

export const NHL_PACK_VERSION = 1;
export const nhlPackUrl = (v = NHL_PACK_VERSION) => `/rebuild-data/nhl.v${v}.json`;

/** Real league numbers the sim is tested against (measured by the build from real games). Per team per game unless noted. */
export interface HTargets {
  /** Goals (shootout deciders not counted). */
  gpg: number;
  /** Shots on goal. */
  spg: number;
  /** League save percentage. */
  sv: number;
  /** Power-play success rate, and power plays per team per game. */
  ppPct: number;
  ppOpp: number;
  pim: number;
  hits: number;
  blocks: number;
  /** Assists per goal. */
  apg: number;
  /** Players a season (82-game pace) with 50 goals, 40 goals, 100 points. */
  fifty: number;
  forty: number;
  hundred: number;
  /** The scoring leader's points and the goal leader's goals. */
  leader: number;
  goalLeader: number;
  /** Spread of standings points (standard deviation), and the best and worst teams. */
  ptsSd: number;
  best: number;
  worst: number;
  /** Share of games decided in overtime or a shootout. */
  otShare: number;
  /** Shutouts a season, league-wide. */
  shutouts: number;
  /** Average ice time (minutes) of the 30 busiest forwards and defensemen. */
  topF: number;
  topD: number;
  /** Power-play goals. */
  ppGoals: number;
}

/** A real prospect as listed on a public ranking (name, position, club). Ratings are the app's own. */
export interface RawProspect {
  rk: number;
  n: string;
  p: HPos;
  club: string;
  lg: string;
}

export interface HPack {
  v: number;
  /** Day the pack was built (YYYY-MM-DD). */
  built: string;
  /** Season the pack starts in, named by the year it ends (2027 = 2026-27). */
  season: number;
  /** Opening night (YYYY-MM-DD); day 0 of the season. */
  start: string;
  /** First day with a game that hasn't been played for real yet. */
  day: number;
  /** Last day of the regular season, the trade deadline and the All-Star break. */
  end: number;
  deadline: number;
  allStar: [number, number];
  credit: string;
  /** Who wears the letters today, by league id: captain ("" when the team has none), then alternates. */
  letters?: Record<string, { c: string; a: string[] }>;
  teams: HTeam[];
  /** Every player a team holds: NHL roster, injured lists, AHL, and unsigned draft picks playing elsewhere. */
  players: HPlayer[];
  /** The real regular-season schedule, with real scores for games already played. */
  schedule: HGame[];
  /** Real stats this season so far, and real career totals before it, by player id. */
  stats: Record<string, HStat>;
  career: Record<string, HStat>;
  /** Draft picks for the next three drafts and who holds each today (conditions on traded picks are not carried). */
  picks: HPick[];
  /** Dead money by team: buyouts, kept salary and the like, by season from the pack's season. */
  dead: { t: number; n: string; amt: number[] }[];
  /** Head coach of each team (same order as teams). */
  coaches: HCoach[];
  targets: HTargets;
  /** The next draft class's public top of the board. */
  prospects: RawProspect[];
  /** First and last names by country, and junior / college / European clubs by league, for players the app makes. */
  names: Record<string, { f: string[]; l: string[] }>;
  clubs: Record<string, string[]>;
  report: { noId: number; appContracts: number; players: number };
}
