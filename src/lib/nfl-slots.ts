/**
 * Which NFL positions can fill each lineup slot. The one rule for lineups (server
 * and screens), lineup alerts and the auto-fill after a draft. Taxi players live in
 * taxi_spots, never in a lineup slot.
 */
export const NFL_SLOT_POSITIONS: Record<string, readonly string[]> = {
  FLEX: ["RB", "WR", "TE"],
  SUPERFLEX: ["QB", "RB", "WR", "TE"],
  OP: ["QB", "RB", "WR", "TE"],
  WRRB: ["RB", "WR"],
  RBWR: ["RB", "WR"],
  WRTE: ["WR", "TE"],
};

/** Can a player at `position` go in `slot`? Bench and IR take anyone; taxi spots take nobody. */
export function nflSlotAccepts(slot: string, position: string): boolean {
  if (slot === "BN" || slot === "IR") return true;
  if (slot === "TAXI") return false;
  const many = NFL_SLOT_POSITIONS[slot];
  return many ? many.includes(position) : slot === position;
}

/** How many positions a slot takes (fill the pickiest slots first). */
export function nflSlotBreadth(slot: string): number {
  return NFL_SLOT_POSITIONS[slot]?.length ?? 1;
}
