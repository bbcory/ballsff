/**
 * Arcade men are wide, and the game lets two or three of them stand in one spot. This draws them shoulder to shoulder: only
 * where they are drawn, by a yard at most, and never the man with the ball (he is where the game has him, so his shot and the rim
 * still meet). Feet. One for each court.
 */
export interface Spot {
  x: number;
  z: number;
  /** How wide he is. */
  w: number;
  /** He stays put: the others go round him. */
  fixed: boolean;
  /** He is finishing at the rim: the one thing to look at, so nobody is drawn in front of him either. */
  star?: boolean;
}
/** How far in front of him or behind (feet, the way the camera looks) a man still hides him. */
const DEEP = 5;
const MOST = 3;
export class Room {
  private at: { x: number; z: number }[] = [];
  /** Works out how far aside each man is drawn, a little nearer to it every frame. */
  step(men: readonly Spot[], dt: number, snap: boolean): readonly { x: number; z: number }[] {
    while (this.at.length < men.length) this.at.push({ x: 0, z: 0 });
    const to = men.map(() => [0, 0] as [number, number]);
    for (let go = 0; go < 4; go++)
      for (let i = 0; i < men.length; i++)
        for (let j = i + 1; j < men.length; j++) {
          const [a, b] = [men[i]!, men[j]!];
          if (a.fixed && b.fixed) continue;
          const need = ((a.w + b.w) / 2) * (a.fixed || b.fixed ? 1.25 : 1);
          const dx = b.x + to[j]![0] - a.x - to[i]![0];
          const dz = b.z + to[j]![1] - a.z - to[i]![1];
          const d = Math.hypot(dx, dz);
          if (d >= need) continue;
          // Mostly across the floor: the camera looks along it, and one man behind another is still a tangle from there.
          const side = Math.abs(dx) > 0.15 ? Math.sign(dx) : i % 2 ? 1 : -1;
          let [ux, uz] = [dx / Math.max(d, 0.3) + side * 1.1, dz / Math.max(d, 0.3)];
          const l = Math.hypot(ux, uz);
          [ux, uz] = [ux / l, uz / l];
          const gap = (need - Math.min(d, need)) * 0.6;
          const [ka, kb] = a.fixed ? [0, 1] : b.fixed ? [1, 0] : [0.5, 0.5];
          to[i]![0] -= ux * gap * ka;
          to[i]![1] -= uz * gap * ka;
          to[j]![0] += ux * gap * kb;
          to[j]![1] += uz * gap * kb;
        }
    const star = men.findIndex((m) => m.star);
    if (star >= 0) {
      const s = men[star]!;
      men.forEach((m, i) => {
        if (i === star || m.fixed || Math.abs(m.z - s.z) > DEEP) return;
        const dx = m.x + to[i]![0] - s.x;
        const need = ((m.w + s.w) / 2) * 1.15;
        if (Math.abs(dx) < need) to[i]![0] += (Math.abs(dx) > 0.15 ? Math.sign(dx) : i % 2 ? 1 : -1) * (need - Math.abs(dx));
      });
    }
    const k = snap ? 1 : 1 - Math.exp(-7 * dt);
    men.forEach((_, i) => {
      const l = Math.hypot(...to[i]!);
      const m = l > MOST ? MOST / l : 1;
      const p = this.at[i]!;
      p.x += (to[i]![0] * m - p.x) * k;
      p.z += (to[i]![1] * m - p.z) * k;
    });
    return this.at;
  }
}
