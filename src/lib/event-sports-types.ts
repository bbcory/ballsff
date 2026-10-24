/** Shared shapes for the field/draw sports: NASCAR, F1, golf and tennis. Browser-safe. */

export type EventState = "pre" | "in" | "post";

export const EVENT_COMPETITIONS: Record<"nascar" | "f1" | "golf" | "tennis", Array<{ id: string; label: string }>> = {
  nascar: [
    { id: "", label: "Cup" },
    { id: "xfinity", label: "Xfinity" },
    { id: "truck", label: "Truck" },
  ],
  f1: [{ id: "", label: "Formula 1" }],
  golf: [
    { id: "", label: "PGA Tour" },
    { id: "lpga", label: "LPGA" },
  ],
  tennis: [
    { id: "", label: "ATP" },
    { id: "wta", label: "WTA" },
  ],
};

export interface EventCard {
  id: string;
  name: string;
  venue: string;
  start: string;
  end?: string;
  state: EventState;
  detail: string;
  /** e.g. leader / winner line */
  headline: string;
  major?: boolean;
}

export interface FieldRow {
  id: string;
  pos: string;
  name: string;
  flag?: string;
  headshot?: string;
  /** Car number, team, manufacturer… */
  sub?: string;
  /** Main number: to-par, gap, interval. */
  main: string;
  /** Extra labelled cells in column order. */
  cells: string[];
  /** Positions moved (+ up). */
  move?: number;
  out?: boolean;
  /** Team / manufacturer color (hex) and car number for broadcast badges. */
  color?: string;
  number?: string;
  /** Provider athlete id (profile sheet, rankings). */
  athleteId?: string;
  /** Live points impact: season points if it ended now and standings move. */
  proj?: { earned: number; total: number; rank: number; change: number };
  /** Golf cut status. */
  cut?: "safe" | "bubble-in" | "bubble-out" | "out";
  /** Golf tee time ISO + starting hole for groupings. */
  tee?: { at: string; startHole: number };
  /** Golf: per-round hole-by-hole for the scorecard sheet. */
  rounds?: Array<{ round: number; total: string; holes: Array<{ hole: number; strokes: number | null; par: number | null }> }>;
}

export interface FeedItem {
  id: string;
  label: string;
  text: string;
  tone?: "good" | "bad" | "flag" | "neutral";
  at?: string;
}

export interface InfoItem {
  label: string;
  value: string;
}

export interface TennisSide {
  name: string;
  flag?: string;
  seed?: string;
  athleteId?: string;
  rank?: number;
  sets: Array<{ games: number | null; tiebreak?: number | null; won?: boolean }>;
  winner?: boolean;
  serving?: boolean;
}

export interface Weather {
  tempF: number;
  windMph: number;
  rainPct: number | null;
  summary: string;
}

export interface FlagEvent {
  lap: number | null;
  kind: "green" | "yellow" | "red" | "sc" | "vsc" | "stage" | "checkered";
  label: string;
}

export interface ChartSeries {
  id: string;
  name: string;
  color: string;
  points: Array<number | null>;
}

export interface TennisMatch {
  id: string;
  group: string;
  round: string;
  court: string;
  start: string;
  state: EventState;
  detail: string;
  sides: [TennisSide, TennisSide];
  note: string;
}

export interface EventDetail {
  sport: "nascar" | "f1" | "golf" | "tennis";
  id: string;
  name: string;
  venue: string;
  state: EventState;
  detail: string;
  sessions: Array<{ id: string; label: string; state: EventState; start: string }>;
  session: string;
  columns: string[];
  mainLabel: string;
  rows: FieldRow[];
  cutLine?: string;
  feed: FeedItem[];
  info: InfoItem[];
  matches?: TennisMatch[];
  /** Golf course holes for the scorecard. */
  pars?: number[];
  updatedAt: string;
  note?: string;
  /** Big status line: "Lap 45 of 188", "Round 3", "4 matches live". */
  statusLine?: string;
  flagNow?: FlagEvent["kind"];
  countdownTo?: string;
  venueFacts?: InfoItem[];
  weather?: Weather | null;
  flags?: FlagEvent[];
  chart?: { title: string; invert: boolean; xLabel: string; series: ChartSeries[] };
  leaders?: Array<{ label: string; name: string; value: string }>;
  pastWinners?: Array<{ year: string; name: string; note?: string }>;
  holeStats?: Array<{ hole: number; par: number; yards: number | null; avg: number | null; rank: number | null }>;
}

export interface EventProfile {
  name: string;
  headshot?: string;
  bio: InfoItem[];
  stats: InfoItem[];
  results: Array<{ label: string; value: string }>;
  /** Golf hole-by-hole for every round played. */
  scorecard?: Array<{ round: number; total: string; holes: Array<{ hole: number; strokes: number | null; par: number | null }> }>;
}

export interface EventStandings {
  title: string;
  columns: string[];
  rows: Array<{ pos: string; name: string; sub?: string; cells: string[] }>;
  extra?: { title: string; columns: string[]; rows: Array<{ pos: string; name: string; cells: string[] }> };
  note?: string;
}
