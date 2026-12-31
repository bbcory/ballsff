/**
 * Five on five, the moment after a shot: what room.ts leaves inside each other. Two teammates up for the same ball are both "off their feet" to it, so it moves neither; a man thrown together
 * with another is moved over too slowly. This looks a tenth of a second ahead and draws the two apart, quickly and no more than it takes. Only where they are drawn: the shooter and the man with
 * the ball are never moved, and nothing in the game changes. Feet, in the scene. One for each court.
 */
export interface Near {
  /** Where he is drawn (room.ts and all), how high his feet are, and how fast he goes. */
  x: number;
  z: number;
  up: number;
  vx: number;
  vz: number;
  /** Shooting, holding it or about to catch it: he stays. */
  fixed: boolean;
  /** Down on the floor, or dunking over a man (that one is meant to be close). */
  out: boolean;
}
/** Middles of two men never nearer than this; how far a man may be drawn over; how fast, there and back (feet a second). */
export const GAP = 1.55, FAR = 1.3, OVER = 14, BACK = 3;
const AHEAD = 0.1;

export class Clear5 {
  private at: { x: number; z: number }[] = [];
  step(men: readonly Near[], dt: number, snap: boolean): readonly { x: number; z: number }[] {
    while (this.at.length < men.length) this.at.push({ x: 0, z: 0 });
    // (Five on five only: the small courts have their own room.)
    const on = men.length >= 10;
    const to = men.map(() => ({ x: 0, z: 0 }));
    if (on)
      for (let go = 0; go < 4; go++)
        for (let i = 0; i < men.length; i++)
          for (let j = i + 1; j < men.length; j++) {
            const a = men[i]!, b = men[j]!;
            if (a.out || b.out || (a.fixed && b.fixed) || Math.abs(a.up - b.up) > 3.2) continue;
            let near = 99, ux = 0, uz = 0;
            for (const t of [0, AHEAD]) {
              const dx = b.x + b.vx * t + to[j]!.x - a.x - a.vx * t - to[i]!.x, dz = b.z + b.vz * t + to[j]!.z - a.z - a.vz * t - to[i]!.z, d = Math.hypot(dx, dz);
              if (d < near) (near = d), (ux = dx), (uz = dz);
            }
            if (near >= GAP) continue;
            // (Across the picture: one man behind another is still a tangle from where we look.)
            const side = Math.abs(ux) > 0.1 ? Math.sign(ux) : Math.sign(this.at[j]!.x - this.at[i]!.x) || 1;
            let x = ux / Math.max(near, 0.3) + side * 0.6, z = uz / Math.max(near, 0.3);
            const l = Math.hypot(x, z) || 1;
            (x /= l), (z /= l);
            const gap = GAP - near, ka = a.fixed ? 0 : b.fixed ? 1 : 0.5, kb = 1 - ka;
            (to[i]!.x -= x * gap * ka), (to[i]!.z -= z * gap * ka);
            (to[j]!.x += x * gap * kb), (to[j]!.z += z * gap * kb);
          }
    men.forEach((_, i) => {
      const p = this.at[i]!, g = to[i]!, l = Math.hypot(g.x, g.z), k = l > FAR ? FAR / l : 1;
      const dx = g.x * k - p.x, dz = g.z * k - p.z, far = Math.hypot(dx, dz);
      const most = snap ? far : (Math.hypot(g.x, g.z) > Math.hypot(p.x, p.z) ? OVER : BACK) * dt;
      const s = far > most ? most / far : 1;
      (p.x += dx * s), (p.z += dz * s);
    });
    return this.at;
  }
}
