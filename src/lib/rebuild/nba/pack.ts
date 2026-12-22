/**
 * Rebuild NBA — the starting-league data pack. Built offline by scripts/rebuild-data/nba-build.ts
 * from open ESPN box scores (SportsDataverse releases) and ESPN's public roster, schedule and
 * player pages, and served as a static file (public/rebuild-data/nba.v<N>.json).
 * Never hand-edit the file: rebuild it.
 */
import type { NAttrs, NContract, NPos, NStat, NTeam, NTend, NYear } from "./types";

export const NBA_PACK_VERSION = 1;
export const nbaPackUrl = (v = NBA_PACK_VERSION) => `/rebuild-data/nba.v${v}.json`;
export const nbaBiosUrl = (v = NBA_PACK_VERSION) => `/rebuild-data/nba-bios.v${v}.json`;

export interface PackPlayer {
  id: string;
  n: string;
  p: NPos;
  p2?: NPos;
  /** Team index, -1 = free agent. */
  t: number;
  j: string;
  bd: number;
  ht: number;
  wt: number;
  exp: number;
  col: string;
  from?: string;
  dr?: [number, number, number];
  ovr: number;
  a: NAttrs;
  td: NTend;
  c?: NContract;
  r?: "nba" | "tw";
  /** This season so far and career before it. */
  s: NStat;
  cs: NStat;
  yrs?: NYear[];
  bird: number;
  /** Minutes a game this season (sets the starting rotation). */
  mpg: number;
  /** Listed out right now. */
  out?: 1;
}

export interface PackProspect {
  rk: number;
  n: string;
  p: NPos;
  p2?: NPos;
  ht: number;
  wt: number;
  col: string;
  /** Fr., So., Jr., Sr., or a birth year for players overseas. */
  cl: string;
  /** ESPN college athlete id when the player was found in this season's college box scores. */
  id?: string;
  /** His college season so far. */
  line?: NStat;
}

/** A game: [id, day, home, away, home score, away score, overtimes]. Scores missing = not played yet. */
export type PackGame = [number, number, number, number, number?, number?, number?];

export interface NbaPack {
  v: number;
  /** Day the pack was built (YYYY-MM-DD). */
  built: string;
  /** Season the pack starts in (2027 = 2026-27) and the first day not played yet. */
  season: number;
  day: number;
  credit: string;
  cap: number;
  teams: NTeam[];
  players: PackPlayer[];
  games: PackGame[];
  /** Real head coaches by team: name and seasons as a head coach. */
  coaches: { n: string; exp: number }[];
  /** Traded first-round picks: [year, original team, owner, protected top-N (0 = none), swap right (1/0)]. */
  picks: [number, number, number, number, number][];
  prospects: PackProspect[];
}

/** Bios for past players (past eras): id → [birth year, height in inches, weight, draft year, draft pick (0 = undrafted)]. */
export type NbaBios = Record<string, [number, number, number, number, number]>;
