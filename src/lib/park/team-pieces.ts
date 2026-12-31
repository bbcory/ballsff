/**
 * Clothes won from the Park's computer teams (new look): beat a team once and one piece in its colors is yours, like the gold gloves.
 * Basketball's eight and football's eight give the same kinds of piece, one kind per place in the order. No coins, nothing bought.
 */
import { FOOTBALL_TEAMS } from "./football/teams";
import { lotRecord, phone as lotPhone } from "./football/lot/kept";
import { PARK_TEAMS } from "./game/teams";
import { phone, recordOf } from "./kept";

export type PieceKind = "headband" | "wristbands" | "sleeve" | "gloves" | "socks" | "shoes" | "cap" | "jacket";
/** By a team's place, 1 to 8: the further up, the bigger the piece. */
export const KINDS_BY_LEVEL: readonly PieceKind[] = ["headband", "wristbands", "sleeve", "gloves", "socks", "shoes", "cap", "jacket"];
const WORD: Record<PieceKind, string> = { headband: "headband", wristbands: "wristbands", sleeve: "arm sleeve", gloves: "gloves", socks: "socks", shoes: "shoes", cap: "cap", jacket: "jacket" };

export interface TeamPiece {
  team: string;
  kind: PieceKind;
  name: string;
  c: string;
  c2: string;
  says: string;
  have: () => boolean;
}

const piece = (t: { id: string; name: string; c: string; c2: string; level: number }, have: () => boolean): TeamPiece => {
  const kind = KINDS_BY_LEVEL[t.level - 1]!;
  return { team: t.id, kind, name: `${t.name} ${WORD[kind]}`, c: t.c, c2: t.c2, says: `Beat ${t.name}`, have };
};

export const TEAM_PIECES: readonly TeamPiece[] = [
  ...PARK_TEAMS.map((t) => piece(t, () => (recordOf(phone())[t.id]?.[0] ?? 0) > 0)),
  ...FOOTBALL_TEAMS.map((t) => piece(t, () => (lotRecord(lotPhone())[t.id]?.[0] ?? 0) > 0)),
];

/** What a first win over them got him, or nothing when it wasn't the first. */
export const pieceWon = (team: string, wins: number): TeamPiece | undefined => (wins === 1 ? TEAM_PIECES.find((p) => p.team === team) : undefined);
