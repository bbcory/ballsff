/**
 * How far a game's start has come, for the scene that stands in front of it (GAME-START.md): `progress` 0 to 1, never backwards, from real steps
 * of the loading (code and men down, field or court made, paints built), and `ready` once the first picture can be seen. The scene calls
 * `beginStart()` at the tap. A game that can't load never gets ready: the scene keeps a way out of its own (a tap, a cap).
 */
export interface StartLoad {
  progress: number;
  ready: boolean;
}
let now: StartLoad = { progress: 0, ready: false };
const watchers = new Set<(s: StartLoad) => void>();
const put = (next: StartLoad): void => {
  now = next;
  for (const w of [...watchers]) w(now);
};

export const startLoad = (): StartLoad => now;
/** Called with every step from now on (not with how it stands: ask `startLoad()`). Returns the way to stop. */
export function watchStart(w: (s: StartLoad) => void): () => void {
  watchers.add(w);
  return () => void watchers.delete(w);
}
export const beginStart = (): void => put({ progress: 0, ready: false });
/** A game's screen has come up: one that begins after another was ready starts from nothing, whether or not anybody said so. */
export const startMounted = (): void => {
  if (now.ready) beginStart();
};
export const startStep = (to: number): void => {
  if (!now.ready && to > now.progress) put({ progress: Math.min(to, 0.99), ready: false });
};
export const startUp = (): void => {
  if (!now.ready) put({ progress: 1, ready: true });
};

/** Behind a word until it has been looked at on a phone: ?portions=1 makes a starting game's players one at a time, behind the cover, and the same players. */
export function inPortions(): boolean {
  try {
    if (new URLSearchParams(window.location.search).get("portions") === "1") sessionStorage.setItem("bb-portions", "1");
    return sessionStorage.getItem("bb-portions") === "1";
  } catch {
    return false;
  }
}
