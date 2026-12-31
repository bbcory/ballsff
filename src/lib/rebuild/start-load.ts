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

/**
 * A starting game's players are made one at a time, behind the cover, and the same players; in football the stadium for when the ball changes hands is made there too. New look only, never
 * against somebody at another phone. Football, counted Dec 31, 2026 (hits-start.ts, twelve starts in turns on a slowed PC): the longest stop 2.6 s before, 1.5 after, the field there 0.3 s
 * later. Basketball is still being counted. Set false to switch it off; ?portions=1 switches it on where it is off.
 */
export const PORTIONS = { nfl: true, nba: false };
export function inPortions(sport: keyof typeof PORTIONS): boolean {
  if (PORTIONS[sport]) return true;
  try {
    if (new URLSearchParams(window.location.search).get("portions") === "1") sessionStorage.setItem("bb-portions", "1");
    return sessionStorage.getItem("bb-portions") === "1";
  } catch {
    return false;
  }
}
