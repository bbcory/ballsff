/**
 * Spoiler shield rules (pure; the per-device hook is in hidden-games.ts).
 */
export const HIDE_FOR_MS = 18 * 3600_000;

export interface HiddenEntry { id: string; at: number }

/** Entries still in force, newest 50. Pure. */
export function liveEntries(list: unknown, now: number): HiddenEntry[] {
  if (!Array.isArray(list)) return [];
  return list
    .filter((x): x is HiddenEntry => Boolean(x) && typeof (x as HiddenEntry).id === "string" && typeof (x as HiddenEntry).at === "number")
    .filter((x) => now - x.at < HIDE_FOR_MS)
    .slice(-50);
}

/** Add or remove one game. Pure. */
export function toggleEntry(list: HiddenEntry[], id: string, now: number): HiddenEntry[] {
  return list.some((x) => x.id === id) ? list.filter((x) => x.id !== id) : [...list, { id, at: now }].slice(-50);
}

type Maskable = { status: string; home: { score: number }; away: { score: number } };

/**
 * The same game with everything that gives the action away taken out. It is handed to the
 * screens as a game that hasn't started (status "pre"), which every card already draws with no
 * score, plus `hidden: true` so they can say "Scores hidden" instead of a start time. Pure.
 */
export function maskGame<T extends Maskable>(game: T): T & { hidden: true } {
  const g = game as T & Record<string, unknown>;
  return {
    ...game,
    status: "pre",
    hidden: true as const,
    home: { ...game.home, score: 0 },
    away: { ...game.away, score: 0 },
    ...("statusDetail" in g ? { statusDetail: "Scores hidden" } : {}),
    ...("period" in g ? { period: 0 } : {}),
    ...("clock" in g ? { clock: "" } : {}),
    ...("possession" in g ? { possession: "" } : {}),
    ...("isRedZone" in g ? { isRedZone: false } : {}),
    ...("situation" in g ? { situation: "" } : {}),
    ...("leaders" in g ? { leaders: [] } : {}),
    ...("events" in g ? { events: [] } : {}),
  } as T & { hidden: true };
}

/** Mask the hidden games in a list, leave the rest untouched. Pure. */
export function maskHidden<T extends Maskable & { externalId: string }>(games: T[], hidden: string[]): T[] {
  if (!hidden.length) return games;
  return games.map((g) => (hidden.includes(g.externalId) ? maskGame(g) : g));
}

