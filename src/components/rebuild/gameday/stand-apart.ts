/**
 * After a tackle, in the picture only (the rules leave them where they are): nobody stands inside anybody. Those who lie stay where they lie; each of the others is put as far from them,
 * and from those placed before him, as a man is wide. The first in `movers` moves least of all of them needs to: give the runner and the tackler first, then the rest. Pure.
 */
export type Spot9 = { x: number; y: number };
/** So far apart, middle to middle (yards): a man's width and a little. */
export const WIDE = 1.15;
/** No farther from where he is than this (yards), whatever the crowd. */
const MOST = 1.8;
export function standApart(lying: readonly Spot9[], movers: readonly Spot9[], wide = WIDE): [number, number][] {
  const placed: Spot9[] = [...lying];
  return movers.map((m, i) => {
    let { x, y } = m;
    for (let n = 0; n < 8; n++) {
      let moved = false;
      for (const p of placed) {
        const dx = x - p.x, dy = y - p.y, d = Math.hypot(dx, dy);
        if (d >= wide - 1e-6) continue;
        // (Right on top of one another: each his own way round, always the same for the same man.)
        const [ux, uy] = d > 0.05 ? [dx / d, dy / d] : [Math.cos(i * 2.4 + 0.5), Math.sin(i * 2.4 + 0.5)];
        (x = p.x + ux * wide), (y = p.y + uy * wide), (moved = true);
      }
      if (!moved) break;
    }
    const far = Math.hypot(x - m.x, y - m.y), k = far > MOST ? MOST / far : 1, at = { x: m.x + (x - m.x) * k, y: m.y + (y - m.y) * k };
    placed.push(at);
    return [at.x - m.x, at.y - m.y];
  });
}
