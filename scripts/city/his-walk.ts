// YOUR PLACE walked in: what blocks, the door, the camera's cut through the walls, and what a tap on a thing finds. The room itself (walls,
// furniture, what is on it, what each thing says) is his-room.ts's buildPlace; here its middle is put DEEP behind the doorway, which is (0, 0).
import * as THREE from "three";
import type { Place } from "./his-room";
import { BODY, type Ground } from "./walk-map";

/** Half the room across and half of it deep (his-room.ts). */
export const WIDE = 8.25, DEEP = 7;
export const HOME_IN: [number, number, number] = [0, -1.4, Math.PI];

/** The room's walls and furniture as a ground to walk on, from the doorway. */
export const groundOf = (p: Pick<Place, "bounds" | "boxes">): Ground => ({
  // (The room says where his MIDDLE may be; a ground is its walls, half a body further out. The doorway is as in DRIP SHOP.)
  bounds: { x0: p.bounds.x0 - BODY, x1: p.bounds.x1 + BODY, z0: p.bounds.z0 - DEEP - BODY, z1: 1.2 },
  boxes: [
    ...p.boxes.map((b) => ({ name: "furniture", x0: b.x0, x1: b.x1, z0: b.z0 - DEEP, z1: b.z1 - DEEP })),
    { name: "the front wall", x0: p.bounds.x0 - BODY, x1: -3, z0: 0, z1: 1.2 },
    { name: "the front wall", x0: 3, x1: p.bounds.x1 + BODY, z0: 0, z1: 1.2 },
  ],
  posts: [],
});

/**
 * The thing a tap's ray points at, in the room's own feet. A spot is where one stands to look (x, z) and how high the thing is (y): the
 * thing is the few feet from there to the wall, so the ray is measured against that stretch.
 */
export function tappedSpot<S extends { x: number; y: number; z: number }>(ray: THREE.Ray, spots: readonly S[]): S | null {
  let best: S | null = null, near = 1.2;
  const a = new THREE.Vector3(), b = new THREE.Vector3();
  for (const s of spots) {
    a.set(s.x, s.y, s.z);
    // (Out toward whichever wall is nearer.)
    if (WIDE - Math.abs(s.x) < DEEP - Math.abs(s.z)) b.set(s.x + Math.sign(s.x) * 2.6, s.y, s.z);
    else b.set(s.x, s.y, s.z + Math.sign(s.z) * 2.6);
    const far = Math.sqrt(ray.distanceSqToSegment(a, b));
    if (far < near) [best, near] = [s, far];
  }
  return best;
}

export interface Home {
  group: THREE.Group;
  /** The same room counted from the doorway, as his steps are: whoever comes stands in here. */
  inner: THREE.Group;
  ground: Ground;
  /** The camera swung this far round (radians): the walls between it and the room are cut away. */
  cut(swing: number): void;
  tap(ray: THREE.Ray): { says: [string, string] } | null;
  /** The camera is in the room itself (a scene): no wall is cut. */
  whole(): void;
  /** Somebody or something more that stands there now, or nothing. */
  holds(boxes: readonly { name: string; x0: number; x1: number; z0: number; z1: number }[]): void;
}
export async function buildHome(night: boolean, at: readonly [number, number, number]): Promise<Home> {
  const { buildPlace, latestPlace } = await import("./his-room");
  const place = buildPlace(await latestPlace(), night), group = place.group;
  group.position.set(at[0], at[1], at[2] - DEEP);
  // (Two cuts, always two, so the paint is worked out once: the doorway's wall, and the side wall the camera has swung past.)
  const front = new THREE.Plane(new THREE.Vector3(0, 0, -1), at[2] - 0.75), side = new THREE.Plane(new THREE.Vector3(1, 0, 0), 1e6);
  group.traverse((o) => {
    for (const m of [(o as THREE.Mesh).material].flat()) if (m) m.clippingPlanes = [front, side];
  });
  // Behind the doorway's wall, where the camera stands once that wall is cut away: the floor, the walls and the ceiling carry on, so
  // no empty picture shows past the room's edge.
  for (const [w, h, d, x, y, color] of [
    // (The floor in boards, as inside.)
    ...Array.from({ length: 22 }, (_, i) => [(2 * WIDE) / 22 - 0.04, 0.2, 14, -WIDE + ((i + 0.5) * 2 * WIDE) / 22, -0.11, ["#9a6434", "#8a5a30", "#a46d3a"][i % 3]!] as const),
    [2 * WIDE, 0.2, 14, 0, 9.11, "#c9bfaa"],
    [0.4, 9, 14, -WIDE - 0.2, 4.5, "#4c7a8f"],
    [0.4, 9, 14, WIDE + 0.2, 4.5, "#4c7a8f"],
  ] as const) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshBasicMaterial({ color }));
    m.position.set(x, y, DEEP + 6.25);
    group.add(m);
  }
  const ground = groundOf(place), own = [...ground.boxes];
  const inner = new THREE.Group();
  inner.position.z = DEEP;
  group.add(inner);
  group.updateMatrixWorld(true);
  return {
    group,
    inner,
    ground,
    holds: (boxes) => void (ground.boxes as (typeof own)[number][]).splice(0, ground.boxes.length, ...own, ...boxes),
    whole: () => void (front.constant = side.constant = 1e6),
    cut(swing) {
      front.constant = at[2] - 0.75;
      const s = Math.abs(swing) < 0.2 ? 0 : Math.sign(swing);
      side.normal.set(s ? -s : 1, 0, 0);
      side.constant = s ? s * at[0] + WIDE - 0.1 : 1e6;
    },
    tap: (ray) => tappedSpot(ray.clone().applyMatrix4(new THREE.Matrix4().makeTranslation(-group.position.x, -group.position.y, -group.position.z)), place.spots),
  };
}
