import { useEffect, useMemo, useRef, useState } from "react";

import {
  STAGE_STEP_MS, catchingUp, confirmCatchUp, extendCatchUp, newestSequence, planReveal, startCatchUp, visiblePlays, wasAway,
  type CatchUp,
} from "./staged-plays";

export interface StagedPlays<T> {
  /** The plays allowed on screen right now. */
  plays: T[];
  /**
   * Plays at or below this sequence were shown as a catch-up (first load,
   * coming back to the game) and must not play an arrival animation.
   */
  quietThrough: number;
}

/**
 * Sits between the query cache and the feed list. Everything is already in
 * the cache; this only decides *when* each new play is allowed on screen so
 * a bunch of plays arriving together is revealed one card at a time (see
 * staged-plays.ts for the rules).
 *
 * One at a time is only for someone watching. Opening the game, coming back
 * to the tab or app, or the feed having gone unchecked for a while (phone
 * asleep) starts a catch-up: every missed play shows at once with no arrival
 * animation until the feed settles. `syncedAt` is when the feed was last
 * confirmed current (the query's dataUpdatedAt).
 */
export function useStagedPlays<T extends { sequence: number }>(plays: T[], live: boolean, resetKey: string, syncedAt = 0): StagedPlays<T> {
  // Infinity = nothing held back yet (first paint shows the stored feed whole).
  const [revealed, setRevealed] = useState<number>(Infinity);
  const [quietThrough, setQuietThrough] = useState<number>(-Infinity);
  const primed = useRef(false);
  const mark = useRef<number>(-Infinity);
  const queue = useRef<number[]>([]);
  const timer = useRef<number | undefined>(undefined);
  const catchUp = useRef<CatchUp | null>(null);
  const lastSync = useRef(0);

  const stop = () => {
    if (timer.current !== undefined) window.clearTimeout(timer.current);
    timer.current = undefined;
  };
  const commit = (through: number) => {
    if (through > mark.current) {
      mark.current = through;
      setRevealed(through);
    }
  };
  const step = () => {
    timer.current = undefined;
    const next = queue.current.shift();
    if (next === undefined) return;
    commit(next);
    if (queue.current.length) timer.current = window.setTimeout(step, STAGE_STEP_MS);
  };
  /** Show everything through `through` now, with no arrival animation. */
  const showQuietly = (through: number) => {
    stop();
    queue.current = [];
    commit(through);
    setQuietThrough((q) => (through > q ? through : q));
  };

  useEffect(() => {
    const now = Date.now();
    if (catchUp.current === null) catchUp.current = startCatchUp(now);
    if (syncedAt > 0) {
      // The feed went unchecked for a while (phone asleep, app in the background): this is a return.
      if (wasAway(lastSync.current, syncedAt)) catchUp.current = confirmCatchUp(startCatchUp(now), now);
      // Data fetched after the screen opened or came back has landed.
      else if (catchUp.current.confirmedAt === null && syncedAt >= catchUp.current.since) catchUp.current = confirmCatchUp(catchUp.current, now);
      lastSync.current = syncedAt;
    }
    if (plays.length === 0) return;
    const newest = newestSequence(plays);
    if (!primed.current) {
      // First data for this game: show it all, then start holding new plays back.
      primed.current = true;
      showQuietly(newest);
      return;
    }
    if (catchingUp(catchUp.current, now)) {
      if (newest > mark.current) {
        showQuietly(newest);
        catchUp.current = extendCatchUp(catchUp.current, now);
      }
      return;
    }
    const visible = typeof document === "undefined" || document.visibilityState === "visible";
    const plan = planReveal(plays.map((p) => p.sequence), Math.max(mark.current, queue.current[queue.current.length - 1] ?? -Infinity), {
      live, visible, primed: true,
    });
    if (plan.immediate.length) {
      // Older part of a big batch: skip ahead, dropping anything queued below it.
      const through = plan.immediate[plan.immediate.length - 1] ?? mark.current;
      queue.current = queue.current.filter((s) => s > through);
      commit(through);
    }
    if (plan.staged.length) {
      queue.current.push(...plan.staged);
      if (timer.current === undefined) timer.current = window.setTimeout(step, plan.immediate.length ? STAGE_STEP_MS : 0);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [plays, live, syncedAt]);

  // A different game replaces the whole list: start over and show it whole.
  useEffect(() => {
    return () => {
      stop();
      queue.current = [];
      primed.current = false;
      mark.current = -Infinity;
      catchUp.current = null;
      lastSync.current = 0;
      setRevealed(Infinity);
      setQuietThrough(-Infinity);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [resetKey]);

  useEffect(() => {
    if (typeof document === "undefined") return;
    const onVisibility = () => {
      if (document.visibilityState === "visible") {
        // Back on the screen: whatever is queued or about to arrive is a catch-up.
        catchUp.current = startCatchUp(Date.now());
        if (queue.current.length) showQuietly(queue.current[queue.current.length - 1] ?? mark.current);
      } else stop();
    };
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      document.removeEventListener("visibilitychange", onVisibility);
      stop();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Same array reference while nothing changes, so the feed's memos stay warm.
  const shown = useMemo(() => visiblePlays(plays, revealed), [plays, revealed]);
  return useMemo(() => ({ plays: shown, quietThrough }), [shown, quietThrough]);
}
