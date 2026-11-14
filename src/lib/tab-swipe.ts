/**
 * Deciding whether a finger movement was a deliberate sideways swipe between
 * tabs (draft room / mock room), not a scroll that drifted sideways.
 * Pure, tested in tests/tab-swipe.test.ts.
 */
export interface SwipeStart {
  x: number;
  y: number;
  t: number;
  /** Started on something that scrolls sideways or takes input (grid, chip row, search box). */
  blocked: boolean;
}

export function isTabSwipe(start: SwipeStart, end: { x: number; y: number; t: number }, screenWidth: number) {
  if (start.blocked) return 0;
  // iOS back gesture and the screen edges belong to the system.
  if (start.x < 24 || start.x > screenWidth - 24) return 0;
  const dx = end.x - start.x;
  const dy = end.y - start.y;
  const far = Math.abs(dx) >= Math.max(110, screenWidth * 0.32);
  const flat = Math.abs(dy) <= 45 && Math.abs(dx) >= 3 * Math.abs(dy);
  const quick = end.t - start.t <= 650;
  if (!far || !flat || !quick) return 0;
  return dx < 0 ? 1 : -1; // 1 = next tab, -1 = previous
}

/** True when a touch starts inside something that scrolls sideways or is a form control. */
export function touchBlocked(target: EventTarget | null, root: Element | null) {
  let el = target instanceof Element ? target : null;
  while (el && el !== root) {
    if (el.matches("input, textarea, select, [data-no-tab-swipe]")) return true;
    const style = window.getComputedStyle(el);
    if ((style.overflowX === "auto" || style.overflowX === "scroll") && el.scrollWidth > el.clientWidth + 2) return true;
    el = el.parentElement;
  }
  return false;
}
