// YOUR PLACE walked in: what blocks, where the camera stands, the door, and what a tap on a thing finds. The furniture and what is on it
// are his-room.ts's; when a piece moves there, only AT and the boxes here move with it. Feet; the doorway's middle is (0, 0).
import * as THREE from "three";
import type { Ground } from "./walk-map";

export const HOME = { wide: 24, deep: 14 };
/** Where each of his-room's pieces stands (the middle of its back): the shirts, the trophies, the shoes. */
export const AT: [number, number][] = [[-7.6, -13.8], [0, -13.8], [7.6, -13.8]];
export const HOME_GROUND: Ground = {
  bounds: { x0: -12, x1: 12, z0: -14, z1: 1.2 },
  boxes: [
    { name: "his shirts", x0: -11.2, x1: -4, z0: -14, z1: -12.6 },
    { name: "his trophies", x0: -3.7, x1: 3.7, z0: -14, z1: -12.6 },
    { name: "his shoes", x0: 4, x1: 11.2, z0: -14, z1: -12.6 },
    { name: "the front wall", x0: -12, x1: -3, z0: 0, z1: 1.2 },
    { name: "the front wall", x0: 3, x1: 12, z0: 0, z1: 1.2 },
  ],
  posts: [],
};
export const HOME_IN: [number, number, number] = [0, -1.4, Math.PI];
/** Two good places for a second person in a career scene: (x, z, the way they face), each clear of the furniture and in the picture. */
export const STANDS: [number, number, number][] = [[-5, -7, 1.2], [5, -7, -1.2]];

/** A thing on a piece: where on the piece (x, y of its middle), how big, and what it says. */
export interface Thing { x: number; y: number; w: number; h: number; says: [string, string] }
/** What a tap's ray meets, or null. `at` are the pieces' places in the world. */
export function tappedThing(ray: THREE.Ray, pieces: readonly { things: readonly Thing[] }[], at: readonly { x: number; y: number; z: number }[]): Thing | null {
  const hit = new THREE.Vector3(), plane = new THREE.Plane(new THREE.Vector3(0, 0, 1));
  for (let i = 0; i < pieces.length; i++) {
    plane.constant = -(at[i]!.z + 0.8);
    if (!ray.intersectPlane(plane, hit)) continue;
    for (const t of pieces[i]!.things) if (Math.abs(hit.x - at[i]!.x - t.x) <= t.w / 2 && Math.abs(hit.y - at[i]!.y - t.y) <= t.h / 2) return t;
  }
  return null;
}

export interface Home { group: THREE.Group; tap(ray: THREE.Ray): Thing | null }
/** The room built, his last career's things in it. (A plain wall and boards, until his-room.ts draws the room whole.) */
export async function buildHome(night: boolean, keep: <T extends { dispose(): void }>(o: T) => T): Promise<Home> {
  const { roomPieces, latestPlace } = await import("./his-room");
  const pieces = roomPieces(await latestPlace(), night, keep), group = new THREE.Group();
  const flat = (w: number, h: number, color: string) => new THREE.Mesh(keep(new THREE.PlaneGeometry(w, h)), keep(new THREE.MeshBasicMaterial({ color, side: THREE.DoubleSide, toneMapped: false })));
  const floor = flat(HOME.wide, HOME.deep + 1.5, night ? "#8a6a48" : "#c99e66"), back = flat(HOME.wide, 11, night ? "#2e5063" : "#3f6f86"), rug = flat(8, 5, "#2b3a63");
  floor.rotation.x = rug.rotation.x = -Math.PI / 2;
  floor.position.set(0, 0, (1.5 - HOME.deep) / 2);
  rug.position.set(0, 0.03, -6.5);
  back.position.set(0, 5.5, -14.05);
  group.add(floor, back, rug);
  for (const side of [-1, 1]) {
    const wall = flat(HOME.deep, 7, night ? "#35586a" : "#4a7d95");
    wall.rotation.y = Math.PI / 2;
    wall.position.set((side * HOME.wide) / 2, 3.5, -HOME.deep / 2);
    group.add(wall);
  }
  pieces.forEach((p, i) => {
    p.group.position.set(AT[i]![0], 0, AT[i]![1]);
    group.add(p.group);
  });
  const world = new THREE.Vector3();
  return {
    group,
    tap: (ray) => tappedThing(ray, pieces, pieces.map((p) => p.group.getWorldPosition(world).clone())),
  };
}
