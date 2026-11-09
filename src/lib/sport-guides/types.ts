import type { SportKey } from "@/lib/sports-config";

/** Drawings and tap-through demos the guide page can show (components/live/guide-visuals.tsx). */
export type GuideVisual =
  | "football-field"
  | "football-downs"
  | "football-scoring"
  | "basketball-court"
  | "basketball-fouls"
  | "baseball-diamond"
  | "baseball-count"
  | "strike-zone"
  | "hockey-rink"
  | "hockey-offside"
  | "soccer-pitch"
  | "soccer-offside"
  | "octagon-scorecard"
  | "race-track"
  | "race-points"
  | "golf-hole"
  | "tennis-court"
  | "tennis-score";

export interface GuidePlayer {
  name: string;
  /** Why this player is the example, in a sentence. */
  note: string;
}

export interface GuideSection {
  id: string;
  title: string;
  /** Paragraphs. `**bold**` is the only markup. */
  body: string[];
  visual?: GuideVisual;
  /** Real players who show this off — the "think of…" callout. */
  players?: GuidePlayer[];
  /** How this shows up on the BB Sports screen. */
  inApp?: string;
}

export interface SportGuide {
  sport: SportKey;
  /** "Hockey, explained" */
  title: string;
  /** One friendly line under the title. */
  tagline: string;
  /** Rough read time for the whole page. */
  minutes: number;
  /** The 30-second version: 3–6 short lines. */
  quick: string[];
  sections: GuideSection[];
  /** Words you'll hear on a broadcast, in plain English. */
  glossary: { term: string; plain: string }[];
  /** What the abbreviations on our Live screens mean. */
  onScreen: { label: string; plain: string }[];
}
