/**
 * City · a phone first gets to walk; everything else waits for a picture to spare (Cory opened it on a real phone and could not move at all,
 * Dec 27). Here is what is decided from how far apart the pictures come: how sharp they are drawn, and when something heavy may be built.
 * Pure, tested in pace.test.ts; town-page.ts feeds it.
 */
export const PACE = {
  /** Over this many ms a picture, less sharp; under this (the first time it is measured), sharper. */
  slow: 30,
  quick: 14,
  /** Walking measured this long (ms) before it is judged. */
  window: 2000,
  /** Something heavy may be built only while pictures come closer than this, and the thumb has been off the screen this long (ms). */
  calm: 25,
  rest: 1000,
  start: 1.25,
  most: 1.75,
  least: 0.8,
} as const;

export interface Sharp {
  /** Dots drawn for a point of the screen. */
  ratio: number;
  /** The glow around lamps and white things: a slow phone goes without. */
  glow: boolean;
}

export const startRatio = (phone: boolean, dpr: number): number => Math.min(phone ? PACE.start : 2, dpr || 1);

/** After so much walking at `ms` a picture. It only ever steps up the first time, so it can't go back and forth. */
export function sharpen(now: Sharp, ms: number, first: boolean, dpr: number): Sharp {
  if (ms > PACE.slow) {
    if (now.ratio > 1 && ms <= 45) return { ...now, ratio: 1 };
    if (now.ratio > PACE.least) return { ...now, ratio: PACE.least };
    return ms > 33 ? { ...now, glow: false } : now;
  }
  return first && ms < PACE.quick ? { ...now, ratio: Math.max(now.ratio, Math.min(PACE.most, dpr || 1)) } : now;
}

const middle = (a: number[]) => [...a].sort((x, y) => x - y)[a.length >> 1] ?? 0;

export function pacer() {
  let walked: number[] = [], sum = 0, off = 0;
  const last: number[] = [];
  return {
    /** One picture: ms since the one before, and whether a thumb is on the screen. Says how long a picture took once enough walking is in. */
    frame(gap: number, held: boolean): number | null {
      // (A sleeping page's gap says nothing about the phone.)
      if (gap <= 0 || gap > 2000) return null;
      last.push(gap);
      if (last.length > 12) last.shift();
      off = held ? 0 : off + gap;
      if (!held) return null;
      walked.push(gap);
      if ((sum += gap) < PACE.window) return null;
      const ms = middle(walked);
      [walked, sum] = [[], 0];
      return ms;
    },
    /** May something heavy be built now? */
    calm: (): boolean => off >= PACE.rest && last.length >= 12 && middle(last) < PACE.calm,
    /** Something was built: the pictures are counted afresh before the next one. */
    took: (): void => void (last.length = 0),
  };
}
