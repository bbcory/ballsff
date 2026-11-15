/** Shapes for the live situation panels. Client-safe (no server imports). */
import type { SoccerLineup } from "./soccer-events";

export interface PlayerChip {
  id: string;
  name: string;
  detail: string;
  sub: string;
  headshot: string;
}

export interface PitchEvent {
  index: number;
  result: string;
  kind: "ball" | "strike" | "in-play" | "other";
  pitch: string;
  velocity: string;
  /** 0-100 left-to-right and bottom-to-top inside the strike-zone box. */
  x: number | null;
  y: number | null;
}

export interface MlbSituation {
  kind: "mlb";
  half: string;
  outs: number;
  balls: number;
  strikes: number;
  batter: PlayerChip | null;
  pitcher: PlayerChip | null;
  onDeck: PlayerChip | null;
  inHole: PlayerChip | null;
  bases: { first: PlayerChip | null; second: PlayerChip | null; third: PlayerChip | null };
  pitches: PitchEvent[];
  splits: Array<{ label: string; value: string; sub: string }>;
}

export interface FootballSituation {
  kind: "football";
  possession: string;
  downDistance: string;
  ballSpot: string;
  isRedZone: boolean;
  /** 0-100 from the away end zone to the home end zone. */
  ballPct: number | null;
  firstDownPct: number | null;
  /** Which end zone the offense is driving at (null when unknown). */
  attacking?: "home" | "away" | null;
  /** Yards to the end zone the offense is attacking. */
  yardsToGoal?: number | null;
  driveSummary: string;
  driveStart: string;
  timeouts: { home: number | null; away: number | null };
  lastPlay: string;
  /** Home team's live win chance, 0-100, when the feed publishes one. */
  winPct: number | null;
  leaders: PlayerChip[];
}

export interface BasketballSituation {
  kind: "basketball";
  run: string;
  periods: { labels: string[]; home: string[]; away: string[] };
  bonus: { home: boolean; away: boolean };
  fouls: { home: number | null; away: number | null };
  timeouts: { home: number | null; away: number | null };
  hot: PlayerChip[];
  foulTrouble: PlayerChip[];
  /** Who is on the floor right now, per team, with points and fouls. */
  onCourt: { home: CourtPlayer[]; away: CourtPlayer[] };
  codes: { home: string; away: string };
  /** Close game, final minutes. */
  clutch: boolean;
}

export interface CourtPlayer {
  id: string;
  name: string;
  pts: number;
  fouls: number;
  trouble: boolean;
}

export interface HockeySituation {
  kind: "hockey";
  strength: string;
  penalties: Array<{ team: string; text: string }>;
  goalies: PlayerChip[];
  shots: { labels: string[]; home: string[]; away: string[] };
  emptyNet: string;
}

export interface SoccerSituation {
  kind: "soccer";
  possession: { home: number | null; away: number | null };
  shots: { home: number; away: number; homeOnTarget: number; awayOnTarget: number };
  cards: { home: number; away: number };
  corners: { home: number; away: number };
  formation: { home: string; away: string };
  lineups: { home: PlayerChip[]; away: PlayerChip[] };
  /** Starting XI in formation order plus substitutes used, for the pitch drawing. */
  xi?: SoccerLineup[];
}

export interface FinalSummary {
  kind: "final";
  periods: { labels: string[]; home: string[]; away: string[] };
  homeCode: string;
  awayCode: string;
  leaders: PlayerChip[];
  moment: string;
}

export type SituationCard =
  | MlbSituation
  | FootballSituation
  | BasketballSituation
  | HockeySituation
  | SoccerSituation
  | FinalSummary;

