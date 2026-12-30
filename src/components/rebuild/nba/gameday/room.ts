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
  /** He is on the floor and has nothing to do with the ball: his feet are wide apart then, and two of these need room for their legs as well. */
  wide?: boolean;
  /** He is finishing at the rim: the one thing to look at, so nobody is drawn in front of him either. */
  star?: boolean;
  /** Where he was drawn last, with everything in it (across the picture). */
  drawn?: number;
}
/** How far in front of him or behind (feet, the way the camera looks) a man still hides him. */
const DEEP = 5;
/** So much more room two men in a wide stance need than shoulder to shoulder. */
const LEGS = 1.3;
const MOST = 3;
const PULL = 9;
export class Room {
  private at: { x: number; z: number }[] = [];
  /** How fast each is being moved over: he walks it (player3d.ts), so it starts and ends gently. */
  readonly by: { x: number; z: number }[] = [];
  /** Works out how far aside each man is drawn, a little nearer to it every frame. */
  step(men: readonly Spot[], dt: number, snap: boolean): readonly { x: number; z: number }[] {
    while (this.at.length < men.length) this.at.push({ x: 0, z: 0 }), this.by.push({ x: 0, z: 0 });
    const to = men.map(() => [0, 0] as [number, number]);
    for (let go = 0; go < 4; go++)
      for (let i = 0; i < men.length; i++)
        for (let j = i + 1; j < men.length; j++) {
          const [a, b] = [men[i]!, men[j]!];
          if (a.fixed && b.fixed) continue;
          const need = ((a.w + b.w) / 2) * (a.fixed || b.fixed ? 1.25 : a.wide && b.wide ? LEGS : 1);
          const dx = b.x + to[j]![0] - a.x - to[i]![0];
          const dz = b.z + to[j]![1] - a.z - to[i]![1];
          const d = Math.hypot(dx, dz);
          if (d >= need) continue;
          // Mostly across the floor: the camera looks along it, and one man behind another is still a tangle from there.
          // (Beside the man with the ball he keeps to the side he is drawn on: the other way round he would go through him.)
          const drawn = (b.drawn ?? b.x + this.at[j]!.x) - (a.drawn ?? a.x + this.at[i]!.x);
          const keeps = (a.fixed || b.fixed) && !snap && Math.abs(drawn) > 0.6;
          const side = keeps ? Math.sign(drawn) : Math.abs(dx) > 0.15 ? Math.sign(dx) : i % 2 ? 1 : -1;
          let [ux, uz] = [(keeps ? (side * Math.abs(dx)) : dx) / Math.max(d, 0.3) + side * 1.1, dz / Math.max(d, 0.3)];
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
        const drawn = (m.drawn ?? m.x + this.at[i]!.x) - s.x;
        const keeps = !snap && Math.abs(drawn) > 0.6;
        const side = keeps ? Math.sign(drawn) : Math.abs(dx) > 0.15 ? Math.sign(dx) : i % 2 ? 1 : -1;
        if (dx * side < need) to[i]![0] += side * (need - dx * side);
      });
    }
    men.forEach((_, i) => {
      const l = Math.hypot(...to[i]!);
      const m = l > MOST ? MOST / l : 1;
      const p = this.at[i]!;
      const v = this.by[i]!;
      for (const [q, c] of [["x", 0], ["z", 1]] as const) {
        const goal = to[i]![c] * m;
        if (snap) [p[q], v[q]] = [goal, 0];
        else {
          // (On a spring that never overshoots.)
          const a = p[q] - goal;
          const b = v[q] + PULL * a;
          const e = Math.exp(-PULL * dt);
          p[q] = goal + (a + b * dt) * e;
          v[q] = (v[q] - PULL * b * dt) * e;
        }
      }
    });
    return this.at;
  }
}
