/** City — two things nobody in the game wears, made on the spot, for pictures. An apron over whatever somebody has on: laid round the front of them as they stand, then tied to their chest and hips. And a thick moustache. */
import * as THREE from "three";
import { type Athlete, BI } from "@/components/rebuild/athlete/athlete";

const [COLS, ROWS] = [22, 30];
/** From his collar bone to over his knees; how far round (radians from the front) at the bib and at the waist down. */
const [TOP, EDGE, WAIST, LOW, BIB, SKIRT] = [0.81, 0.735, 0.6, 0.35, 0.5, 1.5];
export function apron(ath: Athlete, body: readonly THREE.SkinnedMesh[], color: string): () => void {
  ath.root.updateMatrixWorld(true);
  const inv = ath.root.matrixWorld.clone().invert();
  const H = ath.H;
  // How far out he is, by angle and height. (Arms and hands are left out: what hangs on them doesn't push an apron.)
  const out = new Float32Array(COLS * ROWS);
  const arm = new Set(ath.bones.map((b, i) => (/^(arm|fore|twist|hand|fing)/.test(b.name) ? i : -1)));
  for (const n of [BI.armp, BI.forep, BI.twistp, BI.handp, BI.fingp, BI.armn, BI.foren, BI.twistn, BI.handn, BI.fingn]) arm.add(n);
  const v = new THREE.Vector3();
  for (const m of body) {
    const [p, si, sw] = ["position", "skinIndex", "skinWeight"].map((k) => m.geometry.getAttribute(k) as THREE.BufferAttribute);
    if (!p || !si || !sw) continue;
    for (let i = 0; i < p.count; i++) {
      let held = 0;
      for (let j = 0; j < 4; j++) if (arm.has(si.getComponent(i, j)) || si.getComponent(i, j) >= ath.bones.length) held += sw.getComponent(i, j);
      if (held > 0.02) continue;
      m.getVertexPosition(i, v).applyMatrix4(m.matrixWorld).applyMatrix4(inv).divideScalar(H);
      const [a, r] = [Math.atan2(v.x, v.z), Math.hypot(v.x, v.z)];
      const [c, w] = [((a / SKIRT + 1) / 2) * (COLS - 1), ((v.y - LOW) / (TOP - LOW)) * (ROWS - 1)];
      for (let x = Math.floor(c) - 1; x <= c + 2; x++) for (let y = Math.floor(w) - 1; y <= w + 2; y++) if (x >= 0 && x < COLS && y >= 0 && y < ROWS) out[y * COLS + x] = Math.max(out[y * COLS + x]!, r);
    }
  }
  // Below his belly it hangs straight down; it never dips into the gap between his legs.
  for (let y = ROWS - 2; y >= 0; y--) for (let x = 0; x < COLS; x++) if (LOW + (y / (ROWS - 1)) * (TOP - LOW) < WAIST) out[y * COLS + x] = Math.max(out[y * COLS + x]!, out[(y + 1) * COLS + x]! * 0.968);
  for (let k = 0; k < 3; k++) {
    const was = out.slice();
    for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) {
      let [t, n] = [0, 0];
      for (const [i, j] of [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]] as const) if (x + i >= 0 && x + i < COLS && y + j >= 0 && y + j < ROWS) [t, n] = [t + was[(y + j) * COLS + x + i]!, n + 1];
      out[y * COLS + x] = Math.max(was[y * COLS + x]!, t / n);
    }
  }
  const mat = new THREE.MeshStandardMaterial({ color, roughness: 0.85, side: THREE.DoubleSide });
  const made: THREE.Mesh[] = [];
  const sheet = (y0: number, y1: number, half: (y: number) => number, on: number, lift: number, x0 = -1, x1 = 1) => {
    const [nx, ny, pos, ix] = [24, 20, [] as number[], [] as number[]];
    for (let j = 0; j <= ny; j++) for (let i = 0; i <= nx; i++) {
      const y = y0 + ((y1 - y0) * j) / ny;
      const a = (x0 + ((x1 - x0) * i) / nx) * half(y);
      const [c, w] = [Math.min(COLS - 1.001, Math.max(0, ((a / SKIRT + 1) / 2) * (COLS - 1))), Math.min(ROWS - 1.001, Math.max(0, ((y - LOW) / (TOP - LOW)) * (ROWS - 1)))];
      const [ci, wi, cu, wu] = [Math.floor(c), Math.floor(w), c % 1, w % 1];
      const at = (q: number, z: number) => out[z * COLS + q]!;
      const r = (at(ci, wi) * (1 - cu) + at(ci + 1, wi) * cu) * (1 - wu) + (at(ci, wi + 1) * (1 - cu) + at(ci + 1, wi + 1) * cu) * wu + lift;
      pos.push(Math.sin(a) * r * H, y * H, Math.cos(a) * r * H);
      if (i < nx && j < ny) { const n = j * (nx + 1) + i; ix.push(n, n + 1, n + nx + 2, n, n + nx + 2, n + nx + 1); }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
    g.setIndex(ix);
    g.computeVertexNormals();
    const mesh = new THREE.Mesh(g, mat);
    mesh.castShadow = mesh.receiveShadow = true;
    ath.root.add(mesh);
    ath.bones[on]!.attach(mesh);
    made.push(mesh);
  };
  const width = (y: number) => (y > WAIST ? BIB + (SKIRT * 0.72 - BIB) * Math.max(0, 1 - (y - WAIST) / 0.05) ** 2 : SKIRT * 0.72);
  sheet(LOW, WAIST, width, BI.hips, 0.008);
  sheet(WAIST - 0.004, EDGE, width, BI.spine, 0.008);
  // Its straps, up over the shoulders, and a hem along the top.
  for (const [a, b] of [[0.7, 0.98], [-0.98, -0.7]] as const) sheet(EDGE - 0.012, TOP, () => BIB, BI.chest, 0.011, a, b);
  sheet(EDGE - 0.012, EDGE + 0.002, () => BIB, BI.spine, 0.011);
  // A pocket across the lap, and the string round him.
  sheet(0.47, 0.545, () => 0.5, BI.hips, 0.013);
  sheet(WAIST - 0.007, WAIST + 0.007, () => SKIRT, BI.hips, 0.012);
  return () => (made.forEach((m) => (m.removeFromParent(), m.geometry.dispose())), mat.dispose());
}
/** Two full wings under the nose, found by the tip of it. */
export function walrus(ath: Athlete, body: readonly THREE.SkinnedMesh[], color: string) {
  const head = ath.bones[BI.head]!;
  const inv = head.matrixWorld.clone().invert();
  const [v, tip] = [new THREE.Vector3(), new THREE.Vector3(0, 0, -9)];
  for (const m of body) {
    const [p, si] = [m.geometry.getAttribute("position"), m.geometry.getAttribute("skinIndex")];
    if (!p || !si) continue;
    for (let i = 0; i < p.count; i++) {
      if (si.getX(i) !== BI.head) continue;
      m.getVertexPosition(i, v).applyMatrix4(m.matrixWorld).applyMatrix4(inv);
      // (Not the brim of a hat: only the middle of his face, below his eyes.)
      if (Math.abs(v.x) < 0.012 * ath.H && v.y < 0.085 * ath.H && v.y > 0.02 * ath.H && v.z > tip.z) tip.copy(v);
    }
  }
  const mat = new THREE.MeshStandardMaterial({ color, roughness: 0.9 });
  for (const s of [-1, 1])
    for (const [x, y, z, r, l] of [[0.011, -0.0145, -0.0125, 0.0082, 1.75], [0.0245, -0.0195, -0.0195, 0.0062, 1.7]] as const) {
      const w = new THREE.Mesh(new THREE.SphereGeometry(r * ath.H, 16, 12).scale(l, 1, 0.85), mat);
      w.position.set(s * x * ath.H, tip.y + y * ath.H, tip.z + z * ath.H);
      w.rotation.set(0, s * 0.45, -s * 0.38);
      w.castShadow = true;
      head.add(w);
    }
}
