/**
 * What the story's still pictures leave behind, and for how long: the last few pictures, and the one painter that draws them.
 * (On their own so they can be tested: no picture is made here.)
 */

/** The last `max` pictures, the oldest thrown out first. One that is on the screen (held) is never thrown out; one thrown out is simply drawn again. */
export function keeper(max: number) {
  const kept = new Map<string, string>();
  const held = new Map<string, number>();
  const trim = () => {
    for (const k of kept.keys()) {
      if (kept.size <= max) return;
      if (!held.has(k)) kept.delete(k);
    }
  };
  const put = (k: string, v: string) => {
    kept.delete(k);
    kept.set(k, v);
  };
  return {
    get(k: string): string | undefined {
      const v = kept.get(k);
      // (Seen again: it goes to the back of the line.)
      if (v !== undefined) put(k, v);
      return v;
    },
    set(k: string, v: string) {
      put(k, v);
      trim();
    },
    /** These are on the screen until what comes back is called. */
    hold(keys: readonly string[]): () => void {
      for (const k of keys) held.set(k, (held.get(k) ?? 0) + 1);
      return () => {
        for (const k of keys) {
          const n = (held.get(k) ?? 1) - 1;
          if (n > 0) held.set(k, n);
          else held.delete(k);
        }
        trim();
      };
    },
    get size() {
      return kept.size;
    },
  };
}

/**
 * One painter for everybody: made when somebody has to be painted, kept a little while for the scene that comes right after, and given back
 * at once when something else needs the phone's graphics.
 */
export function lender<T extends { dispose(): void }>(idleMs: number) {
  let it: T | null = null;
  let idle: ReturnType<typeof setTimeout> | undefined;
  const free = () => {
    clearTimeout(idle);
    it?.dispose();
    it = null;
  };
  return {
    async use<R>(make: () => T, job: (painter: T) => Promise<R>): Promise<R> {
      clearTimeout(idle);
      const mine = (it ??= make());
      try {
        return await job(mine);
      } catch (e) {
        // (A painter that failed is not used again. One already given back is left alone, and so is whoever came after it.)
        if (it === mine) free();
        throw e;
      } finally {
        if (it === mine) {
          clearTimeout(idle);
          idle = setTimeout(free, idleMs);
        }
      }
    },
    free,
  };
}
