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
  /** He is on the floor, his whole length of it: everybody who can goes round him, the man with the ball too. */
  down?: boolean;
  /** Fixed, and not even for him: he is shooting, or it is on its way to him. The man on the floor is moved on instead. */
  firm?: boolean;
  /** He is finishing at the rim: the one thing to look at, so nobody is drawn in front of him either. */
  star?: boolean;
}
/** How far in front of him or behind (feet, the way the camera looks) a man still hides him. */
const DEEP = 5;
const MOST = 3;
const PULL = 9;
/** Running past a man on the floor: how far to the side of him he goes, and how fast (feet a second) counts as running. */
const PAST = 3;
const RUN = 4;
export class Room {
  private at: { x: number; z: number }[] = [];
  /** How fast each is being moved over: he walks it (player3d.ts), so it starts and ends gently. */
  readonly by: { x: number; z: number }[] = [];
  /** Where the game had each of them the frame before, and which side everybody is going round a man on the floor. */
  private was: { x: number; z: number }[] = [];
  private round = new Map<number, [number, number]>();
  /** The man with the ball, running at a man on the floor, picks his side of him, and keeps to it until he is past. */
  private sides(men: readonly Spot[], dt: number) {
    for (let i = 0; i < men.length; i++)
      for (let j = i + 1; j < men.length; j++) {
        const [a, b] = [men[i]!, men[j]!];
        const k = i * 32 + j;
        const [x, z] = [b.x - a.x, b.z - a.z];
        const by = a.down ? b : a;
        if (!!a.down === !!b.down || !by.fixed || by.firm || Math.hypot(x, z) > PAST + 1) {
          this.round.delete(k);
          continue;
        }
        if (this.round.has(k)) continue;
        const [vx, vz] = [x - this.was[j]!.x + this.was[i]!.x, z - this.was[j]!.z + this.was[i]!.z];
        const v = Math.hypot(vx, vz);
        if (v < RUN * dt) continue;
        const side = x * -vz + z * vx < 0 ? -1 : 1;
        this.round.set(k, [(-vz / v) * side, (vx / v) * side]);
      }
  }
  /** Works out how far aside each man is drawn, a little nearer to it every frame. */
  step(men: readonly Spot[], dt: number, snap: boolean): readonly { x: number; z: number }[] {
    while (this.at.length < men.length) this.at.push({ x: 0, z: 0 }), this.by.push({ x: 0, z: 0 });
    const to = men.map(() => [0, 0] as [number, number]);
    if (snap || this.was.length !== men.length) this.round.clear();
    else this.sides(men, dt);
    this.was = men.map((m) => ({ x: m.x, z: m.z }));
    for (let go = 0; go < 4; go++)
      for (let i = 0; i < men.length; i++)
        for (let j = i + 1; j < men.length; j++) {
          const [a, b] = [men[i]!, men[j]!];
          const flat = !!a.down !== !!b.down;
          if (a.fixed && b.fixed && !flat) continue;
          const way = flat ? this.round.get(i * 32 + j) : undefined;
          if (way) {
            // (Across his run, never back along it: he would hang there and then go straight through.)
            const [gx, gz] = [b.x + to[j]![0] - a.x - to[i]![0], b.z + to[j]![1] - a.z - to[i]![1]];
            const off = gx * way[0] + gz * way[1];
            const more = Math.sqrt(Math.max(0, PAST * PAST - (gx * way[1] - gz * way[0]) ** 2)) - off;
            if (more <= 0) continue;
            const who = a.down ? j : i;
            const s = who === j ? more : -more;
            to[who]![0] += way[0] * s;
            to[who]![1] += way[1] * s;
            continue;
          }
          const need = ((a.w + b.w) / 2) * (flat ? 1 : a.fixed || b.fixed ? 1.25 : 1);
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
          const [ka, kb] = flat ? ((a.down ? !!b.firm : !a.firm) ? [1, 0] : [0, 1]) : a.fixed ? [0, 1] : b.fixed ? [1, 0] : [0.5, 0.5];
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
    // (With somebody going down right in front of them there is no time to be gentle about it.)
    const pull = men.some((m) => m.down) ? 15 : PULL;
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
          const b = v[q] + pull * a;
          const e = Math.exp(-pull * dt);
          p[q] = goal + (a + b * dt) * e;
          v[q] = (v[q] - pull * b * dt) * e;
        }
      }
    });
    return this.at;
  }
}
