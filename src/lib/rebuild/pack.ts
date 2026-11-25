/**
 * Rebuild — the starting-league data pack. Built offline by
 * scripts/rebuild-data/build.ts from nflverse open data and served as a static
 * file (public/rebuild-data/nfl.v<N>.json). Never hand-edit the file: rebuild it.
 */
import type { Player, Pos, ScheduledGame, StatLine, Team } from "./types";

export const REBUILD_PACK_VERSION = 3;

export const rebuildPackUrl = (v = REBUILD_PACK_VERSION) => `/rebuild-data/nfl.v${v}.json`;

export interface RebuildPack {
  v: number;
  /** Day the pack was built (YYYY-MM-DD). */
  built: string;
  /** NFL season the pack starts in (2026 = the 2026-27 season). */
  season: number;
  /** First week that hasn't been played for real yet. */
  week: number;
  credit: string;
  teams: Team[];
  /** Every player on a roster (active, practice squad, injured reserve). */
  players: Player[];
  /** The real regular-season schedule, with real scores for games already played. */
  schedule: ScheduledGame[];
  /** Real season stats so far, by player id, so leaders pages start from the truth. */
  stats: Record<string, StatLine>;
  /** League salary cap for the pack's season ($K). */
  cap: number;
  /** Each team's carried-over cap room ($K), so starting cap space matches real teams' situations. */
  capCarry: number[];
  /** Real draft prospects by draft year (public big boards); generated players fill the rest. */
  prospects: Record<string, RawProspect[]>;
}

/** A real prospect as listed on a public big board (name, position, school, size, board rank). */
export interface RawProspect {
  rk: number;
  n: string;
  p: Pos;
  col: string;
  ht: number;
  wt: number;
}
