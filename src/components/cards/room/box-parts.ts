/** The Cards 4 hobby box: board folded round its corners, and shrink film that splits, crumples and flies off. */
import * as THREE from "three";

import type { OpeningArt } from "../stage/opening-art";

/**
 * A box of board `t` thick, its bottom middle at the origin. open: a tray (no top); otherwise a lid (no bottom).
 * Material groups: 0 front, 1 back, 2 sides, 3 folds and cut edges, 4 the inside walls, 5 the floor of a tray / the top of a lid.
 */
export function foldedBoard(w: number, h: number, d: number, t: number, open: boolean): THREE.BufferGeometry {
  const pos: number[] = [], nor: number[] = [], uv: number[] = [], groups: number[][] = [[], [], [], [], [], []], r = 0.004, seg = 4;
  type V = [number, number, number];
  const quad = (g: number, a: V, b: V, c: V, e: V, n: V | [V, V, V, V], flat = true) => {
    const i = pos.length / 3; for (const p of [a, b, c, e]) pos.push(...p);
    const ns = Array.isArray(n[0]) ? (n as [V, V, V, V]) : [n as V, n as V, n as V, n as V]; for (const q of ns) nor.push(...q);
    uv.push(...(flat ? [0, 0, 1, 0, 1, 1, 0, 1] : [0, 0, 0, 0, 0, 0, 0, 0])); groups[g]!.push(i, i + 1, i + 2, i, i + 2, i + 3);
  };
  const x = w / 2, z = d / 2, X = x - r, Z = z - r, ix = x - t, iz = z - t;
  quad(0, [-X, 0, z], [X, 0, z], [X, h, z], [-X, h, z], [0, 0, 1]); quad(1, [X, 0, -z], [-X, 0, -z], [-X, h, -z], [X, h, -z], [0, 0, -1]);
  quad(2, [x, 0, Z], [x, 0, -Z], [x, h, -Z], [x, h, Z], [1, 0, 0]); quad(2, [-x, 0, -Z], [-x, 0, Z], [-x, h, Z], [-x, h, -Z], [-1, 0, 0]);
  // the four upright folds
  for (const [cx, cz, a0] of [[X, Z, 0], [-X, Z, 90], [-X, -Z, 180], [X, -Z, 270]] as const) for (let k = 0; k < seg; k += 1) {
    const A = ((a0 + (90 * k) / seg) * Math.PI) / 180, B = ((a0 + (90 * (k + 1)) / seg) * Math.PI) / 180, p = (q: number, y: number): V => [cx + r * Math.cos(q), y, cz + r * Math.sin(q)], n = (q: number): V => [Math.cos(q), 0, Math.sin(q)];
    quad(3, p(B, 0), p(A, 0), p(A, h), p(B, h), [n(B), n(A), n(A), n(B)], false);
  }
  // inside walls, and the cut edge of the board where it's open
  const yi0 = open ? t : 0, yi1 = open ? h : h - t, rim = open ? h : 0, up: V = [0, open ? 1 : -1, 0];
  quad(4, [ix, yi0, iz], [-ix, yi0, iz], [-ix, yi1, iz], [ix, yi1, iz], [0, 0, -1]); quad(4, [-ix, yi0, -iz], [ix, yi0, -iz], [ix, yi1, -iz], [-ix, yi1, -iz], [0, 0, 1]); quad(4, [ix, yi0, -iz], [ix, yi0, iz], [ix, yi1, iz], [ix, yi1, -iz], [-1, 0, 0]); quad(4, [-ix, yi0, iz], [-ix, yi0, -iz], [-ix, yi1, -iz], [-ix, yi1, iz], [1, 0, 0]);
  const strip = (a: V, b: V, c: V, e: V) => (open ? quad(3, a, b, c, e, up, false) : quad(3, e, c, b, a, up, false));
  strip([-x, rim, z], [x, rim, z], [ix, rim, iz], [-ix, rim, iz]); strip([x, rim, -z], [-x, rim, -z], [-ix, rim, -iz], [ix, rim, -iz]); strip([x, rim, z], [x, rim, -z], [ix, rim, -iz], [ix, rim, iz]); strip([-x, rim, -z], [-x, rim, z], [-ix, rim, iz], [-ix, rim, -iz]);
  if (open) quad(5, [-ix, t, iz], [ix, t, iz], [ix, t, -iz], [-ix, t, -iz], [0, 1, 0]);
  else { quad(5, [-x + r / 2, h, z - r / 2], [x - r / 2, h, z - r / 2], [x - r / 2, h, -z + r / 2], [-x + r / 2, h, -z + r / 2], [0, 1, 0]); quad(4, [-ix, h - t, -iz], [ix, h - t, -iz], [ix, h - t, iz], [-ix, h - t, iz], [0, -1, 0]); }
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute("normal", new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  const all: number[] = []; groups.forEach((q, i) => { g.addGroup(all.length, q.length, i); all.push(...q); }); g.setIndex(all);
  return g;
}

/** Clear film in two halves. pose(0) is tight and glossy; towards 1 it splits, balls up and floats away. */
export class BoxFilm {
  readonly group = new THREE.Group();
  readonly left: THREE.Mesh;
  readonly right: THREE.Mesh;
  private mat: THREE.MeshPhysicalMaterial;
  private tex: THREE.Texture;
  private base: Float32Array[] = [];
  private w: number; private h: number;
  private was = -1;
  constructor(art: OpeningArt, env: THREE.Texture | null, w: number, h: number, d: number) {
    this.w = w; this.h = h;
    const t = new THREE.Texture(art.foil); t.flipY = false; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(1, 0.55); t.offset.set(0, 0.2); t.needsUpdate = true; this.tex = t;
    // black under full reflections, added to what's behind: only the light on the film shows, never a grey veil
    this.mat = new THREE.MeshPhysicalMaterial({ color: 0x000000, roughness: 0.08, metalness: 0, clearcoat: 1, clearcoatRoughness: 0.04, normalMap: t, normalScale: new THREE.Vector2(1.1, 1.1), clearcoatNormalMap: t, clearcoatNormalScale: new THREE.Vector2(1.1, 1.1), envMap: env, envMapIntensity: 2.6, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
    const half = (s: 1 | -1) => {
      const g = new THREE.BoxGeometry(w / 2, h, d, 10, 12, 14); g.translate((s * w) / 4, h / 2, 0);
      const p = g.getAttribute("position").array as Float32Array; this.base.push(p.slice());
      const m = new THREE.Mesh(g, this.mat); m.renderOrder = 3; this.group.add(m); return m;
    };
    this.left = half(-1); this.right = half(1);
  }
  pose(k: number, time: number) {
    if (k === this.was) return;
    this.was = k;
    [this.left, this.right].forEach((m, i) => {
      const s = i ? 1 : -1, P = m.geometry.getAttribute("position") as THREE.BufferAttribute, a = P.array as Float32Array, b = this.base[i]!, ball = Math.min(1, k * 1.7), e = ball * ball * (3 - 2 * ball), cx = (s * this.w) / 4, cy = this.h / 2;
      for (let j = 0; j < a.length; j += 3) {
        const x = b[j]!, y = b[j + 1]!, z = b[j + 2]!, n = Math.sin(x * 27 + y * 19 + s) * Math.sin(y * 24 - z * 21) + 0.35 * Math.sin(z * 43 + x * 38 + 2);
        const q = 1 - e * 0.52, f = e * 0.045 * n;
        a[j] = cx + (x - cx) * q + f; a[j + 1] = cy + (y - cy) * q + f * 0.8; a[j + 2] = z * q - f;
      }
      P.needsUpdate = true; m.geometry.computeVertexNormals();
      const u = Math.max(0, k - 0.12) / 0.88, g = u * u;
      m.position.set(s * (u * 0.62), u * 0.42 - g * 0.36, u * 0.16); m.rotation.set(u * 0.7, s * u * 1.1, -s * u * 1.5 + Math.sin(time * 2) * 0.02 * u);
    });
    this.mat.envMapIntensity = 2.6 * (1 - 0.6 * Math.min(1, k * 3)) * (1 - Math.pow(Math.max(0, (k - 0.72) / 0.28), 2));
  }
  dispose() { this.left.geometry.dispose(); this.right.geometry.dispose(); this.mat.dispose(); this.tex.dispose(); }
}
