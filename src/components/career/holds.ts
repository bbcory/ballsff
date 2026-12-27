/**
 * Career story — what somebody has with them besides their clothes: Lou's apron, the ball Junie never puts down, Coach Amos's book. Made on the
 * spot for the career's figure (player3d-view.ts), only when somebody has one (`holds` in what he wears: "ball", "book" or "apron:#color").
 */
import * as THREE from "three";
import { type Athlete, BI } from "@/components/rebuild/athlete/athlete";

export interface Held {
  /** After he has been put in his pose for this picture: his hands go to it. */
  step(): void;
  dispose(): void;
}
export function hold(what: string, ath: Athlete, body: readonly THREE.SkinnedMesh[]): Held | null {
  const [kind, color] = what.split(":");
  const own: { dispose(): void }[] = [], bits: THREE.Object3D[] = [];
  const mesh = (g: THREE.BufferGeometry, c: string, rough = 0.7) => {
    const m = new THREE.MeshStandardMaterial({ color: c, roughness: rough });
    own.push(g, m);
    const o = new THREE.Mesh(g, m);
    o.castShadow = o.receiveShadow = true;
    return o;
  };
  const gone = () => (bits.forEach((b) => b.removeFromParent()), own.forEach((o) => o.dispose()));
  const at = (x: number, y: number, z: number, out = new THREE.Vector3()) => ath.root.localToWorld(out.set(x, y, z).multiplyScalar(ath.H));
  if (kind === "ball") {
    // (A real ball is as big for a child as for a man.)
    const r = 0.39, ball = mesh(new THREE.SphereGeometry(r, 32, 20), "#c8622b");
    for (const [x, y] of [[0, 0], [Math.PI / 2, 0], [0, Math.PI / 2]] as const) { const t = mesh(new THREE.TorusGeometry(r, 0.012, 6, 48), "#2a1a14"); t.rotation.set(x, y, 0); ball.add(t); }
    ath.root.add(ball);
    bits.push(ball);
    const mid = new THREE.Vector3(), to = new THREE.Vector3(), out = r / ath.H;
    return { step() {
      // Under the arm, against the hip.
      const x = 0.115 + out * 0.8;
      ball.position.set(x, 0.545, 0.03).multiplyScalar(ath.H);
      ath.root.updateMatrixWorld(true);
      ath.stretch(0, at(x + out * 0.75, 0.53, 0.06, to), 1);
      ath.hug(0, at(x, 0.545, 0.03, mid), r, 1);
    }, dispose: gone };
  }
  if (kind === "book") {
    // The scorebook, shut, against his ribs: a green cloth cover, the pages, a pencil in it.
    const book = new THREE.Group();
    const [w, h, d] = [0.72, 0.98, 0.12];
    for (const s of [-1, 1]) { const c = mesh(new THREE.BoxGeometry(w, h, 0.022), color ?? "#2f5a44", 0.85); c.position.z = (s * d) / 2; book.add(c); }
    const pages = mesh(new THREE.BoxGeometry(w - 0.05, h - 0.05, d - 0.02), "#efe6d0", 0.95), spine = mesh(new THREE.BoxGeometry(0.03, h, d + 0.02), "#234534", 0.85), pencil = mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.8, 6), "#f0b84a");
    spine.position.x = -w / 2;
    pencil.position.set(0.1, h / 2 - 0.22, d / 2 + 0.03);
    pencil.rotation.z = 0.12;
    book.add(pages, spine, pencil);
    ath.root.add(book);
    bits.push(book);
    const to = new THREE.Vector3(), mid = new THREE.Vector3();
    return { step() {
      // Held in front of him, his forearm under it and his hand round its far edge.
      book.position.set(0.075, 0.635, 0.17).multiplyScalar(ath.H);
      book.rotation.set(-0.15, 0.3, 0.12);
      ath.root.updateMatrixWorld(true);
      ath.stretch(0, at(0.07, 0.575, 0.2, to), 1);
      ath.hug(0, at(0.075, 0.6, 0.17, mid), 0.24, 1);
    }, dispose: gone };
  }
  if (kind === "apron") {
    let off: (() => void) | null = null;
    // (Laid round him as he stands, so only once he does.)
    return { step() { off ??= apron(ath, body, color ?? "#1f8f95"); }, dispose: () => (off?.(), gone()) };
  }
  return null;
}

const [COLS, ROWS] = [22, 30];
/** From his collar bone to over his knees; how far round (radians from the front) at the bib and at the waist down. */
const [TOP, EDGE, WAIST, LOW, BIB, SKIRT] = [0.81, 0.735, 0.6, 0.35, 0.5, 1.5];
/** An apron over whatever somebody has on: laid round the front of them as they stand, then tied to their chest and hips. (Also in scripts/city/extras.ts.) */
function apron(ath: Athlete, body: readonly THREE.SkinnedMesh[], color: string): () => void {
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
