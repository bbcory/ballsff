/**
 * City · what a slow phone gives up, by how far apart the pictures come: a ladder, one step at a time, the dearest and least seen first,
 * and back up again when there is room. Nothing waits for a phone to be idle: whoever walks never lets go, and in Low Power Mode every
 * picture takes 33 ms, which is not the drawing and never counts (Cory's phone, Dec 27).
 * The steps: 1 the moving part of the sun's shadow (his own); 2 all of the sun's shadow (the painted ones come back); 3 the cones of
 * light under the lamps and floods; 4 the road's sparkle; 5 to 8 sharpness, 2 down to 1.6. The glow stays.
 * Pure, tested in pace.test.ts; town-page.ts feeds it.
 */
export const PACE = {
  /** Over this many ms a picture (under 52 a second), one step down. */
  slow: 19,
  /** Under this (a full 60) the street has room; so many such stretches and one step comes back. */
  fine: 17.2,
  /** But an even 30 a second is Low Power Mode holding it there, not the drawing: between these it never counts. */
  held: [31, 36],
  /** Walking measured this long (ms) before it is judged. */
  window: 5000,
  /** Good stretches before a step comes back; twice as many each time the step that came back was too much. */
  up: 4,
  start: 2,
  step: 0.1,
  least: 1.6,
} as const;

/** What is left out, shared with what draws it: the street's cones of light (a flag) and the road's sparkle (a number the chip reads). */
export const FINE = { sunLive: true, sun: true, beams: true, glitter: { value: 1 } };

export interface Sharp {
  /** Dots drawn for a point of the screen. */
  ratio: number;
  /** The glow around lamps and white things. (Never taken away.) */
  glow: boolean;
  /** How many steps down (0: all of it). */
  level: number;
  /** Sharpness to start from, good stretches so far, how many are needed, and whether the last move was a step back up. */
  from: number;
  good: number;
  need: number;
  rose: boolean;
}
export const fresh = (ratio: number): Sharp => ({ ratio, glow: true, level: 0, from: ratio, good: 0, need: PACE.up, rose: false });
const BEFORE = 4;
/** What a level means. */
export const at = (level: number, from: number) => ({ sunLive: level < 1, sun: level < 2, beams: level < 3, glitter: level < 4, ratio: level <= BEFORE ? from : Math.max(Math.min(from, PACE.least), Math.round((from - PACE.step * (level - BEFORE)) * 10) / 10) });
const last = (from: number) => BEFORE + Math.max(0, Math.round((from - PACE.least) / PACE.step));

export const startRatio = (phone: boolean, dpr: number): number => Math.min(phone ? PACE.start : 2, dpr || 1);

/** After so much walking at `ms` a picture: at most one step, down when slow, up again after a long good while. */
export function sharpen(now: Sharp, ms: number): Sharp {
  if (ms >= PACE.held[0] && ms <= PACE.held[1]) return now;
  if (ms > PACE.slow) {
    const level = Math.min(last(now.from), now.level + 1);
    return { ...now, level, ratio: at(level, now.from).ratio, good: 0, need: now.rose ? now.need * 2 : now.need, rose: false };
  }
  if (ms > PACE.fine) return { ...now, good: 0 };
  const good = now.good + 1;
  if (!now.level || good < now.need) return { ...now, good, rose: now.rose && good < now.need };
  const level = now.level - 1;
  return { ...now, level, ratio: at(level, now.from).ratio, good: 0, rose: true };
}

const middle = (a: number[]) => [...a].sort((x, y) => x - y)[a.length >> 1] ?? 0;

export function pacer() {
  let walked: number[] = [], sum = 0;
  return {
    /** One picture: ms since the one before, and whether a thumb is on the screen. Says how long a picture took once enough walking is in. */
    frame(gap: number, held: boolean): number | null {
      // (A sleeping page's gap says nothing about the phone.)
      if (gap <= 0 || gap > 2000) return null;
      if (!held) return null;
      walked.push(gap);
      if ((sum += gap) < PACE.window) return null;
      const ms = middle(walked);
      [walked, sum] = [[], 0];
      return ms;
    },
  };
}
