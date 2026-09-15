/**
 * A player someone tried to add while their roster was full. Kept for this
 * app session only, so My Team can finish the add right after a drop.
 */
const KEY = "bb-pending-add";

export interface PendingAdd {
  leagueId: string;
  playerId: string;
  playerName: string;
}

export function setPendingAdd(value: PendingAdd) {
  try {
    sessionStorage.setItem(KEY, JSON.stringify(value));
  } catch {
    /* storage blocked — the add just won't carry over */
  }
}

export function getPendingAdd(leagueId: string | null): PendingAdd | null {
  if (!leagueId) return null;
  try {
    const raw = sessionStorage.getItem(KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as PendingAdd;
    return parsed.leagueId === leagueId ? parsed : null;
  } catch {
    return null;
  }
}

export function clearPendingAdd() {
  try {
    sessionStorage.removeItem(KEY);
  } catch {
    /* nothing to clear */
  }
}
