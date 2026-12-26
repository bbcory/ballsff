/**
 * City — the sixteen standing figures, each exactly as people.ts says, in the courts' own shapes, with four more heads (bald, a bun, a
 * tail, long hair). All of them are one shape and one draw, colored by its corners and lit by the scene's own lights. For pictures.
 */
import * as THREE from "three";
import { POSES, shape } from "virtual:crowd";
import type { PeopleLight } from "@/components/park/courts/people";
import type { FigureLook, FigurePose } from "./people";

/** Where somebody stands: feet, and which way he looks (0 = toward +z). */
export interface Spot {
  look: FigureLook;
  x: number;
  y?: number;
  z: number;
  turn: number;
  /** Another pose than the look's own. */
  pose?: FigurePose;
}
/** Two poses the courts don't have. The legs are straight here; `one` makes the step. */
const STEPS: Record<string, (typeof POSES)[string]> = {
  walk: { drop: 0, knee: [0.4, 1.62, 0.04], foot: [0.42, 0.2, 0], lean: 0.14, right: { elbow: [1.08, 3.72, 0.42], hand: [0.86, 3.2, 1.05], raise: 1 }, left: { elbow: [1.1, 3.72, -0.5], hand: [1.02, 2.86, -0.62], raise: 1 } },
  carry: { drop: 0, knee: [0.4, 1.62, 0.04], foot: [0.42, 0.2, 0], lean: -0.06, right: { elbow: [1.08, 3.66, 0.3], hand: [0.5, 3.42, 1.1], raise: 1 } },
};
const DARK = "#17131c";
function one(l: FigureLook, as: FigurePose, night: boolean, m: THREE.Matrix4, out: { p: number[]; n: number[]; c: number[] }) {
  const steps = as in STEPS;
  const pose = STEPS[as] ?? POSES[as]!;
  const head = (night && l.night.head) || l.head;
  const known = !["bald", "bun", "tail", "long"].includes(head);
  const bare = !!l.bare && !night;
  const g = shape(pose, known ? head : "short", true, bare || !!l.shorts);
  const [P, N, K, A] = ["position", "normal", "aPart", "aArm"].map((k) => g.getAttribute(k) as THREE.BufferAttribute) as [THREE.BufferAttribute, THREE.BufferAttribute, THREE.BufferAttribute, THREE.BufferAttribute];
  const sh = 4.72 - pose.drop;
  const [hy, hz] = [sh + 1.02, pose.lean + 0.06];
  const second = (night && l.night.second) || l.second;
  const paint = [night ? l.night.shirt : l.shirt, l.skin, l.hair, l.legs, l.shoes, DARK, "#f6efe6", second].map((c) => new THREE.Color(c));
  // A child's head is big for the rest.
  const big = 1 + Math.max(0, 0.9 - l.size) * 0.75;
  const ST = 0.24;
  const v = new THREE.Vector3();
  const nm = new THREE.Matrix3().getNormalMatrix(m);
  const put = (x: number, y: number, z: number, nx: number, ny: number, nz: number, part: number, leg = false) => {
    if (leg && steps) {
      // One leg swings ahead from the hip, the other is behind with its heel coming up.
      const ahead = x < 0;
      const spin = (cy: number, cz: number, a: number) => {
        const [c, k] = [Math.cos(a), Math.sin(a)];
        [y, z] = [cy + (y - cy) * c + (z - cz) * k, cz - (y - cy) * k + (z - cz) * c];
        [ny, nz] = [ny * c + nz * k, nz * c - ny * k];
      };
      if (y < 1.62) spin(1.62, 0.04, ahead ? -0.06 : -0.62);
      spin(3.05, 0, ahead ? 0.46 : -0.3);
    }

    if (y > sh + 0.45) [x, y, z] = [x * big, sh + 0.45 + (y - sh - 0.45) * big, hz + (z - hz) * big];
    if (steps) y -= ST;
    v.set(x, y, z).applyMatrix4(m);
    out.p.push(v.x, v.y, v.z);
    v.set(nx, ny, nz).applyMatrix3(nm).normalize();
    out.n.push(v.x, v.y, v.z);
    const c = paint[part]!;
    out.c.push(c.r, c.g, c.b);
  };
  for (let t = 0; t < P.count; t += 3) {
    let part = K.getX(t);
    const xs = [0, 1, 2].map((i) => P.getX(t + i));
    const y = P.getY(t);
    // (Nobody here wears dark glasses: the bar across both eyes stays off. Its short ends are the only narrow ones that far out.)
    if (part === 5 && A.getX(t) === 0 && y > hy - 0.12 && xs.some((x) => Math.abs(x) > 0.42)) continue;
    if (head === "bald" && part === 2) continue;
    // (The strip of a shirt under an open top looks like a tie this near.)
    if (part === 7 && y < sh + 0.3) continue;
    // A straight mouth and brows drawn together: only on whoever isn't in the mood. The others' brows lean the other way, their mouth curves.
    const kind = !l.stern && part === 5 && A.getX(t) === 0;
    if (kind && y < hy - 0.2) continue;
    const brow = kind && y > hy + 0.14;
    // (Under a hat they would come through it.)
    if (part === 5 && A.getX(t) === 0 && y > hy + 0.14 && ["cap", "back", "sun", "beanie"].includes(head)) continue;
    if (part === 1 && A.getX(t) !== 0 && !bare) {
      // A long sleeve, down to his hand.
      const s = Math.sign(A.getX(t));
      const h = (s > 0 ? pose.right : (pose.left ?? pose.right)).hand;
      const [hx, hh, hd] = [s * h[0], h[1] - pose.drop, h[2] + (h[1] > 4 ? pose.lean * 0.5 : 0)];
      const mid = [0, 1, 2].reduce((d, i) => d + Math.hypot(P.getX(t + i) - hx, P.getY(t + i) - hh, P.getZ(t + i) - hd) / 3, 0);
      if (mid > 0.3) part = 0;
    }
    if (part === 1 && A.getX(t) === 0 && !l.shorts && y < sh) part = 3;
    for (let i = 0; i < 3; i++) {
      const j = brow ? t + 2 - i : t + i;
      put(P.getX(j), brow ? 2 * (hy + 0.25) - P.getY(j) : P.getY(j), P.getZ(j), N.getX(j), brow ? -N.getY(j) : N.getY(j), N.getZ(j), part, A.getX(t) === 0 && y < 3.6 && part !== 0);
    }
  }
  g.dispose();
  const add = (b0: THREE.BufferGeometry, part = 2, leg = false) => {
    const b = b0.index ? b0.toNonIndexed() : b0;
    const [p, n] = [b.getAttribute("position"), b.getAttribute("normal")];
    for (let i = 0; i < p.count; i++) put(p.getX(i), p.getY(i), p.getZ(i), n.getX(i), n.getY(i), n.getZ(i), part, leg);
  };
  const ball = (r: number, x: number, y: number, z: number, s: [number, number, number] = [1, 1, 1]) => add(new THREE.SphereGeometry(r, 12, 9).scale(...s).translate(x, y, z));
  // A glint in each eye, the same for everybody. (No whites of the eyes and no white mouths: on a dark face they make a caricature.)
  for (const s of [-1, 1]) add(new THREE.CircleGeometry(0.03, 8).translate(s * 0.23 + 0.025, hy + 0.065, hz + 0.6), 6);
  // Hems: a clean edge where cloth ends on skin, and round the waist.
  const hem = (a: THREE.Vector3, b: THREE.Vector3, at: number, r: number, long: number, part: number) => {
    const d = b.clone().sub(a);
    add(new THREE.CylinderGeometry(r, r, long, 16).applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.clone().normalize())).translate(a.x + d.x * at, a.y + d.y * at, a.z + d.z * at), part, part === 3);
  };
  const hip = 3.05 - pose.drop;
  add(new THREE.CylinderGeometry(0.72, 0.74, 0.34, 20).scale(1.12, 1, 0.8).translate(0, hip + 0.08, 0), 0);
  for (const s of [-1, 1]) {
    if (l.shorts) hem(new THREE.Vector3(s * 0.36, hip, 0), new THREE.Vector3(s * pose.knee[0], pose.knee[1] - pose.drop, pose.knee[2]), 1.08, 0.37, 0.42, 3);
    if (!bare) continue;
    const e = (s > 0 ? pose.right : (pose.left ?? pose.right)).elbow;
    const vest = head === "big" || head === "back";
    hem(new THREE.Vector3(s * 0.94, sh, pose.lean * 0.82), new THREE.Vector3(s * e[0], e[1] - pose.drop, e[2] + (e[1] > 4 ? pose.lean * 0.5 : 0)), vest ? 0.28 : 0.92, vest ? 0.385 : 0.33, vest ? 0.3 : 0.4, 0);
  }
  if (as === "carry") add(new THREE.BoxGeometry(1.0, 0.85, 0.7).translate(0, 3.72, 1.22), 7);
  if (!l.stern) add(new THREE.TorusGeometry(0.15, 0.024, 6, 12, Math.PI * 0.8).rotateZ(Math.PI * 1.1).rotateX(0.2).translate(0, hy - 0.2, hz + 0.56), 5);
  // (The crown of the courts' sun hat is lower than a head.)
  if (head === "sun") add(new THREE.SphereGeometry(0.7, 16, 10, 0, Math.PI * 2, 0, Math.PI * 0.42).scale(1, 1.08, 1).translate(0, hy + 0.1, hz - 0.02), 7);
  if (head === "bun") (ball(0.3, 0, hy + 0.66, hz - 0.42), ball(0.64, 0, hy + 0.05, hz - 0.12, [1, 1, 0.98]));
  else if (head === "tail") {
    ball(0.64, 0, hy + 0.05, hz - 0.12);
    ball(0.2, 0, hy + 0.32, hz - 0.74);
    ball(0.24, 0, hy - 0.08, hz - 0.9, [0.9, 1.7, 0.8]);
    ball(0.15, 0, hy - 0.5, hz - 0.88, [0.9, 1.7, 0.8]);
  } else if (head === "long") {
    ball(0.66, 0, hy + 0.04, hz - 0.12);
    ball(0.6, 0, hy - 0.45, hz - 0.3, [1.08, 1.35, 0.62]);
    for (const s of [-1, 1]) ball(0.22, s * 0.56, hy - 0.38, hz + 0.02, [0.8, 2.3, 1.1]);
  } else if (head === "bald" && l.age > 60) for (const s of [-1, 1]) ball(0.3, s * 0.42, hy - 0.02, hz - 0.3, [0.75, 0.8, 1]);
}
/** The courts' cloth (courts/people.ts), for figures colored by their corners. */
const lit = (l: PeopleLight) => new THREE.ShaderMaterial({
  vertexColors: true,
  uniforms: {
    key: { value: l.key }, keyC: { value: l.keyC }, reach: { value: l.reach }, shade: { value: l.shade }, rim: { value: l.rim }, haze: { value: l.haze }, thick: { value: l.thick },
    fade: { value: new THREE.Vector2(...(l.fade ?? [13, 40])) }, mid: { value: new THREE.Vector3(...(l.mid ?? [0, 47, 60])) },
  },
  vertexShader: `
  uniform vec4 key; uniform float reach;
  varying vec3 vC; varying vec3 vN; varying vec3 vL; varying vec3 vW; varying float vK;
  void main() {
    vec4 w = modelMatrix * vec4(position, 1.0);
    vW = w.xyz;
    vN = normalize(mat3(modelMatrix) * normal);
    vec3 to = key.xyz - w.xyz * key.w;
    vL = normalize(to);
    vK = key.w > 0.5 ? 1.0 / (1.0 + dot(to, to) / (reach * reach)) : 1.0;
    vC = color;
    gl_Position = projectionMatrix * viewMatrix * w;
  }`,
  fragmentShader: `
  uniform vec2 fade; uniform vec3 mid; uniform vec3 keyC; uniform vec3 shade; uniform vec3 rim; uniform vec3 haze; uniform float thick;
  varying vec3 vC; varying vec3 vN; varying vec3 vL; varying vec3 vW; varying float vK;
  void main() {
    float near = distance(cameraPosition, vW);
    if (near < fade.x) discard;
    vec3 n = normalize(vN);
    vec3 v = normalize(cameraPosition - vW);
    vec3 c = vC * (shade + keyC * smoothstep(-0.4, 0.7, dot(n, vL)) * vK);
    c += rim * pow(1.0 - abs(dot(n, v)), 2.4) * smoothstep(-0.3, 0.5, n.y) * 0.6;
    c = mix(c, haze, 1.0 - exp(-max(length(vW.xz - mid.xy) - mid.z, 0.0) * thick));
    c *= 0.35 + 0.65 * smoothstep(fade.x, fade.y, near);
    gl_FragColor = vec4(c, 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }`,
});
/**
 * All of them, one draw. The same shape as the courts' `People`, so it drops into its place. With a `light`
 * they are painted as the courts paint theirs (one lamp or the sun: one group for each lamp); with null the scene's own lights do it. They stand still: it is for pictures. (The page's vite needs the plugin of crowd-plugin.ts.)
 */
