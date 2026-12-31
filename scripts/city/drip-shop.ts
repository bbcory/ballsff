/**
 * City · DRIP SHOP from the inside (a trial; sold for BB Coins only, shop-buy.ts). The room as a place to stand in, the three racks and what
 * hangs on them, the way in from the street and out again. Pure: no drawing. Feet; the room's own middle of the doorway is (0, 0), the
 * back wall at z = -18, the walls at x = -11 and 11. The room is looked into from the door's side, like a doll's house.
 */
import type { Outfit } from "@/components/park/clothes/wear";
import { DRIP_ONE, dripOn, type DripPiece } from "@/components/park/clothes/drip-one";
import { DOOR_IN, outX, type Ground } from "./walk-map";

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
export const OUT_AT: [number, number, number] = [outX(-39.35), -39.35, Math.PI / 2];

export interface Piece {
  name: string;
  /** In BB Coins (the approved table: hat 90, tee 120, legs 180, shoes 240 to 420, hoodie 360, jacket 840). */
  coins: number;
  /** What it changes of what he wears. */
  set: Partial<Outfit>;
  /** Its color on the rack. */
  shown: string;
  /** One of the shop's own collection (clothes/drip-one.ts): it goes on as that says, taking off what was in its place. */
  drip?: DripPiece;
}
export interface Rack {
  name: string;
  /** A place to stand at it. */
  x: number;
  z: number;
  /** Standing anywhere in here is standing at it. */
  zone: { x0: number; x1: number; z0: number; z1: number };
  pieces: readonly Piece[];
}
/** A piece of the shop's first collection, with its price. */
const drip = (id: string, coins: number): Piece => {
  const d = DRIP_ONE.find((p) => p.id === id);
  if (!d) throw new Error("not in the collection: " + id);
  return { name: d.name, coins, set: d.wear, shown: String(d.wear.topA ?? d.wear.lowA ?? d.wear.hatA), drip: d };
};
export const RACKS: readonly Rack[] = [
  {
    name: "Tops", x: -7.6, z: -7, zone: { x0: -11, x1: -6.4, z0: -11.8, z1: -2.2 },
    pieces: [drip("drip1-first", 120), drip("drip1-night", 120), drip("drip1-pool", 360), drip("drip1-tide", 120), drip("drip1-splash", 120), drip("drip1-harbor", 840)],
  },
  {
    name: "Legs", x: 7.6, z: -7, zone: { x0: 6.4, x1: 11, z0: -11.8, z1: -2.2 },
    pieces: [drip("drip1-lane", 180), drip("drip1-dock", 180), drip("drip1-lap", 180)],
  },
  {
    name: "Shoes", x: 0, z: -5.2, zone: { x0: TABLE.x0 - 2.3, x1: TABLE.x1 + 2.3, z0: TABLE.z0 - 2.3, z1: TABLE.z1 + 2.3 },
    pieces: [
      { name: "Runners", coins: 240, shown: "#f0b84a", set: { shoes: "runner", shoe: "#f0b84a", shoeB: "#27324f", sole: "#f4f4f0" } },
      { name: "High tops", coins: 300, shown: "#e8735a", set: { shoes: "hightop", shoe: "#e8735a", shoeB: "#f4f4f0", sole: "#f4f4f0" } },
      { name: "Boots", coins: 320, shown: "#8a5a34", set: { shoes: "boots", shoe: "#8a5a34", shoeB: "#3a2a1c", sole: "#2a211a" } },
    ],
  },
];
/** The rack he stands at, if any. */
export const rackAt = (x: number, z: number): Rack | null => RACKS.find((r) => x >= r.zone.x0 && x <= r.zone.x1 && z >= r.zone.z0 && z <= r.zone.z1) ?? null;
/** Is this piece what he has on? */
export const wears = (o: Outfit, p: Piece): boolean => Object.entries(p.set).every(([k, v]) => (o as unknown as Record<string, unknown>)[k] === v);
/** His clothes with a piece put on. (Socks show with shorts only; boots and joggers need none said.) */
export const puton = (o: Outfit, p: Piece): Outfit => {
  const on = p.drip ? dripOn(o, p.drip) : { ...o, ...p.set };
  // (New shoes off the rack bring their own soles: SOLE DOCTOR's "as made" is theirs from here.)
  if ("sole" in p.set) delete on.soleMade;
  return on;
};
/** On the street, at DRIP SHOP's door and walking at it: in he goes. `way` is where he walks (0 looks toward +z, -PI/2 at the shop fronts). */
export const goesIn = (x: number, z: number, way: number, pushing: boolean): boolean => pushing && x < DOOR_IN && Math.abs(z - OUT_AT[1]) < 2.6 && Math.sin(way) < -0.7;
/** In the room, on the mat in the doorway and walking out of the picture: out he goes. */
export const goesOut = (x: number, z: number, way: number, pushing: boolean): boolean => pushing && Math.abs(x) < 2.4 && z > -0.9 && Math.cos(way) > 0.7;
/**
 * The camera for a room walked in (the shop and his own place): inside it, behind him, as on the street, so the room fills the screen
 * (Cory: a room is not a box in the middle of an empty picture). `swing`: how far the thumb has turned it from looking at the back
 * wall; `half`: the room's half width, which it keeps inside of. It stays under his own place's ceiling (9 feet),
 * and in that low room looks further down, so floor fills an upright phone and not ceiling.
 */
export const roomCam = (upright: boolean, x = IN_AT[0], z = IN_AT[1], swing = 0, half = 11): { from: [number, number, number]; to: [number, number, number]; fov: number } => {
  const [fx, fz] = [-Math.sin(swing), -Math.cos(swing)];
  const back = upright ? 14 : 11, side = half - 0.8;
  return { from: [Math.max(-side, Math.min(side, x - fx * back)), upright ? 7.9 : 6.8, z - fz * back], to: [x + fx * 6, !upright ? 2.8 : half < 9 ? 0.6 : 3.2, z + fz * 6], fov: upright ? 62 : 46 };
};
