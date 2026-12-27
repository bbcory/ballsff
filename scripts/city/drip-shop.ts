/**
 * City · DRIP SHOP from the inside (a trial; nothing in the app, nothing sold). The room as a place to stand in, the three racks and what
 * hangs on them, the way in from the street and out again. Pure: no drawing. Feet; the room's own middle of the doorway is (0, 0), the
 * back wall at z = -18, the walls at x = -11 and 11. The room is looked into from the door's side, like a doll's house.
 */
import type { Outfit } from "@/components/park/clothes/wear";
import type { Ground } from "./walk-map";

export const ROOM = { wide: 22, deep: 18, tall: 16 };
/** Where the room stands in the world: well off the street, which is not drawn while one is inside. */
export const ROOM_AT: [number, number, number] = [-400, 0, 0];
export const COUNTER = { x0: 3.2, x1: 9.2, z0: -15.4, z1: -13.2, tall: 3.5 };
export const TABLE = { x0: -2.4, x1: 2.4, z0: -9.2, z1: -6.8, tall: 2.3 };
/** The room as a ground to walk on: its walls, the counter, the shoe table, the rails by the walls, the plant. */
export const SHOP: Ground = {
  bounds: { x0: -11, x1: 11, z0: -18, z1: 1.2 },
  boxes: [
    { name: "the counter", x0: COUNTER.x0, x1: COUNTER.x1, z0: -18, z1: COUNTER.z1 },
    { name: "the shoe table", ...TABLE },
    { name: "the tops", x0: -11, x1: -9.3, z0: -11, z1: -3 },
    { name: "the legs", x0: 9.3, x1: 11, z0: -11, z1: -3 },
    { name: "the front wall", x0: -11, x1: -3, z0: 0, z1: 1.2 },
    { name: "the front wall", x0: 3, x1: 11, z0: 0, z1: 1.2 },
  ],
  posts: [{ name: "the plant", x: -9.6, z: -15.8, r: 0.9 }],
};
/** Where he stands when he comes in, and which way he looks (into the room). */
export const IN_AT: [number, number, number] = [0, -1.4, Math.PI];
/** Where he stands on the street when he comes out, and which way he looks (across it). */
export const OUT_AT: [number, number, number] = [-22.4, -39.35, Math.PI / 2];

export interface Piece {
  name: string;
  /** In BB Coins. Shown; nothing is sold yet. */
  coins: number;
  /** What it changes of what he wears. */
  set: Partial<Outfit>;
  /** Its color on the rack. */
  shown: string;
}
export interface Rack {
  name: string;
  /** A place to stand at it. */
  x: number;
  z: number;
  /** Standing anywhere in here is standing at it. */
  zone: { x0: number; x1: number; z0: number; z1: number };
  pieces: [Piece, Piece, Piece];
}
export const RACKS: readonly Rack[] = [
  {
    name: "Tops", x: -7.6, z: -7, zone: { x0: -11, x1: -6.4, z0: -11.8, z1: -2.2 },
    pieces: [
      { name: "Hoodie", coins: 180, shown: "#1f8f95", set: { top: "hoodie", topA: "#1f8f95", topB: "#f3e6cc", number: false } },
      { name: "Jacket", coins: 260, shown: "#27324f", set: { top: "jacket", topA: "#27324f", topB: "#e8735a", number: true } },
      { name: "Long tee", coins: 90, shown: "#e8735a", set: { top: "ltee", topA: "#e8735a", topB: "#f3e6cc", number: false } },
    ],
  },
  {
    name: "Legs", x: 7.6, z: -7, zone: { x0: 6.4, x1: 11, z0: -11.8, z1: -2.2 },
    pieces: [
      { name: "Joggers", coins: 140, shown: "#4a4f58", set: { low: "joggers", lowA: "#4a4f58", lowB: "#f3e6cc" } },
      { name: "Jeans", coins: 160, shown: "#3f6a9c", set: { low: "jeans", lowA: "#3f6a9c", lowB: "#f0b84a" } },
      { name: "Cargo", coins: 170, shown: "#7d7a52", set: { low: "cargo", lowA: "#7d7a52", lowB: "#23302f" } },
    ],
  },
  {
    name: "Shoes", x: 0, z: -5.2, zone: { x0: TABLE.x0 - 2.3, x1: TABLE.x1 + 2.3, z0: TABLE.z0 - 2.3, z1: TABLE.z1 + 2.3 },
    pieces: [
      { name: "Runners", coins: 220, shown: "#f0b84a", set: { shoes: "runner", shoe: "#f0b84a", shoeB: "#27324f", sole: "#f4f4f0" } },
      { name: "High tops", coins: 300, shown: "#e8735a", set: { shoes: "hightop", shoe: "#e8735a", shoeB: "#f4f4f0", sole: "#f4f4f0" } },
      { name: "Boots", coins: 240, shown: "#8a5a34", set: { shoes: "boots", shoe: "#8a5a34", shoeB: "#3a2a1c", sole: "#2a211a" } },
    ],
  },
];
/** The rack he stands at, if any. */
export const rackAt = (x: number, z: number): Rack | null => RACKS.find((r) => x >= r.zone.x0 && x <= r.zone.x1 && z >= r.zone.z0 && z <= r.zone.z1) ?? null;
/** Is this piece what he has on? */
export const wears = (o: Outfit, p: Piece): boolean => Object.entries(p.set).every(([k, v]) => (o as unknown as Record<string, unknown>)[k] === v);
/** His clothes with a piece put on. (Socks show with shorts only; boots and joggers need none said.) */
export const puton = (o: Outfit, p: Piece): Outfit => ({ ...o, ...p.set });
/** On the street, at DRIP SHOP's door and walking at it: in he goes. `way` is where he walks (0 looks toward +z, -PI/2 at the shop fronts). */
export const goesIn = (x: number, z: number, way: number, pushing: boolean): boolean => pushing && x < -21.6 && Math.abs(z - OUT_AT[1]) < 2.6 && Math.sin(way) < -0.55;
/** In the room, on the mat in the doorway and walking out of the picture: out he goes. */
export const goesOut = (x: number, z: number, way: number, pushing: boolean): boolean => pushing && Math.abs(x) < 2.4 && z > -0.9 && Math.cos(way) > 0.55;
/** The camera for the room: fixed, from the door's side; further back and higher when the phone is upright. */
export const roomCam = (upright: boolean): { from: [number, number, number]; to: [number, number, number]; fov: number } =>
  upright ? { from: [0, 18, 31], to: [0, 4.5, -9], fov: 70 } : { from: [0, 9.4, 12.6], to: [0, 4.5, -9], fov: 45 };
