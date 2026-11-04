/** Shared types for the live (multiplayer) mock draft rooms. */

export interface RoomSeat {
  id: string;
  slot: number;
  team_name: string;
  display_name: string;
  is_ai: boolean;
  ready: boolean;
  autopick: boolean;
  mine?: boolean;
}

export interface RoomPick {
  overall: number;
  round: number;
  slot: number;
  team_name: string;
  drafted_by: string;
  is_ai: boolean;
  player_name: string;
  position: string;
  nfl_team: string;
  player_rank: number;
}

export interface RoomBoardPlayer {
  id: string;
  rank: number;
  name: string;
  position: string;
  nfl_team: string;
}

export interface Room {
  id: string;
  code: string;
  name: string;
  host_key: string;
  team_count: number;
  rounds: number;
  seconds_per_pick: number;
  ai_speed_ms: number;
  status: "lobby" | "drafting" | "complete";
  current_overall: number;
  pick_deadline: string | null;
  created_at: string;
}

export interface RoomState {
  room: Room;
  seats: RoomSeat[];
  picks: RoomPick[];
  board: RoomBoardPlayer[];
}

export interface RoomSummary {
  id: string;
  code: string;
  name: string;
  status: string;
  team_count: number;
  rounds: number;
  seconds_per_pick: number;
  created_at: string;
  humans: number;
}

export function makeClaimKey(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") return crypto.randomUUID();
  return Math.random().toString(36).slice(2) + Date.now().toString(36);
}

const CLAIM_STORAGE = "mock-room-claim-key";

export function getClaimKey(): string {
  if (typeof window === "undefined") return "";
  let key = window.localStorage.getItem(CLAIM_STORAGE);
  if (!key) {
    key = makeClaimKey();
    window.localStorage.setItem(CLAIM_STORAGE, key);
  }
  return key;
}
