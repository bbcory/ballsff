/** Shared (browser-safe) types and labels for the BB Score leaderboards. */

import type { BBSport } from "./bb-score";

export const LEADER_RANGES = ["season", "7", "30", "90", "all"] as const;
export type LeaderRange = (typeof LEADER_RANGES)[number];

export const RANGE_LABELS: Record<LeaderRange, string> = {
  season: "Season",
  "7": "7 days",
  "30": "30 days",
  "90": "90 days",
  all: "All time",
};

export type LeaderMode = "game" | "average";

export function isLeaderRange(value: unknown): value is LeaderRange {
  return typeof value === "string" && (LEADER_RANGES as readonly string[]).includes(value);
}

export interface LeaderRow {
  athleteId: string;
  name: string;
  team: string;
  position: string;
  score: number;
  /** Single-game rows only. */
  gameId: string;
  date: string;
  headline: string;
  /** Average rows only. */
  games: number;
  best: number;
}

/** Minimum games a player needs before their average can rank. */
export const MIN_GAMES: Record<BBSport, number> = {
  nfl: 4,
  ncaaf: 4,
  nba: 10,
  ncaam: 8,
  ncaaw: 8,
  mlb: 15,
  nhl: 10,
  soccer: 5,
  wnba: 8,
  ncaabsb: 10,
};

export function minGamesFor(sport: BBSport, range: LeaderRange) {
  const base = MIN_GAMES[sport];
  if (range === "7") return 2;
  if (range === "30") return Math.max(3, Math.round(base / 2));
  return base;
}
