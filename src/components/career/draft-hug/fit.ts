/**
 * The hug's surface made as big as its box. False when the box is gone: the screen's size is told of once more as the hug leaves, after the
 * box has been let go.
 */
export function fit(r: { setPixelRatio(n: number): void; setSize(w: number, h: number, style: boolean): void }, box: { clientWidth: number; clientHeight: number } | null): boolean {
  if (!box) return false;
  r.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
  r.setSize(box.clientWidth || window.innerWidth, box.clientHeight || window.innerHeight, false);
  return true;
}
