import { useEffect, useMemo, useRef, useState } from "react";

import { STAGE_STEP_MS, newestSequence, planReveal, visiblePlays } from "./staged-plays";

/**
 * Sits between the query cache and the feed list. Everything is already in
 * the cache; this only decides *when* each new play is allowed on screen so
 * a bunch of plays arriving together is revealed one card at a time (see
 * staged-plays.ts for the rules). First load, non-live games and a hidden
 * tab show everything at once; coming back to the tab flushes the queue.
 */
export function useStagedPlays<T extends { sequence: number }>(plays: T[], live: boolean, resetKey: string): T[] {
  // Infinity = nothing held back yet (first paint shows the stored feed whole).
  const [revealed, setRevealed] = useState<number>(Infinity);
  const primed = useRef(false);
  const mark = useRef<number>(-Infinity);
  const queue = useRef<number[]>([]);
  const timer = useRef<number | undefined>(undefined);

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
  const flush = () => {
    stop();
    if (queue.current.length) {
      commit(queue.current[queue.current.length - 1] ?? mark.current);
      queue.current = [];
    }
  };
  const step = () => {
    timer.current = undefined;
    const next = queue.current.shift();
    if (next === undefined) return;
    commit(next);
    if (queue.current.length) timer.current = window.setTimeout(step, STAGE_STEP_MS);
  };

  useEffect(() => {
    if (plays.length === 0) return;
    const newest = newestSequence(plays);
    if (!primed.current) {
      // First data for this game: show it all, then start holding new plays back.
      primed.current = true;
      queue.current = [];
      commit(newest);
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
  }, [plays, live]);

  // A different game replaces the whole list: start over and show it whole.
  useEffect(() => {
    return () => {
      stop();
      queue.current = [];
      primed.current = false;
      mark.current = -Infinity;
      setRevealed(Infinity);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [resetKey]);

  useEffect(() => {
    if (typeof document === "undefined") return;
    const onVisibility = () => {
      if (document.visibilityState === "visible") flush();
      else stop();
    };
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      document.removeEventListener("visibilitychange", onVisibility);
      stop();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Same array reference while nothing changes, so the feed's memos stay warm.
  return useMemo(() => visiblePlays(plays, revealed), [plays, revealed]);
}
