/**
 * Battery: a screen where nothing but breathing goes on is drawn 30 times a second instead of every screen refresh, and every
 * time again from the first touch (that same picture). Who calls says when nothing is going on; the thumb is watched here.
 */
let down = 0;
let last = 0;
let watching = false;
function watch() {
  if (watching || typeof window === "undefined" || !window.addEventListener) return;
  watching = true;
  const hit = () => void (last = performance.now());
  const set = (n: number) => () => ((down = n), hit());
  const o = { capture: true, passive: true } as const;
  window.addEventListener("pointerdown", set(1), o);
  window.addEventListener("pointerup", set(0), o);
  window.addEventListener("pointercancel", set(0), o);
  window.addEventListener("keydown", hit, o);
  window.addEventListener("wheel", hit, o);
  window.addEventListener("blur", set(0), o);
}

/** Between two pictures at rest (ms): a little under 1/30 s, so a 60 Hz screen draws every second refresh and not every third. */
export const RESTS = 29;

export class Restful {
  private drawn = -1e9;
  /** `after`: how long after the last touch (ms) it may rest. */
  constructor(private readonly after: number) {
    watch();
  }
  /** Once a refresh. True: this one is left out. `calm`: nothing but breathing and the street's own life goes on. */
  skip(now: number, calm: boolean, touched = last, held = down): boolean {
    if (calm && !held && now - touched > this.after && now - this.drawn < RESTS) return true;
    this.drawn = now;
    return false;
  }
}
