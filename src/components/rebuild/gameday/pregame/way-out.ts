/**
 * The tunnel he walks into after his last home game (leaves.ts), both sports: it stands out from the boards, so it is a real one with walls, a floor and a warm light at its far end
 * that falls on the ground in front of it. Narrower toward the back, which makes it look deeper than there is room for. Made when it is first shown.
 */
import * as THREE from "three";

export interface WayOut {
  /** The middle of its opening on the ground (scene units), and which way it looks (0 = toward +z). */
  x: number;
  z: number;
  face: number;
  /** 0 = lit; 1 = the light is out, and so is he. */
  dark: number;
  /** Football: what the boards say meanwhile. */
  name?: string;
}
type Pt = readonly [number, number];
/** The opening from the left foot of it over the top to the right one, the same for the outside, how deep it is and how much of its size is left at the back; stripes = pieces of the front in turns in white. */
export interface WayShape {
  inner: readonly Pt[];
  outer: readonly Pt[];
  deep: number;
  small: number;
  stripes?: number;
}
const door = (w: number, h: number): Pt[] => [[-w / 2, 0], [-w / 2, h], [w / 2, h], [w / 2, 0]];
const bow = (r: number, n = 18): Pt[] => Array.from({ length: n + 1 }, (_, i) => [-Math.cos((i / n) * Math.PI) * r, Math.sin((i / n) * Math.PI) * r]);
/** Feet, in the arena; yards, on the grass (in place of the blow-up arch there). */
export const DOOR: WayShape = { inner: door(8.4, 9.2), outer: door(10.8, 10.6), deep: 6.2, small: 0.66 };
export const BOW: WayShape = { inner: bow(3), outer: bow(3.9), deep: 2.7, small: 0.76, stripes: 2 };

const [FRONT, MID, BACK, LAMP] = [new THREE.Color(0x140d0c), new THREE.Color(0x4a2c17), new THREE.Color(0xd08a45), new THREE.Color(0xffe9c0)];
/** How warm its walls are, from the opening (0) to the back (1). */
const wall = (u: number, k = 1) => (u < 0.5 ? FRONT.clone().lerp(MID, u * 2) : MID.clone().lerp(BACK, u * 2 - 1)).multiplyScalar(k);