export class CityFigures {
  readonly group = new THREE.Group();
  constructor(list: readonly Spot[], light: PeopleLight | null, keep: <T extends { dispose(): void }>(o: T) => T, night: boolean) {
    const out = { p: [] as number[], n: [] as number[], c: [] as number[] };
    const up = new THREE.Vector3(0, 1, 0);
    for (const s of list) {
      const [h, w] = [s.look.size, s.look.size * s.look.wide];
      one(s.look, s.pose ?? s.look.pose, night, new THREE.Matrix4().compose(new THREE.Vector3(s.x, s.y ?? 0, s.z), new THREE.Quaternion().setFromAxisAngle(up, s.turn), new THREE.Vector3(w, h, w)), out);
    }
    const g = keep(new THREE.BufferGeometry());
    g.setAttribute("position", new THREE.Float32BufferAttribute(out.p, 3));
    g.setAttribute("normal", new THREE.Float32BufferAttribute(out.n, 3));
    g.setAttribute("color", new THREE.Float32BufferAttribute(out.c, 3));
    const mesh = new THREE.Mesh(g, keep(light ? lit(light) : new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.92 })));
    mesh.castShadow = mesh.receiveShadow = true;
    this.group.add(mesh);
  }
  tick(_t: number, _loud: number, _hush: number) {}
}
