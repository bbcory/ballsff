/**
 * After a tackle, in the picture only (the rules leave them where they are): nobody stands in a man who is down, nor in another who stands. A man down (or still getting up) is a
 * line from his head to his feet; he stays where he is. The others are put beside it, on the side they are drawn on, and never across it: somebody whose way leads over him
 * waits at its near side. Who stands clear already is not moved at all. Give the runner and the tackler first, then the rest. Pure.
 */
export type Spot9 = { x: number; y: number };
export type Down9 = { x1: number; y1: number; x2: number; y2: number };
export type Mover = Spot9 & { /** Where he was drawn a picture ago. */ was?: Spot9 };
/** So far apart, middle to middle, two who stand (yards): a man's width and a little. */
export const WIDE = 1.15;
/** So far from the line of a man who is down. */
export const CLEAR = 0.8;
/** No farther from where the rules have him than this (yards), whatever the crowd. */
const MOST = 3;

/** The nearest point of a man who is down. */
export function onHim(d: Down9, p: Spot9): Spot9 {
  const vx = d.x2 - d.x1, vy = d.y2 - d.y1, q = vx * vx + vy * vy, t = q > 1e-9 ? Math.max(0, Math.min(1, ((p.x - d.x1) * vx + (p.y - d.y1) * vy) / q)) : 0;
  return { x: d.x1 + vx * t, y: d.y1 + vy * t };
}
/** Does the way from `a` to `b` go over him? */
export function crosses(d: Down9, a: Spot9, b: Spot9): boolean {
  const side = (px: number, py: number, qx: number, qy: number, rx: number, ry: number) => Math.sign((qx - px) * (ry - py) - (qy - py) * (rx - px));
  return side(a.x, a.y, b.x, b.y, d.x1, d.y1) * side(a.x, a.y, b.x, b.y, d.x2, d.y2) < 0 && side(d.x1, d.y1, d.x2, d.y2, a.x, a.y) * side(d.x1, d.y1, d.x2, d.y2, b.x, b.y) < 0;
}

export function standApart(lying: readonly Down9[], movers: readonly Mover[]): [number, number][] {
  const placed: Spot9[] = [];
  return movers.map((m, i) => {
    const was = m.was ?? m;
    // (His way leads over somebody who is down: he waits where he is, at this side of him.)
    let at: Spot9 = lying.some((d) => crosses(d, was, m)) ? was : m;
    for (let n = 0; n < 10; n++) {
      let moved = false;
      const push = (from: Spot9, want: number, side: Spot9) => {
        const dx = at.x - from.x, dy = at.y - from.y, d = Math.hypot(dx, dy);
        if (d >= want - 1e-6) return;
        // (Right on the spot: toward where he was drawn, else each his own way round, always the same for the same man.)
        const sx = side.x - from.x, sy = side.y - from.y, sd = Math.hypot(sx, sy);
        const [ux, uy] = d > 0.05 ? [dx / d, dy / d] : sd > 0.05 ? [sx / sd, sy / sd] : [Math.cos(i * 2.4 + 0.5), Math.sin(i * 2.4 + 0.5)];
        (at = { x: from.x + ux * want, y: from.y + uy * want }), (moved = true);
      };
      for (const d of lying) push(onHim(d, at), CLEAR, was);
      for (const p of placed) push(p, WIDE, was);
      if (!moved) break;
    }
    const far = Math.hypot(at.x - m.x, at.y - m.y), k = far > MOST ? MOST / far : 1;
    at = { x: m.x + (at.x - m.x) * k, y: m.y + (at.y - m.y) * k };
    placed.push(at);
    return [at.x - m.x, at.y - m.y];
  });
}
