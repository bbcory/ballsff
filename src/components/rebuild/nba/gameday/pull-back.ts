/**
 * Arcade basketball: the picture slides to keep "you" in it (court3d.ts). Far behind the play, sliding down to him put the camera at his knees
 * and filled the screen with his legs, with the ball and the basket gone. So it slides down only so far, and for the rest backs straight off
 * until he, the ball and the basket are all in. It never turns. Pure numbers, in the camera's own directions.
 */
export interface Seen {
  /** Right of the middle, above it, and how far ahead of the camera (behind it: below 0). */
  x: number;
  y: number;
  ahead: number;
}

/** The furthest the picture slides down before it backs off instead, in feet. */
export const DOWN = 4;
/** How much of the picture, from its middle, counts: under him, and over the ball and the basket. */
const LOW = 0.8;
const TOP = 0.9;

/**
 * How far to back off (0 almost always), and how far up or down to slide with it. `him`: his feet (and what else of him must not be cut off
 * below); `rest`: the top of his head, the ball, the basket. `tan`: the tangent of half the picture's height.
 */
export function pullBack(
  him: readonly Seen[],
  rest: readonly Seen[],
  tan: number,
): { back: number; up: number } | null {
  const low = LOW * tan;
  const top = TOP * tan;
  let back = 0;
  for (const h of him) back = Math.max(back, (-DOWN - h.y) / low - h.ahead);
  if (back <= 0) return null;
  for (const h of him)
    for (const r of rest)
      back = Math.max(back, (r.y - h.y - top * r.ahead - low * h.ahead) / (top + low));
  // As little of a slide as holds them all.
  let least = -DOWN;
  let most = 1e9;
  for (const r of rest) least = Math.max(least, r.y - top * (r.ahead + back));
  for (const h of him) most = Math.min(most, h.y + low * (h.ahead + back));
  return { back, up: Math.min(most, Math.max(least, 0)) };
}
