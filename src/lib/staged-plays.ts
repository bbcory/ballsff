/**
 * Staged reveal for the live play feed. Data lands in the cache instantly;
 * the screen releases new plays one card at a time so every play gets its
 * own arrival instead of a pile appearing in one frame. Pure so it can be
 * tested; the hook (use-staged-plays.ts) owns the timers.
 *
 * Plays are keyed by `sequence` and arrive newest first. "Revealed through"
 * is the highest sequence allowed on screen.
 */

/** Gap between staged cards. Six plays finish in about two seconds. */
export const STAGE_STEP_MS = 380;
/** Above this many new plays at once, the older ones show immediately. */
export const STAGE_MAX = 6;
/** How many of a big batch still get their own arrival. */
export const STAGE_TAIL = 3;

export interface StagePlan {
  /** Reveal these sequences right away (ascending). */
  immediate: number[];
  /** Then reveal these one per STAGE_STEP_MS (ascending). */
  staged: number[];
}

/**
 * Decide how newly arrived plays should appear.
 * - Not live, first load, or the screen was hidden: everything at once.
 * - One new play: at once (most arrivals are singles; they should feel instant).
 * - 2..STAGE_MAX new plays: all staged, oldest first.
 * - More than STAGE_MAX: everything but the newest STAGE_TAIL at once, then the tail staged.
 */
export function planReveal(
  incoming: readonly number[],
  revealedThrough: number,
  opts: { live: boolean; visible: boolean; primed: boolean },
): StagePlan {
  const fresh = [...new Set(incoming.filter((s) => s > revealedThrough))].sort((a, b) => a - b);
  if (fresh.length === 0) return { immediate: [], staged: [] };
  if (!opts.live || !opts.visible || !opts.primed || fresh.length === 1) return { immediate: fresh, staged: [] };
  if (fresh.length <= STAGE_MAX) return { immediate: [], staged: fresh };
  const cut = fresh.length - STAGE_TAIL;
  return { immediate: fresh.slice(0, cut), staged: fresh.slice(cut) };
}

/** The plays allowed on screen: everything at or below the revealed mark. */
export function visiblePlays<T extends { sequence: number }>(plays: T[], revealedThrough: number): T[] {
  if (revealedThrough === Infinity || plays.every((p) => p.sequence <= revealedThrough)) return plays;
  return plays.filter((p) => p.sequence <= revealedThrough);
}

/** Highest sequence in a list, or -Infinity for an empty one. */
export function newestSequence(plays: readonly { sequence: number }[]): number {
  let max = -Infinity;
  for (const p of plays) if (p.sequence > max) max = p.sequence;
  return max;
}
