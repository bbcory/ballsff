/**
 * Two big men leaning on each other: where the second one is DRAWN, so that back meets chest and neither goes into the other. Only the
 * drawing: the game keeps its own places. The man with the ball is never moved (his shot and the rim still meet). Feet, on the floor.
 */

/** Middle to middle, back against chest (the post poses are made for this). */
export const POST_GAP = 1.9;
/** Further apart than this in the game and they are not leaning on each other: nobody is pulled across the floor for it. */
export const POST_REACH = 4;

export interface Body {
  x: number;
  z: number;
}

/**
 * How far to draw `other` from where the game has him, so that he is `gap` from `held` on the line between them. `behind` is the way to go
 * if the two are in one spot (from the rim toward him, say). Null: too far apart to be touching.
 */
export function leanOn(held: Body, other: Body, behind: Body, gap = POST_GAP): Body | null {
  let dx = other.x - held.x;
  let dz = other.z - held.z;
  let d = Math.hypot(dx, dz);
  if (d > POST_REACH) return null;
  if (d < 0.2) {
    dx = behind.x;
    dz = behind.z;
    d = Math.hypot(dx, dz) || 1;
    return { x: held.x + (dx / d) * gap - other.x, z: held.z + (dz / d) * gap - other.z };
  }
  return { x: held.x + (dx / d) * gap - other.x, z: held.z + (dz / d) * gap - other.z };
}
