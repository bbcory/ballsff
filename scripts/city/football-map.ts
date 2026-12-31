/**
 * City · the football part: Field Street from the goal-post gate to the Lot, and round the corner Ramp Street down to the sea. Where one can stand, what holds one back, where the
 * camera stands, and the ring at the Lot's gate that opens the real game. Pure: no drawing, no page. Feet; you walk toward -z (east on the
 * map), the cars are on the left (-x), the Lot on the right (+x). It uses the street's own steps (walk-map.ts).
 */
import { BODY, turnTo, type Box2, type Ground, type Post } from "./walk-map";

/** The two posts one walks through: how far from the middle, how high, and the bar across. */
export const GATE = { x: 16, z: 0, high: 38, bar: 15.5 } as const;
/** The road's half, the pavements' far edge, the end of what one may walk in this step. */
export const FIELD_ST = { road: 12, walk: 24, z0: -258, z1: 44 } as const;
/** Where the cars stand, open to the pavement along its whole front. */
export const CARS_AT = { x0: -78, x1: -24, z0: -98, z1: -30 } as const;
/** The Lot: its fence along the pavement, the gate in it, the painted field inside. */
export const LOT_AT = { fence: 24.6, z0: -214, z1: -58, x1: 138, gate: [-114, -102] as const, field: { x0: 34, x1: 128, z0: -206, z1: -66 } } as const;
/** Ramp Street: round the corner past the Lot it runs to +x (south on the map), the garage on its left, the sea at its end. */
export const RAMP = { road: [-249, -223] as const, walk: [-262, -214] as const, x1: 262, garage: { x0: 66, x1: 186, z0: -366, z1: -263 }, coil: { x: 47, z: -278, r: 12.5 }, shore: 330 } as const;
/** The ring on the ground before the gate: stand in it and the game can open. */
export const RING = { x: 18.4, z: -108, r: 5.2 } as const;

/** One car with its back open: where, which way its nose points, its paint. */
export interface Car {
  x: number;
  z: number;
  turn: number;
  color: string;
}
const IN = Math.PI / 2;
/** Six of them round the grill, backs to the middle. */
export const CARS: readonly Car[] = [
  { x: -70, z: -40, turn: -IN, color: "#e8735a" },
  { x: -70, z: -53, turn: -IN, color: "#8fd0cc" },
  { x: -70, z: -78, turn: -IN, color: "#f3e6cc" },
  { x: -70, z: -91, turn: -IN, color: "#27324f" },
  { x: -47, z: -91, turn: Math.PI, color: "#f0b84a" },
  { x: -34, z: -91, turn: Math.PI, color: "#1f8f95" },
];
export const CAR = { long: 15.4, wide: 6.6 } as const;
export const GRILL = { x: -47, z: -62 } as const;

const carBox = (c: Car, i: number): Box2 => {
  const across = Math.abs(Math.sin(c.turn)) > 0.5;
  const [w, d] = across ? [CAR.long, CAR.wide] : [CAR.wide, CAR.long];
  return { name: `car ${i + 1}`, x0: c.x - w / 2, x1: c.x + w / 2, z0: c.z - d / 2, z1: c.z + d / 2 };
};
export const BOXES: readonly Box2[] = [
  { name: "the houses before the cars", x0: -90, x1: -24, z0: CARS_AT.z1, z1: 96 },
  { name: "the houses after the cars", x0: -90, x1: -24, z0: -230, z1: CARS_AT.z0 },
  { name: "the long wall", x0: 24, x1: 40, z0: LOT_AT.z1, z1: 106 },
  { name: "the grill", x0: GRILL.x - 2.6, x1: GRILL.x + 2.6, z0: GRILL.z - 1.4, z1: GRILL.z + 1.4 },
  { name: "the table", x0: -42, x1: -39.4, z0: -72, z1: -64 },
  { name: "the man in his chair", x0: -35.2, x1: -32, z0: -51.6, z1: -48.4 },
  { name: "the Lot", x0: LOT_AT.fence, x1: 420, z0: LOT_AT.z0, z1: LOT_AT.z1 },
  { name: "the tram stop's bench", x0: 4.6, x1: 13.4, z0: -258.5, z1: -254.6 },
  { name: "a bench by the rail", x0: 251, x1: 253, z0: -221, z1: -215 },
  { name: "the way up to the Roof", x0: 34, x1: 60, z0: -270, z1: -256.4 },
  { name: "the game board", x0: 13.6, x1: 16.4, z0: -121.4, z1: -120 },
  { name: "a bench", x0: -22.6, x1: -20.4, z0: -132, z1: -124 },
  ...CARS.map(carBox),
];
export const LAMPS_AT: readonly [number, number, number][] = [
  [-13.6, -22, 1],
  [13.6, -48, -1],
  [-13.6, -112, 1],
  [13.6, -140, -1],
  [-13.6, -172, 1],
  [13.6, -210, -1],
  [-13.6, -221, 1],
];
/** Ramp Street's own: on its two pavements, the arm toward +x or -x. */
export const RAMP_LAMPS: readonly [number, number, number][] = [
  [72, -219.6, 1],
  [118, -252.6, -1],
  [166, -219.6, 1],
  [212, -252.6, -1],
];
export const RAMP_PALMS: readonly [number, number][] = [
  [96, -219],
  [200, -219],
  [236, -253.4],
];
export const PALMS_AT: readonly [number, number][] = [
  [-16.4, -8],
  [16.6, -24],
  [-16.4, -146],
  [16.6, -176],
];
export const POSTS: readonly Post[] = [
  { name: "a goal post", x: -GATE.x, z: GATE.z, r: 1 },
  { name: "a goal post", x: GATE.x, z: GATE.z, r: 1 },
  ...LAMPS_AT.map(([x, z]) => ({ name: "a lamp", x, z, r: 0.6 })),
  ...RAMP_LAMPS.map(([x, z]) => ({ name: "a lamp", x, z, r: 0.6 })),
  ...RAMP_PALMS.map(([x, z]) => ({ name: "a palm", x, z, r: 0.9 })),
  ...PALMS_AT.map(([x, z]) => ({ name: "a palm", x, z, r: 0.9 })),
  { name: "the signpost", x: 10.5, z: 16, r: 0.4 },
];
export const FIELD_GROUND: Ground = { bounds: { x0: CARS_AT.x0, x1: RAMP.x1, z0: FIELD_ST.z0, z1: FIELD_ST.z1 }, boxes: BOXES, posts: POSTS };

