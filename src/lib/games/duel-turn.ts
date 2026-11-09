/** Whose move a stored duel is waiting on (no pack needed). */
export function duelTurnSide(movesSoFar: number): "a" | "b" {
  const spin = Math.floor(movesSoFar / 2);
  const first = spin % 2 === 0 ? "a" : "b";
  return movesSoFar % 2 === 0 ? first : first === "a" ? "b" : "a";
}

/** Is it this user's move in a stored duel row? */
export function duelTurnOf(row: { a_user: string; b_user: string | null; actions: unknown; status: string }, userId: string): boolean {
  if (row.status !== "active") return false;
  const n = Array.isArray(row.actions) ? row.actions.length : 0;
  const side = duelTurnSide(n);
  return side === "a" ? row.a_user === userId : row.b_user === userId;
}
