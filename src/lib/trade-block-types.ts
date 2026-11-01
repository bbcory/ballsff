/** Shared shapes for the trade hub. Safe to import from components. */

export type BlockStatus = "shopping" | "listening" | "untouchable";

export const BLOCK_LABELS: Record<BlockStatus, string> = {
  shopping: "Shopping",
  listening: "Listening",
  untouchable: "Untouchable",
};

export const BLOCK_TONE: Record<BlockStatus, string> = {
  shopping: "border-emerald-500/40 bg-emerald-500/15 text-emerald-400",
  listening: "border-amber-500/40 bg-amber-500/15 text-amber-400",
  untouchable: "border-rose-500/40 bg-rose-500/15 text-rose-400",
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
  teams: { id: string; name: string; abbr: string }[];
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
