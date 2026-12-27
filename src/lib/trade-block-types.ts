/** Shared shapes for the trade hub. Safe to import from components. */

export type BlockStatus = "shopping" | "listening" | "untouchable";

export const BLOCK_LABELS: Record<BlockStatus, string> = {
  shopping: "Shopping",
  listening: "Listening",
  untouchable: "Untouchable",
};

export const BLOCK_TONE: Record<BlockStatus, string> = {
  shopping: "border-success/40 bg-success/15 text-success",
  listening: "border-warning/40 bg-warning/15 text-warning",
  untouchable: "border-destructive/40 bg-destructive/15 text-destructive",
};

export interface HubPlayer {
  playerId: string;
  teamId: string;
  name: string;
  position: string;
  nflTeam: string;
  headshot: string | null;
  injury: string;
  value: number;
  status: BlockStatus | null;
  note: string;
  targetedBy: string[];
  /** Positions the owner wants back for this player (optional). */
  asking?: string[];
  /** When the player went on the block (ISO), null if not listed. */
  listedAt?: string | null;
}

export interface HubPick {
  pickId: string;
  teamId: string;
  season: number;
  round: number;
  label: string;
  status: BlockStatus | null;
  note: string;
}

export interface HubWant {
  teamId: string;
  positions: string[];
  rounds: number[];
  note: string;
}

export interface TradeHubData {
  sport: "nfl" | "nba" | "nhl" | "mlb" | "ncaaf";
  myTeamId: string | null;
  isCommish: boolean;
  dynasty: boolean;
  teams: { id: string; name: string; abbr: string; ownerUserId?: string | null }[];
  /** Teams that can be in a trade right now: null = all, [] = none (deadline passed), else only these, with each other. */
  tradeable?: string[] | null;
  /** Newer values or a newer "who can trade" are being built: ask again in a few seconds. */
  refreshing?: boolean;
  players: HubPlayer[];
  picks: HubPick[];
  wants: HubWant[];
  targets: { teamId: string; playerId: string }[];
  counts: { onBlock: number; untouchable: number; offersForMe: number; myListed: number };
}

export interface PackageSuggestion {
  playerIds: string[];
  names: string[];
  value: number;
  gap: number;
  label: string;
}

/** What a manager is shopping, in one line of plain words. */
export function wantsLine(w: HubWant | undefined): string {
  if (!w) return "";
  const bits: string[] = [];
  if (w.positions.length) bits.push(w.positions.join(", "));
  if (w.rounds.length) bits.push(w.rounds.map((r) => `Round ${r} picks`).join(", "));
  if (w.note) bits.push(w.note);
  return bits.join(" · ");
}
