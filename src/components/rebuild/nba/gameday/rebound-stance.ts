/**
 * Five on five, a shot in the air: who spreads his arms to box out, and which two are turned so that both are seen. Before this every man on
 * his feet near the rim spread them, and the lane was one tangle. Only the drawing: nothing in the game changes. Feet, in the scene.
 */
export interface Stander {
  x: number;
  z: number;
  team: number;
  /** On his feet and free to stand as he likes: not up, down, stunned, shooting, holding it, or in a pair of post-pairs.ts. */
  free: boolean;
}

/** An opponent this near (feet) and he boxes him out; turns are for two this near. */
export const NEAR = 3;
/** (A film of before and after turns it off.) */
export const STANCE = { on: true };
/** Degrees off the line to the rim: two one behind the other; two teammates side by side, each away. */
export const STACKED = 35, APART = 25;
const rad = (d: number) => (d * Math.PI) / 180;

export interface Stance5 {
  /** He has nobody to box: his ordinary stance. */
  narrow: boolean[];
  /** Which way he is turned (radians, as the rig has it), or null: as he would be. */
  turn: (number | null)[];
}

export function reboundStance(men: readonly Stander[], rim: { x: number; z: number }, reach = 17): Stance5 {
  const narrow = men.map((a) => !men.some((b) => b.team !== a.team && Math.hypot(b.x - a.x, b.z - a.z) < NEAR));
  const turn: (number | null)[] = men.map(() => null);
  const rimward = (x: number, z: number) => Math.atan2(rim.x - x, rim.z - z);
  const at = (i: number) => men[i]!.free && Math.hypot(rim.x - men[i]!.x, rim.z - men[i]!.z) < reach;
  const pairs: [number, number, number][] = [];
  for (let i = 0; i < men.length; i++)
    for (let j = i + 1; j < men.length; j++) {
      const d = Math.hypot(men[j]!.x - men[i]!.x, men[j]!.z - men[i]!.z);
      if (d < NEAR && at(i) && at(j)) pairs.push([d, i, j]);
    }
  // (The nearest two first: a man is turned for one other only.)
  for (const [d, i, j] of pairs.sort((p, q) => p[0] - q[0])) {
    if (turn[i] !== null || turn[j] !== null) continue;
    const a = men[i]!, b = men[j]!, dx = b.x - a.x, dz = b.z - a.z;
    const yaw = rimward((a.x + b.x) / 2, (a.z + b.z) / 2);
    const along = Math.abs(dx * Math.sin(yaw) + dz * Math.cos(yaw));
    if (along > d * Math.SQRT1_2) turn[i] = turn[j] = yaw + rad(STACKED);
    else if (a.team === b.team) {
      // (Is the other one on the side a turn toward plus would take him? Then this one turns minus.)
      const s = dx * Math.cos(yaw) - dz * Math.sin(yaw) > 0 ? 1 : -1;
      turn[i] = rimward(a.x, a.z) - s * rad(APART);
      turn[j] = rimward(b.x, b.z) + s * rad(APART);
    }
  }
  return { narrow, turn };
}
