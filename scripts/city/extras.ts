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
  // (Not all the way round: behind his hip its end stood out in the air.)
  sheet(WAIST - 0.007, WAIST + 0.007, () => SKIRT * 0.78, BI.hips, 0.01);
  return () => (made.forEach((m) => (m.removeFromParent(), m.geometry.dispose())), mat.dispose());
}
/** A skirt: round the hips and both legs as they stand, straight down with a little swing to it, tied to the hips. */
export function skirt(ath: Athlete, body: readonly THREE.SkinnedMesh[], color: string, low: number): () => void {
  ath.root.updateMatrixWorld(true);
  const inv = ath.root.matrixWorld.clone().invert();
  const [N, M, top, H] = [48, 24, 0.605, ath.H];
  const out = new Float32Array(N * (M + 1));
  const arm = new Set([BI.armp, BI.forep, BI.twistp, BI.handp, BI.fingp, BI.armn, BI.foren, BI.twistn, BI.handn, BI.fingn]);
  const v = new THREE.Vector3();
  for (const m of body) {
    const [p, si, sw] = ["position", "skinIndex", "skinWeight"].map((k) => m.geometry.getAttribute(k) as THREE.BufferAttribute);
    if (!p || !si || !sw) continue;
    for (let i = 0; i < p.count; i++) {
      let held = 0;
      for (let j = 0; j < 4; j++) if (arm.has(si.getComponent(i, j)) || si.getComponent(i, j) >= ath.bones.length) held += sw.getComponent(i, j);
      if (held > 0.02) continue;
      m.getVertexPosition(i, v).applyMatrix4(m.matrixWorld).applyMatrix4(inv).divideScalar(H);
      const row = Math.round(((v.y - low) / (top - low)) * M);
      if (row < -1 || row > M + 1) continue;
      // The cloth is a string pulled round: a point pushes out every direction it is the farthest in.
      for (let a = 0; a < N; a++) {
        const t = (a / N) * Math.PI * 2;
        const r = v.x * Math.sin(t) + v.z * Math.cos(t);
        for (let y = Math.max(0, row - 1); y <= Math.min(M, row + 1); y++) out[y * N + a] = Math.max(out[y * N + a]!, r);
      }
    }
  }
  for (let y = M - 1; y >= 0; y--) for (let a = 0; a < N; a++) out[y * N + a] = Math.max(out[y * N + a]!, out[(y + 1) * N + a]! * 1.004);
  for (let k = 0; k < 10; k++) { const was = out.slice(); for (let y = 1; y < M; y++) for (let a = 0; a < N; a++) out[y * N + a] = Math.max(was[y * N + a]!, (was[(y - 1) * N + a]! + was[(y + 1) * N + a]!) / 2); }
  const [pos, ix] = [[] as number[], [] as number[]];
  for (let y = 0; y <= M; y++) for (let a = 0; a <= N; a++) {
    const t = (a / N) * Math.PI * 2;
    // From how far a string goes in every direction to where it lies: the distance and how fast it changes.
    const [h, dh] = [out[y * N + (a % N)]!, (out[y * N + ((a + 1) % N)]! - out[y * N + ((a + N - 1) % N)]!) / ((4 * Math.PI) / N)];
    const down = 1 - y / M;
    const lift = 0.006 + down * 0.012 + Math.sin(t * 9) * 0.006 * down;
    const [x, z] = [Math.sin(t) * (h + lift) + Math.cos(t) * dh, Math.cos(t) * (h + lift) - Math.sin(t) * dh];
    pos.push(x * H, (low + (y / M) * (top - low)) * H, z * H);
    if (a < N && y < M) { const n = y * (N + 1) + a; ix.push(n, n + 1, n + N + 2, n, n + N + 2, n + N + 1); }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(ix);
  g.computeVertexNormals();
  const mat = new THREE.MeshStandardMaterial({ color, roughness: 0.9, side: THREE.DoubleSide });
  const mesh = new THREE.Mesh(g, mat);
  mesh.castShadow = mesh.receiveShadow = true;
  ath.root.add(mesh);
  ath.bones[BI.hips]!.attach(mesh);
  return () => (mesh.removeFromParent(), g.dispose(), mat.dispose());
}
/** A lead from one place to another, hanging a little. One small piece whose corners are set anew. */
export function lead(root: THREE.Object3D, color: string): { mesh: THREE.Mesh; set(a: THREE.Vector3, b: THREE.Vector3): void; gone(): void } {
  const [N, K, R] = [14, 5, 0.035];
  const g = new THREE.BufferGeometry();
  const [pos, nor] = [new THREE.BufferAttribute(new Float32Array((N + 1) * K * 3), 3), new THREE.BufferAttribute(new Float32Array((N + 1) * K * 3), 3)];
  const ix: number[] = [];
  for (let i = 0; i < N; i++) for (let k = 0; k < K; k++) { const [a, b] = [i * K + k, i * K + ((k + 1) % K)]; ix.push(a, b, a + K, b, b + K, a + K); }
  g.setAttribute("position", pos);
  g.setAttribute("normal", nor);
  g.setIndex(ix);
  const mat = new THREE.MeshStandardMaterial({ color, roughness: 0.8, side: THREE.DoubleSide });
  const mesh = new THREE.Mesh(g, mat);
  mesh.frustumCulled = false;
  root.add(mesh);
  const [t, u, w] = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
  return {
    mesh,
    set(a, b) {
      t.copy(b).sub(a).normalize();
      u.set(t.z, 0, -t.x).normalize();
      w.crossVectors(t, u);
      const sag = Math.max(0.12, 0.62 - a.distanceTo(b) * 0.08);
      for (let i = 0; i <= N; i++) {
        const s = i / N;
        for (let k = 0; k < K; k++) {
          const [c, n] = [Math.cos((k / K) * 6.2832), Math.sin((k / K) * 6.2832)];
          const [nx, ny, nz] = [u.x * c + w.x * n, u.y * c + w.y * n, u.z * c + w.z * n];
          pos.setXYZ(i * K + k, a.x + (b.x - a.x) * s + nx * R, a.y + (b.y - a.y) * s - sag * 4 * s * (1 - s) * 0.5 + ny * R, a.z + (b.z - a.z) * s + nz * R);
          nor.setXYZ(i * K + k, nx, ny, nz);
        }
      }
      pos.needsUpdate = nor.needsUpdate = true;
    },
    gone: () => (g.dispose(), mat.dispose()),
  };
}
/** Biscuit: small, cream with brown patches, one ear up and one down. Faces +z, about two feet long, in feet. One draw. */
/** `live`: legs, tail and head can move: trot(how far he has come in feet, how much of it, 0 stands). In the shader, so he stays one draw. */
export function biscuit(fine = true, trots = false, live = false): { mesh: THREE.Mesh; /** Where the lead is tied. */ neck: THREE.Vector3; trot(far: number, how: number): void; gone(): void } {
  const part: number[] = [];
  let now = 0;
  const [CREAM, TAN, DARK, RED, WHITE] = ["#f0e2c8", "#a8683c", "#1d1820", "#e8735a", "#ffffff"].map((c) => new THREE.Color(c)) as [THREE.Color, THREE.Color, THREE.Color, THREE.Color, THREE.Color];
  const [p, n, c] = [[] as number[], [] as number[], [] as number[]];
  const tip = new THREE.Matrix4().makeTranslation(0, 1.55, 0.75).multiply(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(-0.12, 0.25, 0.2))).multiply(new THREE.Matrix4().makeTranslation(0, -1.55, -0.75));
  const put = (g0: THREE.BufferGeometry, col: THREE.Color, head = false) => {
    if (head) g0.applyMatrix4(tip);
    const g = g0.toNonIndexed();
    p.push(...(g.getAttribute("position").array as unknown as number[]));
    n.push(...(g.getAttribute("normal").array as unknown as number[]));
    for (let i = 0; i < g.getAttribute("position").count; i++) (c.push(col.r, col.g, col.b), part.push(head ? 5 : now));
    g.dispose();
    g0.dispose();
  };
  const ball = (col: THREE.Color, r: number, at: [number, number, number], s: [number, number, number] = [1, 1, 1], turn: [number, number, number] = [0, 0, 0], head = false) =>
    put(new THREE.SphereGeometry(r, ...((r > 0.15 ? (fine ? [20, 14] : [12, 8]) : fine ? [10, 8] : [7, 5]) as [number, number])).scale(...s).applyMatrix4(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(...turn))).translate(...at), col, head);
  const limb = (col: THREE.Color, a: [number, number, number], b: [number, number, number], r0: number, r1: number) => {
    const [A, B] = [new THREE.Vector3(...a), new THREE.Vector3(...b)];
    const d = B.clone().sub(A);
    put(new THREE.CylinderGeometry(r1, r0, d.length(), fine ? 14 : 8).applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.clone().normalize())).translate((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2), col);
  };
  ball(CREAM, 0.4, [0, 1.02, 0], [0.92, 0.92, 1.6]);
  ball(CREAM, 0.4, [0, 1.08, 0.42], [0.95, 1.05, 0.95]);
  ball(CREAM, 0.37, [0, 1.03, -0.42], [0.95, 1, 0.95]);
  ball(TAN, 0.4, [0.03, 1.12, -0.16], [0.95, 0.86, 1.05]);
  limb(CREAM, [0, 1.2, 0.5], [0, 1.62, 0.74], 0.31, 0.25);
  for (const x of [-0.22, 0.22]) {
    // Trotting: a front leg and the hind leg across from it are ahead, the other two behind.
    const [f, h] = trots ? (x > 0 ? [0.3, -0.24] : [-0.26, 0.26]) : [0, 0];
    const up = trots && f < 0 ? 0.12 : 0;
    now = x > 0 ? 1 : 2;
    limb(CREAM, [x, 0.95, 0.46], [x, 0.12 + up, 0.5 + f], 0.17, 0.115);
    ball(CREAM, 0.15, [x, 0.1 + up, 0.55 + f], [1, 0.68, 1.35]);
    now = x > 0 ? 3 : 4;
    ball(CREAM, 0.24, [x, 0.92, -0.5], [0.75, 1.15, 1]);
    limb(CREAM, [x, 0.8, -0.52], [x, 0.45, -0.68 + h * 0.5], 0.17, 0.115);
    limb(CREAM, [x, 0.47, -0.68 + h * 0.5], [x, 0.12, -0.6 + h], 0.12, 0.105);
    ball(CREAM, 0.15, [x, 0.1, -0.53 + h], [1, 0.68, 1.35]);
  }
  // The tail, up and round.
  now = 6;
  for (let i = 0; i < 8; i++) { const a = i / 7; ball(i > 5 ? CREAM : TAN, 0.11 - a * 0.02, [0, 1.22 + Math.sin(a * 2.4) * 0.42, -0.78 - Math.sin(a * 3) * 0.2 + a * 0.12]); }
  now = 0;
  ball(CREAM, 0.38, [0, 1.86, 0.88], [1, 0.95, 0.98], undefined, true);
  ball(TAN, 0.24, [0.17, 1.97, 0.98], [0.95, 1.05, 0.95], undefined, true);
  ball(CREAM, 0.21, [0, 1.74, 1.24], [0.98, 0.8, 1.25], undefined, true);
  ball(DARK, 0.085, [0, 1.82, 1.5], [1.25, 0.9, 0.8], undefined, true);
  ball(RED, 0.09, [0.02, 1.585, 1.36], [0.8, 0.4, 1.4], [0.45, 0, 0], true);
  for (const s of [-1, 1]) {
    ball(DARK, 0.072, [s * 0.165, 1.94, 1.21], [0.95, 1.15, 0.7], undefined, true);
    ball(WHITE, 0.02, [s * 0.165 + 0.02, 1.975, 1.265], undefined, undefined, true);
  }
  ball(TAN, 0.2, [0.25, 2.24, 0.82], [0.62, 1.4, 0.38], [-0.1, 0, -0.25], true);
  ball(TAN, 0.2, [-0.37, 1.98, 0.88], [0.4, 1.2, 0.8], [0, 0, -0.35], true);
  put(new THREE.TorusGeometry(0.275, 0.045, fine ? 8 : 5, fine ? 24 : 14).rotateX(1.05).translate(0, 1.42, 0.63), RED);
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(p, 3));
  g.setAttribute("normal", new THREE.Float32BufferAttribute(n, 3));
  g.setAttribute("color", new THREE.Float32BufferAttribute(c, 3));
  const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85 });
  const run = { value: new THREE.Vector2(0, 0) };
  if (live) {
    g.setAttribute("aPart", new THREE.Float32BufferAttribute(part, 1));
    mat.onBeforeCompile = (sh) => {
      sh.uniforms["run"] = run;
      sh.vertexShader = sh.vertexShader
        .replace("#include <common>", `#include <common>
          attribute float aPart; uniform vec2 run;
          vec2 spin(vec2 v, float a) { float c = cos(a), k = sin(a); return vec2(v.x * c + v.y * k, v.y * c - v.x * k); }
          // A trot: a front leg goes with the hind leg across from it. x = where in the stride, y = how much.
          void dog(inout vec3 p, inout vec3 n) {
            float ph = run.x * 6.28318;
            if (aPart > 0.5 && aPart < 4.5) {
              bool hind = aPart > 2.5; bool left = aPart < 1.5 || (aPart > 2.5 && aPart < 3.5);
              float t = ph + (left == hind ? 3.14159 : 0.0);
              float a = 0.46 * run.y * cos(t), up = max(0.0, - sin(t)) * run.y;
              vec2 o = vec2(hind ? 0.88 : 0.95, hind ? -0.5 : 0.46);
              // Knee first, then the whole leg from the shoulder.
              vec2 k = vec2(0.5, hind ? -0.62 : 0.48); float w = smoothstep(0.58, 0.42, position.y) * up * 0.75 * (hind ? 0.8 : 1.0);
              p.yz = k + spin(p.yz - k, - w); n.yz = spin(n.yz, - w);
              p.yz = o + spin(p.yz - o, a); n.yz = spin(n.yz, a);
            } else if (aPart > 5.5) { float a = 0.5 * sin(ph * 2.0 + run.y * 0.0) * smoothstep(1.2, 1.6, position.y) * (0.4 + 0.6 * run.y); p.x += a * (position.y - 1.2); }
            else if (aPart > 4.5) p.y += 0.035 * run.y * sin(ph * 2.0 + 0.6);
            p.y += 0.045 * run.y * abs(sin(ph));
          }`)
        .replace("#include <beginnormal_vertex>", "#include <beginnormal_vertex>\n vec3 dogP = position; dog(dogP, objectNormal);")
        .replace("#include <begin_vertex>", "vec3 transformed = dogP;");
    };
  }
  const mesh = new THREE.Mesh(g, mat);
  mesh.castShadow = mesh.receiveShadow = true;
  return { mesh, neck: new THREE.Vector3(0, 1.62, 0.42), trot: (far, how) => void run.value.set((far / 2.3) % 1, how), gone: () => (g.dispose(), mat.dispose()) };
}
/** The tip of the nose, in the head's own space. */
export function noseOf(ath: Athlete, body: readonly THREE.SkinnedMesh[]): THREE.Vector3 {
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
  return tip;
}
/** How far out the face is at a place under the nose (head's space): the skin there, or the beard on it. */
export function faceAt(ath: Athlete, body: readonly THREE.SkinnedMesh[], x: number, y: number): number {
  const inv = ath.bones[BI.head]!.matrixWorld.clone().invert();
  const v = new THREE.Vector3();
  let z = -9;
  for (const m of body) {
    const [p, si] = [m.geometry.getAttribute("position"), m.geometry.getAttribute("skinIndex")];
    if (!p || !si) continue;
    for (let i = 0; i < p.count; i++) {
      if (si.getX(i) !== BI.head) continue;
      m.getVertexPosition(i, v).applyMatrix4(m.matrixWorld).applyMatrix4(inv);
      if (Math.hypot(v.x - x, v.y - y) < 0.006 * ath.H) z = Math.max(z, v.z);
    }
  }
  return z;
}
/** A mouth wide open with laughing: the upper teeth, the dark behind them, the tongue. It lies on the face, bent round it. */
export function laugh(ath: Athlete, body: readonly THREE.SkinnedMesh[]) {
  const [head, H] = [ath.bones[BI.head]!, ath.H];
  const tip = noseOf(ath, body);
  const y0 = tip.y - 0.0225 * H;
  const [mid, side] = [Math.max(faceAt(ath, body, 0, y0), faceAt(ath, body, 0, y0 - 0.012 * H)), faceAt(ath, body, 0.02 * H, y0 - 0.004 * H)];
  const bend = Math.max(0, mid - side) / (0.02 * H) ** 2;
  const add = (w: number, top: number, low: number, color: string, out: number) => {
    // A half moon: flat (a little hollow) on top, round below.
    const [n, pos, ix] = [28, [] as number[], [] as number[]];
    for (let i = 0; i <= n; i++) {
      const u = (i / n) * 2 - 1;
      const x = u * w * H;
      const [a, b] = [y0 + (top + 0.004 * u * u) * H, y0 + (top + 0.004 * u * u - (top - low) * Math.sqrt(Math.max(0, 1 - u * u))) * H];
      for (const y of [a, (a + b) / 2, b]) pos.push(x, y, mid - bend * x * x + (out - 0.10 * Math.max(0, (y0 - y) / H)) * H);
      if (i < n) for (const j of [0, 1]) { const k = i * 3 + j; ix.push(k, k + 1, k + 3, k + 3, k + 1, k + 4); }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
    g.setIndex(ix);
    g.computeVertexNormals();
    head.add(new THREE.Mesh(g, new THREE.MeshStandardMaterial({ color, roughness: 0.6, side: THREE.DoubleSide })));
  };
  add(0.0235, 0.0015, -0.0215, "#4a1a1c", 0.0022);
  add(0.0135, -0.0125, -0.0205, "#8f4642", 0.0028);
  add(0.021, 0.001, -0.0062, "#efe7da", 0.0032);
}
/** Two full wings under the nose, found by the tip of it. */
export function walrus(ath: Athlete, body: readonly THREE.SkinnedMesh[], color: string) {
  const head = ath.bones[BI.head]!;
  const tip = noseOf(ath, body);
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
/** A hood, up: round the head and open in front. */
export function hood(ath: Athlete, body: readonly THREE.SkinnedMesh[], color: string) {
  const [head, H] = [ath.bones[BI.head]!, ath.H];
  const tip = noseOf(ath, body);
  const mat = new THREE.MeshStandardMaterial({ color, roughness: 0.95, side: THREE.DoubleSide });
  // It lies close to his head, comes to a soft point behind the crown and falls onto his shoulders.
  const [y, z] = [tip.y + 0.018 * H, tip.z - 0.082 * H];
  const g = new THREE.SphereGeometry(0.113 * H, 36, 24, 0, Math.PI * 2, 0.98, Math.PI - 0.98).rotateX(Math.PI / 2).scale(0.9, 1.12, 1);
  const p = g.getAttribute("position") as THREE.BufferAttribute;
  for (let i = 0; i < p.count; i++) {
    const [px, py, pz] = [p.getX(i), p.getY(i), p.getZ(i)];
    const [up, low, back] = [Math.max(0, py / (0.119 * H)), Math.max(0, -py / (0.119 * H)), Math.max(0, -pz / (0.106 * H))];
    p.setXYZ(i, px * (1 - 0.06 * up * up + 0.22 * low * low), py + 0.02 * H * up * back, pz - 0.012 * H * back - 0.018 * H * up * up - 0.006 * H * low);
  }
  g.computeVertexNormals();
  const shell = new THREE.Mesh(g, mat);
  const rim = new THREE.Mesh(new THREE.TorusGeometry(0.094 * H, 0.0062 * H, 10, 40).scale(0.9, 1.12, 1).translate(0, 0, 0.063 * H), mat);
  const q = rim.geometry.getAttribute("position") as THREE.BufferAttribute;
  for (let i = 0; i < q.count; i++) { const e = q.getY(i) / (0.119 * H); q.setXYZ(i, q.getX(i) * (1 - 0.06 * Math.max(0, e) ** 2 + 0.22 * Math.min(0, e) ** 2), q.getY(i), q.getZ(i) - 0.018 * H * Math.max(0, e) ** 2 - 0.006 * H * Math.max(0, -e)); }
  for (const m of [shell, rim]) (m.position.set(0, y, z), (m.castShadow = true), head.add(m));
}
/** Between two joints: a sleeve of tape from `a` to `b` of the way, `r` thick. */
function wrap(ath: Athlete, from: number, to: number, a: number, b: number, r: number, color: string): THREE.Mesh {
  const [A, B] = [from, to].map((i) => ath.root.worldToLocal(ath.bones[i]!.getWorldPosition(new THREE.Vector3()))) as [THREE.Vector3, THREE.Vector3];
  const d = B.clone().sub(A);
  const m = new THREE.Mesh(new THREE.CylinderGeometry(r * ath.H, r * ath.H, d.length() * (b - a), 24, 1, false), new THREE.MeshStandardMaterial({ color, roughness: 0.9 }));
  m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.clone().normalize());
  m.position.copy(A).addScaledVector(d, (a + b) / 2);
  ath.root.add(m);
  return m;
}
export function wristTape(ath: Athlete, words: boolean, r = 0.0375) {
  const m = wrap(ath, BI.forep, BI.handp, 0.5, 0.98, r, "#f6f4ee");
  if (!words) return;
  const long = (m.geometry as THREE.CylinderGeometry).parameters.height;
  // Five lines in marker, all the way round so that they are seen from anywhere; each breaks off where it likes.
  for (let i = 0; i < 5; i++) for (let k = 0; k < 7; k++) {
    const w = 0.35 + ((i * 7 + k * 5) % 4) * 0.1;
    const line = new THREE.Mesh(new THREE.CylinderGeometry(r * ath.H * 1.02, r * ath.H * 1.02, long * 0.07, 6, 1, true, (k / 7) * Math.PI * 2 + i * 0.4, w), new THREE.MeshStandardMaterial({ color: "#23262e", side: THREE.DoubleSide }));
    line.position.y = long * (0.36 - i * 0.18);
    m.add(line);
  }
}
export function ankleTape(ath: Athlete) {
  wrap(ath, BI.shinp, BI.footp, 0.66, 1.02, 0.041, "#dcbf95");
  for (const a of [0.7, 0.78, 0.86]) wrap(ath, BI.shinp, BI.footp, a, a + 0.012, 0.0418, "#b99a6e");
}
