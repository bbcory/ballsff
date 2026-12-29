/**
 * Arcade basketball, the second the camera swings to the other basket (court3d.ts). Your man could sit half off the picture all the way
 * round. The camera goes the same way as before; only its aim leans to him and its lens opens a little, both eased, and both go back after.
 * Pure numbers, in the camera's own view: x right, y up, it looks toward -z.
 */
export interface Seen {
  x: number;
  y: number;
  z: number;
}

/** How fast the aim leans, the lens opens, and both go back (the rate of a spring that never overshoots). */
const AIM = 28;
const LENS = 14;
const BACK = 5;
/** The most the lens opens, and how far inside the edge he is brought. */
export const WIDEST = 1.45;
const INSIDE = 0.92;

/** How far the aim must lean (right, up: angles) and how much the lens must open to have every spot in the picture. */
export function wanted(spots: readonly Seen[], tan: number, aspect: number): [number, number, number] {
  let wide = 1;
  for (const s of spots) if (s.z < 0) wide = Math.max(wide, Math.abs(s.x / s.z) / (tan * aspect * INSIDE), Math.abs(s.y / s.z) / (tan * INSIDE));
  wide = Math.min(WIDEST, wide);
  const lean = (side: "x" | "y", edge: number) => {
    const at = spots.map((s) => Math.atan2(s[side], -s.z));
    const over = Math.max(...at) - edge, under = Math.min(...at) + edge;
    // (Too big to fit: the middle of him.)
    return over > 0 && under < 0 ? (over + under) / 2 : over > 0 ? over : under < 0 ? under : 0;
  };
  return [lean("x", Math.atan(INSIDE * tan * wide * aspect)), lean("y", Math.atan(INSIDE * tan * wide)), wide];
}

export class SwingHolds {
  /** Lean right, lean up, how much wider; and how fast each is moving. */
  readonly at: [number, number, number] = [0, 0, 1];
  private readonly moving = [0, 0, 0];

  /** One frame. `to` null: not swinging, so back to nothing. */
  step(to: readonly [number, number, number] | null, dt: number) {
    for (let k = 0; k < 3; k++) {
      const goal = to ? to[k]! : k === 2 ? 1 : 0;
      const f = to ? (k === 2 ? LENS : AIM) : BACK;
      const e = Math.exp(-f * dt);
      const d = this.at[k]! - goal, c = this.moving[k]! + f * d;
      this.at[k] = goal + (d + c * dt) * e;
      this.moving[k] = (this.moving[k]! - f * c * dt) * e;
    }
  }
}
