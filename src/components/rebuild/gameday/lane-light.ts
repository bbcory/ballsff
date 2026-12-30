/**
 * Career, arcade look: the lane a back with good Vision sees (lib/rebuild/play/sight.ts), as light on the grass from his feet along the way he would
 * run. No arrow, no words, no hard edge. It comes up and goes down softly, and slides over when he sees something better.
 */
import * as THREE from "three";

const N = 8;
/** Yards wide at his feet and at the end. */
const WIDE = [1.6, 5] as const;
/** Yards it reaches on past where he looked: through the hole and out on the open grass, where nobody stands on it. */
const ON = 11;
const VERT = `attribute float u; attribute float side; varying float vU; varying float vS; void main() { vU = u; vS = side; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;
const FRAG = `uniform vec3 color; uniform float a; varying float vU; varying float vS; void main() { float edge = 1.0 - vS * vS; float along = smoothstep(0.0, 0.16, vU) * (1.0 - smoothstep(0.7, 1.0, vU)); gl_FragColor = vec4(color * 1.35, a * edge * along); }`;

/** `n` points spread evenly along a path. */
export function even(path: readonly (readonly [number, number])[], n: number): [number, number][] {
  const at = [0];
  for (let i = 1; i < path.length; i++) at.push(at[i - 1]! + Math.hypot(path[i]![0] - path[i - 1]![0], path[i]![1] - path[i - 1]![1]));
  const all = at[at.length - 1]!;
  return Array.from({ length: n }, (_, k) => {
    const d = (all * k) / (n - 1);
    let i = 1;
    while (i < path.length - 1 && at[i]! < d) i++;
    const [p, q] = [path[i - 1]!, path[i] ?? path[i - 1]!];
    const s = (at[i] ?? 0) - at[i - 1]!;
    const f = s > 0 ? Math.min(1, (d - at[i - 1]!) / s) : 0;
    return [p[0] + (q[0] - p[0]) * f, p[1] + (q[1] - p[1]) * f];
  });
}

export class LaneLight {
  readonly mesh: THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>;
  private now: [number, number][] | null = null;
  private a = 0;
  constructor() {
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(N * 6), 3));
    g.setAttribute("u", new THREE.BufferAttribute(new Float32Array(Array.from({ length: N * 2 }, (_, i) => Math.floor(i / 2) / (N - 1))), 1));
    g.setAttribute("side", new THREE.BufferAttribute(new Float32Array(Array.from({ length: N * 2 }, (_, i) => (i % 2 ? 1 : -1))), 1));
    g.setIndex(Array.from({ length: N - 1 }, (_, i) => [2 * i, 2 * i + 1, 2 * i + 2, 2 * i + 1, 2 * i + 3, 2 * i + 2]).flat());
    const m = new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: FRAG, uniforms: { color: { value: new THREE.Color("#fff2c2") }, a: { value: 0 } }, transparent: true, depthWrite: false, side: THREE.DoubleSide });
    this.mesh = new THREE.Mesh(g, m);
    this.mesh.frustumCulled = false;
    // (Over the grass and its paint, like the emblem under a takeover.)
    this.mesh.renderOrder = 4;
    this.mesh.visible = false;
  }
  /** Daylight (takes/rb.ts): it is gold, wider and brighter, and comes up at once.
   *  `from` = his feet as he is drawn; `half` = half the field's width (the scene's nought is its middle). */
  tick(path: readonly (readonly [number, number])[] | null, from: readonly [number, number] | null, half: number, dt: number, gold = false) {
    (this.mesh.material.uniforms["color"]!.value as THREE.Color).set(gold ? "#ffc933" : "#fff2c2");
    const on = !!path && path.length > 1 && !!from;
    this.a += ((on ? 1 : 0) - this.a) * (1 - Math.exp(-dt * (on ? (gold ? 22 : 9) : 14)));
    this.mesh.visible = this.a > 0.02;
    if (!this.mesh.visible) return void (this.now = null);
    if (on) {
      const [p, q] = [path[path.length - 2]!, path[path.length - 1]!];
      const m = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1;
      // (He has run on since he looked: what is behind him by now is left out, or the light folds back and a corner of it sticks out behind his feet.)
      const [ux, uy] = [(q[0] - p[0]) / m, (q[1] - p[1]) / m], ahead = path.slice(1).filter(([x, y]) => (x - from[0]) * ux + (y - from[1]) * uy > 0.4);
      const want = even([from, ...ahead, [q[0] + ((q[0] - p[0]) / m) * ON, q[1] + ((q[1] - p[1]) / m) * ON]], N);
      const k = 1 - Math.exp(-dt * 10);
      this.now = this.now ? this.now.map(([x, y], i) => [x + (want[i]![0] - x) * k, y + (want[i]![1] - y) * k]) : want;
      this.now[0] = [from[0], from[1]];
    }
    const l = this.now;
    if (!l) return;
    const pos = this.mesh.geometry.getAttribute("position") as THREE.BufferAttribute;
    for (let i = 0; i < N; i++) {
      const [p, q] = [l[Math.max(0, i - 1)]!, l[Math.min(N - 1, i + 1)]!];
      const m = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1;
      const w = (WIDE[0] + (WIDE[1] - WIDE[0]) * (i / (N - 1))) * (gold ? 0.62 : 0.5);
      const [nx, ny] = [((q[1] - p[1]) / m) * w, (-(q[0] - p[0]) / m) * w];
      pos.setXYZ(i * 2, l[i]![0] - nx - half, 0.08, -(l[i]![1] - ny));
      pos.setXYZ(i * 2 + 1, l[i]![0] + nx - half, 0.08, -(l[i]![1] + ny));
    }
    pos.needsUpdate = true;
    this.mesh.material.uniforms["a"]!.value = this.a * (gold ? 0.95 : 0.85);
  }
  dispose() {
    this.mesh.geometry.dispose();
    this.mesh.material.dispose();
  }
}