/** At the Lot's gate? */
export const atRing = (x: number, z: number): boolean => Math.hypot(x - RING.x, z - RING.z) < RING.r;

/** Before the Lot's gate, near enough to be offered it: in the ring, or at the gate's own mouth. */
export const atGate = (x: number, z: number): boolean => atRing(x, z) || (x > LOT_AT.fence - 7 && x < LOT_AT.fence + 6 && z > LOT_AT.gate[0] - 2 && z < LOT_AT.gate[1] + 2);
/** In by the gate only when he goes AT it: pushing, at its mouth or in it (the gate stands open), facing in; the page asks a quarter of a second. */
export const goesInLot = (x: number, z: number, way: number, pushing: boolean): boolean => pushing && x > LOT_AT.fence - 3 && x < LOT_AT.fence + 8 && z > LOT_AT.gate[0] - 1 && z < LOT_AT.gate[1] + 1 && Math.sin(way) > 0.5;
/** Out again: on the pavement by the gate, looking down the street, with room behind him for the camera. */
export const LOT_OUT = { x: LOT_AT.fence - 6, z: (LOT_AT.gate[0] + LOT_AT.gate[1]) / 2, heading: Math.PI } as const;

/** How high the ground is: the road, or half a foot up on the pavements and in the cars' lot. */
export function groundAt(x: number, z = 0): number {
  // (At the corner the road goes on round it: no kerb between the two.)
  const inRamp = z < RAMP.walk[1] ? Math.max(RAMP.road[0] - z, z - RAMP.road[1]) : 99;
  const from = Math.max(RAMP.road[0] - z, Math.min(Math.abs(x) - FIELD_ST.road, x > -FIELD_ST.road ? inRamp : 99));
  const k = Math.min(1, Math.max(0, from + 0.5));
  return 0.5 * k * k * (3 - 2 * k);
}

// ── the camera ──
/** How far to either side it may stand: from the back of the cars' lot to the fence. */
const HOLD = { x0: -66, x1: 22.4, z1: 64 } as const;
const soft = (k: number) => ((k = Math.min(1, Math.max(0, k))), k * k * (3 - 2 * k));
/** Which way the street runs where he is (a heading): down Field Street, and round the corner to the sea. */
export const lineAt = (x: number, z: number): number => Math.PI - (Math.PI / 2) * (z < RAMP.walk[1] + 6 ? soft((x - 4) / 34) : 0);
/** (Only what is as tall as he is hides him: the grill, a table, a bench do not.) */
const TALL = BOXES.filter((b) => /houses|wall|car|the Lot/.test(b.name));
const inside = (x: number, z: number, by = 0.8): boolean => TALL.some((b) => x > b.x0 - by && x < b.x1 + by && z > b.z0 - by && z < b.z1 + by);
/** What the camera may do here (you-walk.ts): Field Street's right edge is the fence; on Ramp Street it stays between the garage and the Lot's far fence. */
export const SEAT = {
  hold(cx: number, cz: number, x: number): [number, number] {
    [cx, cz] = [Math.max(HOLD.x0, cx), Math.min(HOLD.z1, cz)];
    if (cz > RAMP.walk[1] - 1.5) x > HOLD.x1 + 3 ? (cz = RAMP.walk[1] - 1.5) : (cx = Math.min(HOLD.x1, cx));
    if (cx > HOLD.x1) cz = Math.max(RAMP.walk[0] + 5.5, cz);
    return [cx, cz];
  },
  tall: (cx: number, cz: number): boolean => inside(cx, cz),
  posts: POSTS,
};
/** The way to the ring from where he is: the angle on the ground, for a small arrow (0 = straight ahead as the camera looks, + = to the right). */
export const toRing = (x: number, z: number, yaw: number): number => -turnTo(yaw, Math.atan2(RING.x - x, RING.z - z));
export { BODY };
