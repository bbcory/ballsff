/**
 * Things got ready while a screen stands there, each behind its own word in the address until it has been timed: ?seatlater=1 has its own
 * (career/figure-drawn.ts); here fetchride=1, courtmark=1, fetchplay=1 and fetchtab=1. A word is remembered for as long as the tab stays open.
 */
export function asked(word: string): boolean {
  try {
    const key = `bb-${word}`;
    if (new URLSearchParams(window.location.search).get(word) === "1") sessionStorage.setItem(key, "1");
    return sessionStorage.getItem(key) === "1";
  } catch {
    return false;
  }
}

/** `get` once the phone has a moment, never on one that has asked to save data. Returns the way to call it off. A fetch that fails is left for the tap. */
export function fetchIdle(get: () => Promise<unknown>): () => void {
  if (typeof window === "undefined" || (navigator as { connection?: { saveData?: boolean } }).connection?.saveData) return () => undefined;
  const run = () => void get().catch(() => undefined);
  if (typeof window.requestIdleCallback === "function") {
    const id = window.requestIdleCallback(run, { timeout: 2000 });
    return () => window.cancelIdleCallback(id);
  }
  const id = window.setTimeout(run, 600);
  return () => window.clearTimeout(id);
}
