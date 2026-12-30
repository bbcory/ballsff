/**
 * He has let go of the rim and falls: his hands and forearms come off it on his own side, not down through the net. Pure. Feet, seconds.
 */
export const NET = { /** How wide it is at the ring and at its end, how long, and how far off it a hand stays. */ top: 0.75, end: 0.42, long: 1.55, off: 0.3, /** His hands begin to open this long before he drops, and are clear so long after that. */ before: 0.06, quick: 0.09, /** How much of the way is out to the arm's own side. */ side: 0.9 } as const;
const smooth = (u: number) => (u <= 0 ? 0 : u >= 1 ? 1 : u * u * (3 - 2 * u));

/** How far a point `x`, `z` from the middle of the net and `down` under the ring has to go along (ux, uz), the way he hangs from it, to be clear. */
export function clears(x: number, z: number, down: number, ux: number, uz: number): number {
  const at = smooth((down + 0.25) / 0.3) * (1 - smooth((down - NET.long) / 0.5));
  if (at <= 0) return 0;
  const r = NET.top + (NET.end - NET.top) * Math.min(1, Math.max(0, down / NET.long)) + NET.off;
  const along = x * ux + z * uz;
  const by = x * -uz + z * ux;
  return Math.abs(by) >= r ? 0 : Math.max(0, Math.sqrt(r * r - by * by) - along) * at;
}
export const letGo = (t: number) => smooth(t / NET.quick);
