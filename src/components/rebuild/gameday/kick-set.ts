/**
 * What stands around a kick (KICKING piece E): the net behind the posts, the tee for a kickoff, and the two officials under
 * the uprights who say it with their arms. The posts themselves are the field's. In the stage's own places: x from the middle,
 * z = −(yards from the line).
 */
import * as THREE from "three";

/** "": watching. "good": both arms straight up. "no": arms swung across, low. */
export type Call = "" | "good" | "no";

/** Where the officials stand and the net hangs, from the middle and past the posts (yards). */
export const UNDER = { x: 3.7, y: 0.6 } as const;
export const NET = { y: 10.5, wide: 12, high: 9 } as const;

/** Each arm's angle from hanging down (radians, outward), `t` seconds into the call. Left, right. */
export function arms(call: Call, t: number): [number, number] {
  if (call === "good") {
    const up = Math.min(1, t / 0.25) * Math.PI;
    return [up, up];
  }
  if (call === "no") {
    // (Out and across, again and again.)
    const a = Math.min(1, t / 0.2) * (0.6 + 0.9 * Math.sin(t * 9));
    return [a, a];
  }
  return [0.08, 0.08];
}

export interface KickSet {
  group: THREE.Group;
  say: (call: Call) => void;
  tick: (dt: number) => void;
  dispose: () => void;
}

export function kickSet(o: { kind: "goal" | "tee"; /** The posts' y, or the tee's. */ y: number; x?: number }): KickSet {
  const group = new THREE.Group();
  const kept: { dispose: () => void }[] = [];
  const keep = <T extends { dispose: () => void }>(x: T): T => (kept.push(x), x);
  const paint = (color: number) => keep(new THREE.MeshStandardMaterial({ color, roughness: 0.9 }));
  const mesh = (geo: THREE.BufferGeometry, m: THREE.Material, x = 0, y = 0, z = 0) => {
    const k = new THREE.Mesh(keep(geo), m);
    k.position.set(x, y, z);
    k.castShadow = true;
    return k;
  };
  const officials: [THREE.Group, THREE.Group][] = [];
  if (o.kind === "tee") {
    group.add(mesh(new THREE.CylinderGeometry(0.09, 0.14, 0.12, 14), paint(0xff6a12), (o.x ?? 20) - 20, 0.06, -o.y));
  } else {
    // The net: thin lines, one draw.
    const pts: number[] = [], w = NET.wide / 2, step = 0.6;
    for (let x = -w; x <= w + 1e-6; x += step) pts.push(x, 0, 0, x, NET.high, 0);
    for (let y = 0; y <= NET.high + 1e-6; y += step) pts.push(-w, y, 0, w, y, 0);
    const g = keep(new THREE.BufferGeometry());
    g.setAttribute("position", new THREE.Float32BufferAttribute(pts, 3));
    const net = new THREE.LineSegments(g, keep(new THREE.LineBasicMaterial({ color: 0xdfe4ea, transparent: true, opacity: 0.3, depthWrite: false })));
    net.position.z = -(o.y + NET.y);
    group.add(net);
    for (const s of [-1, 1]) group.add(mesh(new THREE.CylinderGeometry(0.07, 0.07, NET.high, 8), paint(0x8b929c), s * w, NET.high / 2, -(o.y + NET.y)));
    // The two officials, facing the kick.
    const white = paint(0xf1f2f4), black = paint(0x17191e), skin = paint(0x9c6a48);
    for (const s of [-1, 1]) {
      const g = new THREE.Group();
      for (const leg of [-0.16, 0.16]) g.add(mesh(new THREE.CapsuleGeometry(0.12, 0.7, 4, 10), black, leg, 0.47));
      g.add(mesh(new THREE.CapsuleGeometry(0.3, 0.5, 4, 14), white, 0, 1.45));
      // (Front and back: the camera under the posts sees their backs.)
      for (const x of [-0.15, 0.15]) for (const z of [-0.29, 0.29]) g.add(mesh(new THREE.BoxGeometry(0.09, 0.72, 0.03), black, x, 1.45, z));
      g.add(mesh(new THREE.SphereGeometry(0.21, 16, 12), skin, 0, 2.16));
      g.add(mesh(new THREE.SphereGeometry(0.22, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2), white, 0, 2.21));
      const pair = [-1, 1].map((side) => {
        const arm = new THREE.Group();
        arm.position.set(side * 0.38, 1.74, 0);
        arm.add(mesh(new THREE.CapsuleGeometry(0.08, 0.66, 4, 8), white, 0, -0.4));
        arm.add(mesh(new THREE.SphereGeometry(0.09, 10, 8), skin, 0, -0.84));
        g.add(arm);
        return arm;
      }) as [THREE.Group, THREE.Group];
      officials.push(pair);
      g.position.set(s * UNDER.x, 0, -(o.y + UNDER.y));
      group.add(g);
    }
  }
  let [call, t]: [Call, number] = ["", 0];
  const pose = () => {
    const [l, r] = arms(call, t);
    for (const [left, right] of officials) {
      left.rotation.z = -l;
      right.rotation.z = r;
    }
  };
  pose();
  return {
    group,
    say: (c) => void (c !== call && ((call = c), (t = 0))),
    tick: (dt) => ((t += dt), pose()),
    dispose: () => kept.forEach((k) => k.dispose()),
  };
}
