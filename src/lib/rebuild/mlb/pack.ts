/**
 * Rebuild MLB — the starting-league data pack. Built offline by scripts/rebuild-data/mlb-build.ts from
 * MLB's public stats feed, Baseball Savant leaderboards and FanGraphs RosterResource pages, and served as
 * a static file (public/rebuild-data/mlb.v<N>.json). Never hand-edit the file: rebuild it.
 */
import type { MCoach, MEnv, MPlayer, MTeam, PackGame } from "./types";

export const MLB_PACK_VERSION = 1;
export const mlbPackUrl = (v = MLB_PACK_VERSION) => `/rebuild-data/mlb.v${v}.json`;

export interface MlbPack {
  v: number;
  /** Day the pack was built (YYYY-MM-DD). */
  built: string;
  /** The season a new save plays first (2027), and the date of its Opening Day. */
  season: number;
  day0: string;
  /** First and last day (season days) of the All-Star break. */
  asb: [number, number];
  credit: string;
  env: MEnv;
  /** Level steps measured when the pack was built: how far each rate moves from a level to the majors (index = level). */
  steps: { h: Record<string, number[]>; p: Record<string, number[]> };
  /** Minimum salary for the first season ($K). */
  minSalary: number;
  teams: MTeam[];
  coaches: MCoach[];
  /** Every 40-man player, each club's best minor leaguers, and the unsigned free agents. */
  players: MPlayer[];
  /** The real schedule for the first season. */
  games: PackGame[];
  /** Name pools for generated players (mixed, never a real full name). */
  names: { f: string[]; l: string[] };
}

let packPromise: Promise<MlbPack> | null = null;

/** The pack (fetched once per app session). Browser only. */
export function loadMlbPack(): Promise<MlbPack> {
  if (!packPromise) {
    packPromise = fetch(mlbPackUrl())
      .then((r) => {
        if (!r.ok) throw new Error("The league data didn't load. Check your connection and try again.");
        return r.json() as Promise<MlbPack>;
      })
      .catch((e) => {
        packPromise = null;
        throw e;
      });
  }
  return packPromise;
}
