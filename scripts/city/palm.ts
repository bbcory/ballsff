/**
 * City · THE palm, for every street: a round ringed trunk, and a head of folded leaves the wind moves, the light
 * coming through them. (Coral Street's own copy stands in corner-scene.ts.)
 */
import * as THREE from "three";
import type { Faces, Twin, UV, V3 } from "./corner-kit";

/** A palm's trunk: round, tapering, its rings drawn on as thin darker bands. (The two numbers a stump used to roll are still rolled, so
 *  that everything made after a palm comes out as before.) */
export function palmTrunk(T: Twin, rnd: () => number, at2: (k: number) => V3, h: number, near: boolean,
  /** Coral's (they stand in the middle of the picture): a stouter foot, a thinner top, bark rings one can see; no more triangles. */
  barked = false): void {
  const up = new THREE.Vector3(0, 1, 0);
  const [light, dark, ring] = [new THREE.Color("#a58a66"), new THREE.Color("#977c59"), new THREE.Color("#6f573d")];
  const sides = near ? 9 : 4;
  const piece = (a: THREE.Vector3, b: THREE.Vector3, r0: number, r1: number, c: THREE.Color) => {
    const d = b.clone().sub(a);
    const turn = new THREE.Quaternion().setFromUnitVectors(up, d.clone().normalize());
    T.add(new THREE.CylinderGeometry(r1, r0, d.length(), sides, 1, true), c, new THREE.Matrix4().compose(a.clone().add(b).multiplyScalar(0.5), turn, new THREE.Vector3(1, 1, 1)));
  };
  const was = Math.round(h / (near ? 1.5 : 3.5));
  const rings = barked && near ? Math.round(h / 1.9) : was;
  // (Stout at the foot, thin under the crown: two thirds is gone by the top.)
  const wide = (k: number) => (barked ? 0.74 - Math.pow(k, 0.7) * 0.48 : 0.56 - k * 0.36);
  for (let i = 0; i < rings; i++) {
    const [a, b] = [new THREE.Vector3(...at2(i / rings)), new THREE.Vector3(...at2((i + 1) / rings))];
    const [r0, r1] = [wide(i / rings), wide((i + 1) / rings)];
    piece(a, b, r0, r1, i % 2 ? light : dark);
    if (near) piece(b.clone().lerp(a, barked ? 0.22 : 0.09), b, r1 * (barked ? 1.2 : 1.07), r1 * (barked ? 1.06 : 1.07), ring);
  }
  // (As many throws of the dice as ever, whatever the rings: everything made after comes out as before.)
  for (let j = 0; near && j < was * 10; j++) rnd();
}

export function growPalm(T: Twin, C: Faces, frond: UV, rnd: () => number, x: number, z: number, h: number, lean: [number, number]): void {
  const up = new THREE.Vector3(0, 1, 0);
  const col = (s: string) => new THREE.Color(s);
  const c3 = (r: number, g: number, b: number) => new THREE.Color(r, g, b);
  const TAU = Math.PI * 2;
  const sub = (uv: UV, u0: number, u1: number, v0 = 0, v1 = 1): UV => [uv[0] + (uv[2] - uv[0]) * u0, uv[1] + (uv[3] - uv[1]) * v0, uv[0] + (uv[2] - uv[0]) * u1, uv[1] + (uv[3] - uv[1]) * v1];
  const bar = (a: V3, b: V3, r: number, c: THREE.Color, r2 = r, _glow?: undefined, sides = 6) => {
    const [va, vb] = [new THREE.Vector3(...a), new THREE.Vector3(...b)];
    const d = vb.clone().sub(va);
    T.add(new THREE.CylinderGeometry(r2, r, d.length(), sides), c, new THREE.Matrix4().compose(va.clone().add(vb).multiplyScalar(0.5), new THREE.Quaternion().setFromUnitVectors(up, d.clone().normalize()), new THREE.Vector3(1, 1, 1)));
  };
  const ball = (px: number, py: number, pz: number, r: number, c: THREE.Color, _more: object = {}, fine = 1) => T.add(new THREE.IcosahedronGeometry(r, fine), c, new THREE.Matrix4().makeTranslation(px, py, pz));
  const K = { frond };
    const top: V3 = [x + lean[0], h, z + lean[1]];
    const at2 = (k: number): V3 => [x + lean[0] * k * k, 0.4 + (h - 0.4) * k, z + lean[1] * k * k];
    // (One you never come near is drawn with a third of it.)
    const near = z > -170 && Math.abs(x) < 30;
    palmTrunk(T, rnd, at2, h, near);
    bar([x, 0.3, z], at2(0.05), 0.92, col("#8d7054"), 0.56, undefined, near ? 6 : 4);
    ball(top[0], top[1] - 0.3, top[2], 0.85, col("#6a7a32"), {}, 0);
    for (let j = 0; near && j < 4; j++) ball(top[0] + Math.cos(j * 1.7) * 0.75, top[1] - 1.1 - (j % 2) * 0.3, top[2] + Math.sin(j * 1.7) * 0.75, 0.44, col(j % 2 ? "#8a6a2c" : "#a88a34"));
    const n = near ? 15 : 10;
    for (let i = 0; i < n; i++) {
      const an = (i / n) * TAU + rnd() * 0.4;
      // (Young ones stand up and are pale; old ones hang, and the oldest are straw.)
      const age = i % 5 === 4 ? 2 : i % 3 === 0 ? 0 : 1;
      const len = (age === 0 ? 8.5 : 10.5) + rnd() * 3.5;
      const dir = new THREE.Vector3(Math.cos(an), 0, Math.sin(an));
      const side = new THREE.Vector3().crossVectors(dir, up).normalize();
      const rise = age === 0 ? 1.05 + rnd() * 0.3 : age === 1 ? 0.55 + rnd() * 0.45 : 0.05;
      const sp = (s: number) => new THREE.Vector3(top[0], top[1], top[2]).addScaledVector(dir, len * s * 0.9).add(new THREE.Vector3(0, (s * rise - s * s * 1.45) * len * 0.62, 0));
      const tint = age === 2 ? c3(2.1, 1.25, 0.55) : age === 0 ? c3(1.9 + rnd() * 0.4, 1.75 + rnd() * 0.3, 0.75) : c3(0.95 + rnd() * 0.45, 1.05 + rnd() * 0.35, 0.65 + rnd() * 0.3);
      const parts = near ? 4 : 2;
      for (let k = 0; k < parts; k++) {
        const [p, q] = [sp(k / parts), sp((k + 1) / parts)];
        const sway: [number, number] = [0.11 * k, 0.11 * (k + 1)];
        // (Folded along its spine like a roof: one half takes the light, the other shines through.)
        for (const s of [-1, 1]) {
          const wing = side.clone().multiplyScalar(s * 2.35).add(new THREE.Vector3(0, -1.0, 0));
          const half = sub(K.frond, k / parts, (k + 1) / parts, s < 0 ? 0 : 0.5, s < 0 ? 0.5 : 1);
          const spine: [V3, V3] = [[p.x, p.y, p.z], [q.x, q.y, q.z]];
          const edge: [V3, V3] = [[p.x + wing.x, p.y + wing.y, p.z + wing.z], [q.x + wing.x, q.y + wing.y, q.z + wing.z]];
          const t = s < 0 ? tint : tint.clone().multiply(c3(1.35, 1.3, 0.8));
          if (s < 0) C.quad(edge[0], edge[1], spine[1], spine[0], half, { tint: t, cell: 99, sway });
          else C.quad(spine[0], spine[1], edge[1], edge[0], half, { tint: t, cell: 99, sway });
        }
      }
    }
}
