/**
 * City — what the plain people wear, past the courts' one sweater: sleeves that grow out of the shoulder (the courts set a ball on each),
 * a hem and a fold at the knee, a sole under the shoe, an open jacket on some and a hood with its pocket on others, and for those who
 * walk a bag or a phone. All of it goes into the figure's own draw. Feet as figures.ts has them: +z ahead, +x its right.
 */
import * as THREE from "three";

type V3 = readonly [number, number, number];
interface Arm { elbow: V3; hand: V3 }
export interface Cut { drop: number; lean: number; knee: V3; foot: V3; right: Arm; left?: Arm }
/** A piece: its color ("top" is the shirt and takes its pattern, "legs" the trousers), and the arm (±2) or leg (±1) it moves with. */
export interface Piece { g: THREE.BufferGeometry; c: "top" | "legs" | THREE.Color; limb: number }

const UP = new THREE.Vector3(0, 1, 0);
const tube = (a: THREE.Vector3, b: THREE.Vector3, ra: number, rb: number, seg = 8) => {
  const d = b.clone().sub(a);
  return new THREE.CylinderGeometry(rb, ra, d.length(), seg, 1, true).applyQuaternion(new THREE.Quaternion().setFromUnitVectors(UP, d.clone().normalize())).translate((a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2);
};

/** Is this triangle of the courts' body one of the two balls on the shoulders? */
export function shoulderBall(x: number[], y: number[], z: number[], sh: number, lean: number): boolean {
  return [-1, 1].some((s) => [0, 1, 2].every((i) => Math.hypot(x[i]! - s * 0.9, y[i]! - sh, z[i]! - lean * 0.82) < 0.375));
}

const JACKETS = ["#27324f", "#6b4a32", "#3f5d48", "#4a4f58", "#8c3b2e"];

export function clothes(pose: Cut, n: number, bare: boolean, shorts: boolean, walks: { pack: boolean; phone: boolean; bag?: boolean } | null): Piece[] {
  const out: Piece[] = [];
  const add = (g: THREE.BufferGeometry, c: Piece["c"], limb = 0) => void out.push({ g, c, limb });
  const sh = 4.72 - pose.drop, hipY = 3.05 - pose.drop, L = pose.lean;
  const at = (s: number, q: V3) => new THREE.Vector3(s * q[0], q[1] - pose.drop, q[2] + (q[1] > 4 ? L * 0.5 : 0));
  const jacket = !bare && n % 3 === 1 ? new THREE.Color(JACKETS[n % JACKETS.length]!) : null;
  const hoodie = !bare && !jacket && n % 3 === 2;
  const top = jacket ?? "top";
  // The shoulders: a slope from beside the neck out to the arm, and the sleeve's own rounded head, so the arm grows out of the shirt.
  for (const s of [-1, 1]) {
    const arm = s > 0 ? pose.right : (pose.left ?? pose.right);
    const S = new THREE.Vector3(s * 0.94, sh, L * 0.82), E = at(s, arm.elbow), down = E.clone().sub(S).normalize();
    add(tube(new THREE.Vector3(s * 0.52, sh - 0.07, L * 0.82), S.clone().addScaledVector(down, 0.34), 0.23, jacket ? 0.33 : 0.3), top);
    const cap = new THREE.SphereGeometry(jacket ? 0.33 : 0.305, 8, 3, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 0.35, 1).applyQuaternion(new THREE.Quaternion().setFromUnitVectors(UP, down.clone().negate())).translate(S.x, S.y, S.z);
    add(cap, top, 2 * s);
    if (jacket) {
      // The whole sleeve in the jacket's cloth, with a cuff.
      const H = at(s, arm.hand);
      add(tube(S, E, 0.345, 0.29), jacket, 2 * s);
      const wrist = E.clone().lerp(H, 0.82);
      add(tube(E, wrist, 0.285, 0.23), jacket, 2 * s);
      add(tube(E.clone().lerp(H, 0.74), wrist, 0.26, 0.255, 7), jacket.clone().multiplyScalar(0.65), 2 * s);
    }
  }
  const body = (wide: number, from: number, len: number) => {
    const V = (x: number, y: number) => new THREE.Vector2(x * wide, y);
    const g = new THREE.LatheGeometry([V(0.66, 0.3), V(0.62, 0.8), V(0.85, 1.45), V(0.81, 1.73), V(0.43, 1.93), V(0.27, 2.02)], 14, from, len).scale(1.14, 1, 0.74);
    const p = g.getAttribute("position");
    for (let i = 0; i < p.count; i++) p.setZ(i, p.getZ(i) + (p.getY(i) / 2) * L);
    return g.translate(0, hipY - 0.1, 0);
  };
  if (jacket) {
    // Open down the front, the shirt showing, with a collar.
    add(body(1.06, 0.3, Math.PI * 2 - 0.6), jacket);
    add(new THREE.TorusGeometry(0.34, 0.08, 4, 10, Math.PI * 1.5).rotateZ(-Math.PI * 0.25).rotateX(Math.PI / 2 - 0.15).translate(0, sh + 0.22, L), jacket.clone().multiplyScalar(0.75));
  } else if (hoodie) {
    add(new THREE.SphereGeometry(0.5, 8, 5).scale(1.2, 0.75, 0.55).translate(0, sh + 0.02, L - 0.55), "top");
    add(new THREE.BoxGeometry(0.95, 0.46, 0.1).translate(0, hipY + 0.55, 0.47 + L * 0.3), "top");
    for (const s of [-1, 1]) add(new THREE.BoxGeometry(0.045, 0.5, 0.04).translate(s * 0.13, sh - 0.22, 0.63 + L * 0.7), new THREE.Color("#f1ece0"));
  }
  // Trousers and shoes.
  const sole = new THREE.Color(n % 2 ? "#eee8da" : "#3a3433");
  for (const s of [-1, 1]) {
    const knee = new THREE.Vector3(s * pose.knee[0], pose.knee[1] - pose.drop, pose.knee[2]);
    const foot = new THREE.Vector3(s * pose.foot[0], pose.foot[1] - pose.drop, pose.foot[2]);
    const hip = new THREE.Vector3(s * 0.36, hipY, 0);
    if (!shorts) {
      // The cloth gathers at the knee, and ends over the shoe.
      const down = foot.clone().setY(foot.y + 0.22).sub(knee).normalize();
      add(tube(knee.clone().addScaledVector(hip.clone().sub(knee).normalize(), 0.17), knee, 0.34, 0.355), "legs", s);
      add(tube(knee, knee.clone().addScaledVector(down, 0.14), 0.355, 0.305), "legs", s);
      const end = foot.clone().setY(foot.y + 0.2);
      add(tube(end.clone().addScaledVector(down, -0.26), end, 0.285, 0.31), "legs", s);
    }
    add(new THREE.CylinderGeometry(0.36, 0.37, 0.11, 10).scale(0.98, 1, 1.74).translate(foot.x, foot.y - 0.16, foot.z + 0.22), sole, s);
  }
  if (walks) {
    if (walks?.pack) {
      // A pack on the back.
      add(new THREE.SphereGeometry(0.55, 8, 6).scale(1.05, 1.25, 0.62).translate(0, hipY + 1.05, L * 0.6 - 0.72), new THREE.Color(JACKETS[(n + 2) % JACKETS.length]!));
      for (const s of [-1, 1]) add(new THREE.BoxGeometry(0.12, 1.25, 0.07).translate(s * 0.55, sh - 0.55, 0.62 + L * 0.6), new THREE.Color("#2b2b30"));
    } else if (walks?.phone) {
      // A phone, swinging in the hand.
      const h = at(-1, (pose.left ?? pose.right).hand);
      add(new THREE.BoxGeometry(0.09, 0.5, 0.27).translate(h.x - 0.14, h.y - 0.14, h.z + 0.05), new THREE.Color("#171a22"), -2);
    } else if (walks?.bag) {
      // A paper bag from the shop by its two handles, something green looking out.
      const h = at(1, pose.right.hand), paper = new THREE.Color(n % 2 ? "#cfa873" : "#f1ead9");
      add(new THREE.BoxGeometry(0.34, 0.78, 0.66).translate(h.x + 0.1, h.y - 0.92, h.z), paper, 2);
      for (const z of [-0.17, 0.17]) add(new THREE.BoxGeometry(0.05, 0.42, 0.05).translate(h.x + 0.1, h.y - 0.34, h.z + z), paper.clone().multiplyScalar(0.7), 2);
      add(new THREE.SphereGeometry(0.17, 6, 4).scale(1, 1.3, 1).translate(h.x + 0.1, h.y - 0.5, h.z - 0.05), new THREE.Color("#4f9444"), 2);
    }
  }
  return out;
}
