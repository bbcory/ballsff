export type Role = "member" | "commissioner";

export type DuesStatus = "paid" | "unpaid" | "commish";

export const DUES_LABELS: Record<DuesStatus, string> = {
  paid: "Paid",
  unpaid: "Unpaid",
  commish: "Commish covered",
};

export interface Team {
  id: string;
  name: string;
  abbrev: string;
  owner_name: string;
  sort_order: number;
  dues_status: DuesStatus;
  espn_team_id: number | null;
}

export interface NewsPost {
  id: string;
  title: string;
  body: string;
  pinned: boolean;
  created_at: string;
}

export interface RuleSection {
  id: string;
  title: string;
  body: string;
  sort_order: number;
}


export interface RosterPlayer {
  id: string;
  team_id: string;
  name: string;
  position: string;
  nfl_team: string;
  notes: string;
  sort_order: number;
  espn_player_id?: number | null;
  lineup_slot?: string;
}

export interface DraftPick {
  id: string;
  year: number;
  round: number;
  original_team_id: string;
  current_team_id: string;
  notes: string;
}

export interface RankingWeek {
  id: string;
  season: number;
  week: number;
  intro: string;
  created_at: string;
  auto_generated?: boolean;
}

export interface RankingEntry {
  id: string;
  week_id: string;
  team_id: string;
  rank: number;
  note: string;
}

export interface Trade {
  id: string;
  status: "pending" | "accepted" | "rejected";
  proposed_by: string;
  team_a_id: string;
  team_b_id: string;
  note: string;
  created_at: string;
  resolved_at: string | null;
}

export interface TradeItem {
  id: string;
  trade_id: string;
  kind: "player" | "pick";
  player_id: string | null;
  pick_id: string | null;
  label: string;
  from_team_id: string;
  to_team_id: string;
}

export interface HistoryEntry {
  id: string;
  title: string;
  season_year: number | null;
  category: string;
  body: string;
  created_at: string;
}

export interface Announcement {
  id: string;
  body: string;
  created_at: string;
}

export interface PlayerRanking {
  id: string;
  rank: number;
  prev_rank: number | null;
  name: string;
  position: string;
  nfl_team: string;
  tier: string;
  source: string;
}


export interface RecapAward {
  label: string;
  winner: string;
  detail: string;
}

export interface WeeklyRecap {
  id: string;
  season: number;
  week: number;
  headline: string;
  body: string;
  matchup_home: string;
  matchup_away: string;
  matchup_note: string;
  awards: RecapAward[];
  created_at: string;
}

export const POSITIONS = ["QB", "RB", "WR", "TE", "K", "DEF", "FLEX", "BENCH", "IR"];

export function ordinal(n: number) {
  const s = ["th", "st", "nd", "rd"];
  const v = n % 100;
  const suffix = s[(v - 20) % 10] ?? s[v] ?? "th";
  return `${n}${suffix}`;
}

export interface CheckIn {
  id: string;
  display_name: string;
  espn_team_id: number | null;
  team_name: string;
  created_at: string;
}

/* ---------------- Positional (position-group) team rankings ---------------- */

export const POSITION_GROUPS = ["QB", "RB", "WR", "TE", "OVERALL"] as const;
export type PositionGroup = (typeof POSITION_GROUPS)[number];

/** Groups the commissioner ranks by hand. OVERALL is computed from these. */
export const RANKED_GROUPS = ["QB", "RB", "WR", "TE"] as const;
export type RankedGroup = (typeof RANKED_GROUPS)[number];

export const POSITION_GROUP_LABELS: Record<PositionGroup, string> = {
  QB: "Quarterbacks",
  RB: "Running Backs",
  WR: "Wide Receivers",
  TE: "Tight Ends",
  OVERALL: "Overall Roster",
};

export interface PositionalEdition {
  id: string;
  season: number;
  label: string;
  intro: string;
  created_at: string;
  is_published?: boolean;
}

export interface PositionalEntry {
  id: string;
  edition_id: string;
  position_group: string;
  team_id: string;
  rank: number;
  note: string;
}
