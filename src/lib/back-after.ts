/** Back after a while: what has gone stale, and how old a thing says it is. */

export const DAY = 24 * 60 * 60 * 1000;
/** "Your game is waiting" stops the screen for this long; after that it is a quiet line. The game itself stays. */
export const STALE_GAME = 2 * DAY;

export const longAgo = (when: number, ms: number, now = Date.now()): boolean => now - when > ms;

/** "today", "yesterday", "5 days ago", "3 weeks ago", "2 months ago". */
export function agoWords(when: string | number, now = Date.now()): string {
  const days = Math.max(0, Math.floor((now - new Date(when).getTime()) / DAY));
  if (days < 2) return days ? "yesterday" : "today";
  if (days < 14) return `${days} days ago`;
  if (days < 60) return `${Math.floor(days / 7)} weeks ago`;
  return `${Math.floor(days / 30)} months ago`;
}

/** Of what is unread, how much came since he last opened it. `seen` = what was there then (null = never noted). */
export function newSince(card: { waiting: number; queue?: readonly string[] }, seen: readonly string[] | null): number {
  if (!seen) return card.waiting;
  if (!card.queue) return Math.max(0, card.waiting - seen.length);
  const old = new Set(seen);
  return card.queue.filter((id) => !old.has(id)).length;
}

const key = (at: string) => `bb-career-seen:${at}`;
export function seenAt(at: string): string[] | null {
  try {
    const v: unknown = JSON.parse(localStorage.getItem(key(at)) ?? "null");
    return Array.isArray(v) ? v.map(String) : null;
  } catch {
    return null;
  }
}
export function noteSeen(at: string, ids: readonly string[]): void {
  try {
    localStorage.setItem(key(at), JSON.stringify(ids));
  } catch {
    /* storage off: the card keeps counting all of it */
  }
}
