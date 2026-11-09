import type { SportKey } from "./sports-config";

export interface PostseasonTeam {
  code: string;
  name: string;
  logo: string;
  seed: number | null;
  score: number | null;
  winner: boolean;
  wins: number | null;
}

export interface PostseasonGame {
  id: string;
  date: string;
  status: "pre" | "in" | "post";
  detail: string;
  /** The feed's game note, e.g. "Rose Bowl Game presented by Prudential". */
  note?: string;
  home: PostseasonTeam;
  away: PostseasonTeam;
}

export interface PostseasonMatchup {
  key: string;
  region: string;
  /** "MIL 1 - 3 IND" style, empty for single-game rounds. */
  seriesNote: string;
  games: PostseasonGame[];
}

export interface PostseasonRound {
  name: string;
  order: number;
  matchups: PostseasonMatchup[];
}

export interface PostseasonBracket {
  sport: SportKey;
  season: number;
  title: string;
  regions: string[];
  rounds: PostseasonRound[];
  updatedAt: string;
}