export class Tunnel {
  readonly group = new THREE.Group();
  readonly drop: { dispose(): void }[] = [];
  private readonly veil: THREE.MeshBasicMaterial;
  private readonly glow: THREE.MeshBasicMaterial;
  constructor(s: WayShape, color: string) {
    const at: number[] = [], col: number[] = [];
    const quad = (a: readonly number[], b: readonly number[], c: readonly number[], d: readonly number[], ca: THREE.Color, cb: THREE.Color) => {
      // (a, b at one end, c, d at the other.)
      for (const [p, k] of [[a, ca], [b, ca], [c, cb], [a, ca], [c, cb], [d, cb]] as const) at.push(...p), col.push(k.r, k.g, k.b);
    };
    const N = 7, back = (p: Pt, u: number) => { const k = 1 - (1 - s.small) * u; return [p[0] * k, p[1] * k, -s.deep * u] as const; };
    const line = (l: readonly Pt[], from: number, to: number, ca: THREE.Color, cb: THREE.Color) => l.slice(1).forEach((p, i) => quad(back(l[i]!, from), back(p, from), back(p, to), back(l[i]!, to), ca, cb));
    for (let i = 0; i < N; i++) {
      const [u, v] = [i / N, (i + 1) / N];
      // (Every other piece a shade darker: ribs, so one sees how far in it goes.)
      const k = i % 2 ? 0.7 : 1;
      line(s.inner, u, v, wall(u, k), wall(v, k));
      const [l, r] = [s.inner[0]!, s.inner[s.inner.length - 1]!];
      // (A hair over the ground, or the two flicker.)
      const lift = (p: readonly number[]) => [p[0]!, s.deep * 0.005, p[2]!];
      quad(lift(back(l, u)), lift(back(r, u)), lift(back(r, v)), lift(back(l, v)), wall(u, 0.7), wall(v, 0.95));
    }
    // The far end: the light itself.
    const mid = s.inner.reduce((a, p) => Math.max(a, p[1]), 0) * 0.5, c = back([0, mid], 1);
    [...s.inner, s.inner[0]!].slice(1).forEach((p, i) => { const [a, b] = [back(s.inner[i]!, 1), back(p, 1)]; quad(a, b, c, c, BACK.clone().lerp(LAMP, 0.35), LAMP); });
    // Its front and its outside, in his team's color.
    const team = new THREE.Color(color).lerp(new THREE.Color(0xffffff), 0.1), white = new THREE.Color(0xf4f1ea), dull = team.clone().multiplyScalar(0.55);
    s.outer.slice(1).forEach((p, i) => {
      const [a, b, q] = [s.outer[i]!, s.inner[i]!, s.inner[i + 1]!], k = s.stripes && Math.floor(i / s.stripes) % 2 ? white : team;
      quad([...a, 0.02], [...p, 0.02], [...q, 0.02], [...b, 0.02], k, k);
      quad([...a, 0], [...p, 0], [...p, -s.deep], [...a, -s.deep], dull, dull);
    });
    // A thin light round the opening.
    const e = s.deep * 0.018;
    s.inner.slice(1).forEach((p, i) => { const a = s.inner[i]!, f = 1 - e * 0.35; quad([...a, 0.05], [...p, 0.05], [p[0] * f, p[1] * f, 0.05], [a[0] * f, a[1] * f, 0.05], LAMP, LAMP); });
    const mesh = (pos: number[], colors: number[] | null, m: THREE.MeshBasicMaterial) => {
      const g = new THREE.BufferGeometry();
      g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
      if (colors) g.setAttribute("color", new THREE.Float32BufferAttribute(colors, 3));
      const o = new THREE.Mesh(g, m);
      this.drop.push(g, m);
      this.group.add(o);
      return o;
    };
    mesh(at, col, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide }));
    // Its light on the ground in front, wider and weaker the farther out.
    const lp: number[] = [], lc: number[] = [], w0 = Math.abs(s.inner[0]![0]) * 0.95, long = s.deep * 1.35, M = 6;
    const spot = (u: number, x: number): [number[], THREE.Color] => [[x * w0 * (1 + u * 0.55), s.deep * 0.006, u * long], new THREE.Color(0xffb765).multiplyScalar(0.5 * (1 - u) ** 1.7 * (1 - Math.abs(x) ** 3))];
    for (let i = 0; i < M; i++)
      for (let j = -4; j < 4; j++) {
        const q = [spot(i / M, j / 4), spot(i / M, (j + 1) / 4), spot((i + 1) / M, (j + 1) / 4), spot((i + 1) / M, j / 4)] as const;
        for (const k of [0, 1, 2, 0, 2, 3] as const) lp.push(...q[k]![0]), lc.push(q[k]![1].r, q[k]![1].g, q[k]![1].b);
      }
    this.glow = new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending });
    mesh(lp, lc, this.glow).renderOrder = 4;
    // The dark that comes over him once he is inside: over the whole opening.
    const vp: number[] = [];
    s.inner.slice(1).forEach((p, i) => { const a = s.inner[i]!; vp.push(0, 0, -0.03, a[0], a[1], -0.03, p[0], p[1], -0.03); });
    this.veil = new THREE.MeshBasicMaterial({ color: 0x07060a, transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide });
    mesh(vp, null, this.veil).renderOrder = 6;
  }
  set(o: WayOut | null | undefined) {
    this.group.visible = !!o;
    if (!o) return;
    this.group.position.set(o.x, 0, o.z);
    this.group.rotation.y = o.face;
    this.veil.opacity = o.dark;
    this.glow.opacity = 1 - o.dark;
  }
}
