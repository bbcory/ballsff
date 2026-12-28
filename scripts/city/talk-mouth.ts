/**
 * City · a mouth that opens and shuts with what somebody says: a dark half moon with the upper teeth in it, laid on the face where the lips
 * are, bent round it, pulled open from the top down. Shut, it isn't drawn: the face has its own lips. One draw while it is open.
 */
import * as THREE from "three";
import { type Athlete, BI } from "@/components/rebuild/athlete/athlete";
import { faceAt, noseOf } from "./extras";

/** How far open (0 to 1) and how wide, `t` seconds into talking: open, half, shut, a beat of rest between words. Pure; `own`: nobody talks like another. */
export function shapeAt(t: number, own: number): { open: number; wide: number } {
  // (A syllable is about a sixth of a second; every so often a word ends.)
  const n = Math.floor(t * 6.2), u = t * 6.2 - n;
  const h = (k: number) => ((Math.imul(n * 7 + k + own * 31, 2246822519) >>> 21) & 1023) / 1023;
  if (h(3) < 0.2) return { open: 0, wide: 1 };
  const big = h(1) < 0.45 ? 0.45 : 1;
  return { open: big * Math.sin(Math.PI * u) ** 0.7, wide: h(2) < 0.35 ? 0.62 : 1 };
}

export function mouth(ath: Athlete, body: readonly THREE.SkinnedMesh[], /** Where it stands when nothing is said (somebody who grins). */ rest = 0): { set(open: number, wide: number): void; gone(): void } {
  ath.root.updateMatrixWorld(true);
  const [head, H] = [ath.bones[BI.head]!, ath.H];
  const tip = noseOf(ath, body);
  const y0 = tip.y - 0.0235 * H;
  const [mid, side] = [Math.max(faceAt(ath, body, 0, y0), faceAt(ath, body, 0, y0 - 0.012 * H)), faceAt(ath, body, 0.02 * H, y0 - 0.004 * H)];
  const bend = Math.max(0, mid - side) / (0.02 * H) ** 2;
  const [pos, col, ix] = [[] as number[], [] as number[], [] as number[]];
  const c = new THREE.Color();
  const add = (w: number, top: number, low: number, color: string, out: number) => {
    const [n, at] = [20, pos.length / 3];
    c.set(color);
    for (let i = 0; i <= n; i++) {
      const u = (i / n) * 2 - 1, x = u * w * H;
      const [a, b] = [(top + 0.004 * u * u) * H, (top + 0.004 * u * u - (top - low) * Math.sqrt(Math.max(0, 1 - u * u))) * H];
      for (const y of [a, (a + b) / 2, b]) (pos.push(x, y, mid - bend * x * x + (out - 0.1 * Math.max(0, -y / H)) * H), col.push(c.r, c.g, c.b));
      if (i < n) for (const j of [0, 1]) { const k = at + i * 3 + j; ix.push(k, k + 1, k + 3, k + 3, k + 1, k + 4); }
    }
  };
  add(0.021, 0.0015, -0.0215, "#4a1a1c", 0.0024);
  add(0.012, -0.0125, -0.0205, "#8f4642", 0.003);
  add(0.0185, 0.001, -0.0058, "#efe7da", 0.0034);
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("color", new THREE.Float32BufferAttribute(col, 3));
  g.setIndex(ix);
  g.computeVertexNormals();
  const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.6, side: THREE.DoubleSide });
  const mesh = new THREE.Mesh(g, mat);
  mesh.position.y = y0;
  // (Left out when what is on the head is made one piece: full.ts.)
  mesh.userData["moves"] = true;
  head.add(mesh);
  const set = (open: number, wide: number) => {
    const k = Math.max(rest, open);
    mesh.visible = k > 0.08;
    mesh.scale.set(0.35 * wide + 0.65 * wide * Math.min(1, k * 1.6), Math.max(0.05, k), 1);
  };
  set(0, 1);
  return { set, gone: () => (mesh.removeFromParent(), g.dispose(), mat.dispose()) };
}
