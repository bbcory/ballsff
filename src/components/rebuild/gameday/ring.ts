/**
 * After a tackle, in the picture only: a ring round the pile that nobody else is drawn inside. Whoever runs toward it slows to a stop at its edge; whoever is inside when it
 * happens steps out, the way he stands to it. The rules leave everybody where they are. Pure but for what it remembers of each man.
 */
export const RING = 2.5;
/** He begins to slow this far outside the edge (and that far inside it he stands on the edge). */
const EASE = 1;
/** Stepping out, no faster than this (yards a second). */
const OUT = 3.5;

export type Held = Map<string, { ux: number; uy: number; r: number }>;

/** How far from the middle a man is drawn who the rules have `d` from it: never under the ring, and into its edge without a jolt. */
export const ringed = (d: number) => (d >= RING + EASE ? d : d <= RING - EASE ? RING : RING + (d - RING + EASE) ** 2 / (4 * EASE));

/** Each man's step beside his place (yards). `held` keeps his side of the pile, so that nobody is ever carried across it. */
export function ring(held: Held, cx: number, cy: number, men: readonly { id: string; x: number; y: number }[], dt: number): Map<string, [number, number]> {
  return new Map(
    men.map((m, i): [string, [number, number]] => {
      const dx = m.x - cx, dy = m.y - cy, d = Math.hypot(dx, dy);
      let h = held.get(m.id);
      if (!h && d >= RING + EASE) return [m.id, [0, 0]];
      if (!h) {
        const [ux, uy] = d > 0.05 ? [dx / d, dy / d] : [Math.cos(i * 2.4 + 0.5), Math.sin(i * 2.4 + 0.5)];
        held.set(m.id, (h = { ux, uy, r: d }));
      }
      // (His own distance, on his own side: one who runs on through stands at the edge he came to.)
      const want = ringed(Math.max(0, dx * h.ux + dy * h.uy));
      h.r = want > h.r ? Math.min(want, h.r + OUT * dt) : want;
      return [m.id, [cx + h.ux * h.r - m.x, cy + h.uy * h.r - m.y]];
    }),
  );
}

/** So far apart, middle to middle, two who stand after a dead ball (yards). */
export const WIDE = 1.15;
/** After a ball nobody came down with: two who would be drawn in each other each take half a step aside. */
export function spread(men: readonly { id: string; x: number; y: number }[]): Map<string, [number, number]> {
  const by = new Map<string, [number, number]>(men.map((m) => [m.id, [0, 0]]));
  men.forEach((a, i) =>
    men.slice(i + 1).forEach((b) => {
      const dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy);
      if (d >= WIDE) return;
      const [ux, uy] = d > 0.05 ? [dx / d, dy / d] : [1, 0], half = (WIDE - d) / 2, p = by.get(a.id)!, q = by.get(b.id)!;
      (p[0] -= ux * half), (p[1] -= uy * half), (q[0] += ux * half), (q[1] += uy * half);
    }),
  );
  return by;
}
