/**
 * Staged reveal for the live play feed. Data lands in the cache instantly;
 * the screen releases new plays one card at a time so every play gets its
 * own arrival instead of a pile appearing in one frame. Pure so it can be
 * tested; the hook (use-staged-plays.ts) owns the timers.
 *
 * Plays are keyed by `sequence` and arrive newest first. "Revealed through"
 * is the highest sequence allowed on screen.
 *
 * One at a time is only for someone watching. Opening the game, coming back
 * to it, or returning after the phone slept is a catch-up: whatever was missed
 * shows at once, quietly (no arrival animation), and the one-at-a-time pace
 * resumes once the feed has settled (CatchUp below).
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


/** The feed going this long without a confirmed check means the screen was away (live checks run every 15 s or faster). */
export const AWAY_GAP_MS = 30_000;
/** After fresh data lands, missed plays can keep trickling in (the server pulls, then pushes). Stay quiet this long. */
export const SETTLE_MS = 4_000;
/** Each play that lands while catching up keeps it quiet a little longer… */
export const SETTLE_EXTEND_MS = 2_500;
/** …but never longer than this after fresh data, so a busy game still gets its live pace back. */
export const SETTLE_MAX_MS = 15_000;
/** If no fresh data ever arrives (offline), stop waiting for it after this long. */
export const UNCONFIRMED_MAX_MS = 20_000;

/** A catch-up in progress: started at `since`; `confirmedAt` is when data newer than that first landed. */
export interface CatchUp {
  since: number;
  confirmedAt: number | null;
  until: number;
}

/** The screen was just opened or just came back. */
export function startCatchUp(now: number): CatchUp {
  return { since: now, confirmedAt: null, until: now + UNCONFIRMED_MAX_MS };
}

/** Data fetched after the catch-up began has landed: start the settle clock. */
export function confirmCatchUp(c: CatchUp, now: number): CatchUp {
  return c.confirmedAt !== null ? c : { since: c.since, confirmedAt: now, until: now + SETTLE_MS };
}

/** A missed play landed during the catch-up: keep quiet a little longer, within the cap. */
export function extendCatchUp(c: CatchUp, now: number): CatchUp {
  if (c.confirmedAt === null) return c;
  return { ...c, until: Math.min(Math.max(c.until, now + SETTLE_EXTEND_MS), c.confirmedAt + SETTLE_MAX_MS) };
}

/** True while missed plays should show at once and quietly. */
export function catchingUp(c: CatchUp | null, now: number): boolean {
  return c !== null && now < c.until;
}

/** Whether the gap between two confirmed feed checks means nobody was watching in between. */
export function wasAway(lastCheckedAt: number, checkedAt: number): boolean {
  return lastCheckedAt > 0 && checkedAt - lastCheckedAt > AWAY_GAP_MS;
}
