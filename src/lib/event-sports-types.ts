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
  sets: Array<{ games: number | null; tiebreak?: number | null; won?: boolean }>;
  winner?: boolean;
  serving?: boolean;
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
}

export interface EventStandings {
  title: string;
  columns: string[];
  rows: Array<{ pos: string; name: string; sub?: string; cells: string[] }>;
  extra?: { title: string; columns: string[]; rows: Array<{ pos: string; name: string; cells: string[] }> };
  note?: string;
}
