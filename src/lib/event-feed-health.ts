/**
 * Keeps finished events from looking live (Nov 27, 2026). Cory got "Event feed stopped
 * updating: TENNIS" pushes every hour or two overnight: the tennis tour's feed went empty
 * after the last tournament ended, an empty answer never replaces the stored board, so the
 * stored board kept its last tournament as live forever. Every minute the job then asked
 * for that tournament's details, the feed no longer had it, and the health check called it
 * a broken feed. Pure, tested in tests/event-feed-health.test.ts.
 */

export interface BoardEvent { id: string; state: string; start?: string; end?: string }

/** How long past its end date an event may still say "live" (time zones, rain delays). */
export const LIVE_GRACE_MS = 36 * 3_600_000;

/** An event still marked live well after its end date is finished. */
export function settleEvent<T extends BoardEvent>(e: T, now: number): T {
  if (e.state !== "in") return e;
  const end = Date.parse(e.end || e.start || "");
  return Number.isFinite(end) && now - end > LIVE_GRACE_MS ? ({ ...e, state: "post" } as T) : e;
}

export function settleBoard<T extends BoardEvent>(list: T[], now: number): T[] {
  return list.map((e) => settleEvent(e, now));
}

/** "detail:<sport>:<competition>:<eventId>:<session>" → its board key and event id. */
export function detailParts(key: string): { board: string; eventId: string } | null {
  const m = /^detail:([^:]+):([^:]*):([^:]+):/.exec(key);
  return m ? { board: `board:${m[1]}:${m[2]}`, eventId: m[3]! } : null;
}

/**
 * Is a stored live detail really a broken feed? Only when its event is still live on its
 * board. An event gone from the board, or finished there, just stopped being live.
 * Rows that aren't event details (UFC fights, boards) are judged as before.
 */
export function isRealStall(key: string, boards: Map<string, BoardEvent[]>, now: number): boolean {
  const p = detailParts(key);
  if (!p) return true;
  const board = boards.get(p.board);
  if (!board) return true;
  const e = board.find((x) => x.id === p.eventId);
  return Boolean(e && settleEvent(e, now).state === "in");
}
