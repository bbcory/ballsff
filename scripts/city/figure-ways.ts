/**
 * City — what keeps the plain people from being one figure copied: a hand with a shape (a palm, curled fingers, a thumb), weight on one
 * leg with the other foot set out, a head turned or bent the way its way of standing says, and hats that sit on a head instead of being
 * a dome and a plate. figures.ts makes the figure; this shapes what it has made. ?ways=0 leaves them as they were.
 */
import * as THREE from "three";
import type { Way } from "./stances";

export const waysOn = typeof location === "undefined" || !/[?&]ways=0/.test(location.search);

/** The parts of one hand: at `hand`, the fingers running `on`, the thumb out toward `thumb` (both unit, square to each other). */
export function handShape(hand: THREE.Vector3, on: THREE.Vector3, thumb: THREE.Vector3): THREE.BufferGeometry[] {
  const flat = new THREE.Vector3().crossVectors(thumb, on).normalize();
  const turn = new THREE.Matrix4().makeBasis(thumb, on, flat);
  const bit = (w: number, long: number, thick: number, along: number, out: number, curl = 0) => {
    const at = hand.clone().addScaledVector(on, along).addScaledVector(thumb, out).addScaledVector(flat, curl);
    return new THREE.SphereGeometry(1, 7, 5).scale(w, long, thick).applyMatrix4(turn).translate(at.x, at.y, at.z);
  };
  // The palm, the four fingers as one curled piece, the thumb.
  return [bit(0.27, 0.3, 0.22, 0.1, 0), bit(0.22, 0.24, 0.14, 0.34, -0.02, 0.04), bit(0.09, 0.18, 0.09, 0.13, 0.26, 0.03)];
}

const clamp = (v: number) => Math.max(0, Math.min(1, v));

/**
 * Shapes the figure `out` holds from number `from` on (world space, placed by `m`). `way`: how it stands, or null for one who walks or
 * sits (only the hat is touched). `head`: what it wears. `sh`, `hz`: shoulder height and how far the head is forward, in its own feet.
 */
export function settle(out: { p: { a: Float64Array; length: number }; n: { a: Float64Array } }, from: number, m: THREE.Matrix4, way: Way | null, head: string, sh: number, hz: number): void {
  const inv = m.clone().invert();
  const own = new THREE.Matrix3().getNormalMatrix(inv), back = new THREE.Matrix3().getNormalMatrix(m);
  const p = new THREE.Vector3(), n = new THREE.Vector3();
  // (The same at every visit, and another for the one beside: by where they stand.)
  const dice = (k: number) => {
    const s = Math.sin(m.elements[12]! * 12.9898 + m.elements[14]! * 78.233 + k) * 43758.5453;
    return s - Math.floor(s);
  };
  const hy = sh + 1.02;
  const on = way?.on ?? 0;
  const free = way?.free ?? [0, 0, 0];
  const turned = way?.head ?? [0, 0, 0];
  const yaw = way ? -turned[2] * 0.9 + (dice(1) - 0.5) * 0.7 : 0;
  const nod = way ? turned[0] * 0.6 : 0;
  const roll = way ? turned[1] * 0.7 + (dice(2) - 0.5) * 0.14 : 0;
  const tip = (dice(3) - 0.5) * 0.34;
  const hat = head === "sun" || head === "cap" || head === "back" || head === "beanie";
  const about = new THREE.Vector3(0, sh + 0.45, hz), crown = new THREE.Vector3(0, hy, hz);
  const e = new THREE.Euler(0, 0, 0, "YXZ"), q = new THREE.Quaternion();
  const spin = (c: THREE.Vector3, x: number, y: number, z: number) => {
    q.setFromEuler(e.set(x, y, z));
    p.sub(c).applyQuaternion(q).add(c);
    n.applyQuaternion(q);
  };
  for (let i = from; i < out.p.length; i += 3) {
    p.set(out.p.a[i]!, out.p.a[i + 1]!, out.p.a[i + 2]!).applyMatrix4(inv);
    n.set(out.n.a[i]!, out.n.a[i + 1]!, out.n.a[i + 2]!).applyMatrix3(own).normalize();
    // Shoulders that slope from the neck, not two balls set on: the higher a point out there, the more it is brought down.
    const wide = Math.abs(p.x), floor = sh - 0.14;
    if (wide > 0.5 && wide < 1.6 && p.y > floor && p.y < sh + 0.5) p.y = floor + (p.y - floor) * (1 - 0.72 * clamp((wide - 0.5) / 0.45));
    const above = p.y > sh + 0.35 && (Math.abs(p.x) < 0.8 || p.y > sh + 0.75);
    if (hat && above && p.y > hy + 0.18) {
      const r = Math.hypot(p.x, p.z - hz);
      if (head === "sun" && r > 0.7) p.y += -0.34 * (r - 0.66) ** 2 * (p.z > hz ? 0.15 : 1) + 0.07 * Math.sin(3 * Math.atan2(p.x, p.z - hz) + 6 * dice(4)) * (r - 0.7);
      if (head === "beanie" && p.y > hy + 0.55) p.z -= (p.y - hy - 0.55) * 0.22;
      if (head === "sun") p.y += 0.12;
      // Worn pushed to one side, or back.
      spin(crown, -Math.abs(tip) * 0.6, 0, tip);
    }
    if (way && above) {
      const w = clamp((p.y - sh - 0.35) / 0.2);
      spin(about, nod * w, yaw * w, roll * w);
    }
    if (on) {
      // Weight on one leg: the hips over it, the other foot out and forward with its knee eased.
      const up = p.y <= 3 ? clamp(p.y / 3) : 1 - 0.55 * clamp((p.y - 3) / 2);
      if (p.y < 3 && Math.abs(p.x) < 0.8 && p.x * on > 0) {
        const low = clamp(1 - p.y / 3);
        // (The foot turned out, about its own middle.)
        if (p.y < 0.5) {
          const [x, z, a] = [p.x - on * 0.44, p.z - 0.15, on * (0.25 + free[2] * 0.6)];
          [p.x, p.z] = [on * 0.44 + x * Math.cos(a) + z * Math.sin(a), 0.15 - x * Math.sin(a) + z * Math.cos(a)];
        }
        p.x += on * (0.24 + free[0] * 1.5) * low;
        p.z += (0.3 + free[1] * 3.5) * low + 0.13 * Math.sin(Math.PI * clamp(p.y / 3));
      }
      p.x -= on * 0.2 * up;
    }
    p.applyMatrix4(m);
    n.applyMatrix3(back).normalize();
    (out.p.a[i] = p.x), (out.p.a[i + 1] = p.y), (out.p.a[i + 2] = p.z);
    (out.n.a[i] = n.x), (out.n.a[i + 1] = n.y), (out.n.a[i + 2] = n.z);
  }
}
