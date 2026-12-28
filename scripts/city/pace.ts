/**
 * City · how sharp the pictures are drawn, by how far apart they come. Nothing waits for a phone to be idle: whoever walks never lets
 * go, and in Low Power Mode every picture takes 33 ms, so the people never came (Cory's phone, Dec 27).
 * Pure, tested in pace.test.ts; town-page.ts feeds it.
 */
export const PACE = {
  /** Over this many ms a picture (under 52 a second), a little less sharp. */
  slow: 19,
  /** But an even 30 a second is Low Power Mode holding it there, not the drawing: between these it never counts. */
  held: [31, 36],
  /** Walking measured this long (ms) before it is judged. */
  window: 5000,
  start: 2,
  /** Small enough a step that nobody sees it happen. Nothing else is given up. */
  step: 0.1,
  least: 1.6,
} as const;

export interface Sharp {
  /** Dots drawn for a point of the screen. */
  ratio: number;
  /** The glow around lamps and white things. (Never taken away any more.) */
  glow: boolean;
}

export const startRatio = (phone: boolean, dpr: number): number => Math.min(phone ? PACE.start : 2, dpr || 1);

/** After so much walking at `ms` a picture. One step down, never up again, so it can't go back and forth. */
export function sharpen(now: Sharp, ms: number): Sharp {
  const slow = ms > PACE.slow && !(ms >= PACE.held[0] && ms <= PACE.held[1]);
  return slow && now.ratio > PACE.least ? { ...now, ratio: Math.max(PACE.least, Math.round((now.ratio - PACE.step) * 10) / 10) } : now;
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
