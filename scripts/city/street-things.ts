/**
 * City · what stands about on Hoops Street, Gym Street and Field Street: things that say what is played there and that
 * people live here. All in the street's own shapes, so it joins what is drawn already (no new draws). Feet; every piece
 * sits on a pavement (half a foot up) along the walls, never in the middle of the way.
 */
import * as THREE from "three";
import { col } from "@/components/park/courts/kit";
import type { V3 } from "./corner-kit";

export type Shapes = {
  slab(x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, c: THREE.Color): void;
  bar(a: V3, b: V3, r: number, c: THREE.Color, r2?: number): void;
  ball(x: number, y: number, z: number, r: number, c: THREE.Color): void;
  /** The same as bar, of real stuff (surface.ts), where the street has it. */
  skin?(a: V3, b: V3, r: number, c: THREE.Color, r2: number, s: "metal" | "cloth"): void;
};
const UP = 0.5;
const IRON = "#2b3038", WOOD = "#b88a58", CREAM = "#f3e6cc", CORAL = "#e8735a", TEAL = "#1f8f95", SUN = "#f0b84a", NAVY = "#27324f";

export function things({ slab, bar, ball, skin }: Shapes) {
  const at = (x: number, y: number, z: number): V3 => [x, UP + y, z];
  // (Iron is the kit's metal, and what is padded or sewn its cloth.)
  const line = (a: V3, b: V3, r: number, c: string, r2 = r, s: "metal" | "cloth" | undefined = c === IRON ? "metal" : undefined) => (s && skin ? skin(a, b, r, col(c), r2, s) : bar(a, b, r, col(c), r2));
  const block = (x: number, z: number, wx: number, wz: number, y0: number, y1: number, c: string) => slab(x - wx / 2, x + wx / 2, UP + y0, UP + y1, z - wz / 2, z + wz / 2, col(c));
  const dot = (x: number, y: number, z: number, r: number, c: string) => ball(x, UP + y, z, r, col(c));

  const football = (x: number, y: number, z: number) => {
    line(at(x - 0.42, y, z), at(x, y, z), 0.04, "#8a4b2a", 0.3);
    line(at(x, y, z), at(x + 0.42, y, z), 0.3, "#8a4b2a", 0.04);
    block(x, z, 0.34, 0.06, y + 0.26, y + 0.31, CREAM);
  };
  const basketball = (x: number, y: number, z: number) => dot(x, y, z, 0.42, "#d9722e");
  /** A folding chair; `face`: which way along x one sits looking. */
  const chair = (x: number, z: number, face: 1 | -1, cloth = TEAL) => {
    for (const dz of [-0.75, 0.75]) {
      line(at(x - 0.8, 0, z + dz), at(x + 0.8, 1.6, z + dz), 0.07, IRON);
      line(at(x + 0.8, 0, z + dz), at(x - 0.8, 1.6, z + dz), 0.07, IRON);
      line(at(x - face * 0.75, 1.5, z + dz), at(x - face * 1.05, 3.4, z + dz), 0.07, IRON);
    }
    block(x, z, 1.7, 1.6, 1.55, 1.72, cloth);
    block(x - face * 0.98, z, 0.14, 1.6, 2.5, 3.35, cloth);
  };
  const cooler = (x: number, z: number, c = CORAL) => {
    block(x, z, 1.5, 2.3, 0, 1.3, c);
    block(x, z, 1.6, 2.4, 1.3, 1.6, CREAM);
    line(at(x, 1.75, z - 0.7), at(x, 1.75, z + 0.7), 0.07, IRON);
  };
  /** A kettle grill on three legs, its lid open beside the coals. */
  const grill = (x: number, z: number) => {
    for (const [dx, dz] of [[-0.8, -0.5], [0.8, -0.5], [0, 0.85]] as const) line(at(x + dx, 0, z + dz), at(x + dx * 0.4, 1.9, z + dz * 0.4), 0.08, IRON);
    line(at(x, 1.75, z), at(x, 2.5, z), 0.55, "#b8412f", 1.0);
    line(at(x, 2.5, z), at(x, 2.62, z), 0.95, "#1e2024");
    for (const dz of [-0.45, 0, 0.45]) line(at(x - 0.6, 2.72, z + dz), at(x + 0.6, 2.72, z + dz), 0.11, "#8a4b2a");
    line(at(x + 1.05, 2.4, z), at(x + 1.35, 3.6, z), 0.9, "#b8412f", 0.3);
  };
  const cone = (x: number, z: number) => {
    block(x, z, 0.9, 0.9, 0, 0.12, "#1e2024");
    line(at(x, 0.12, z), at(x, 1.5, z), 0.36, "#f07a28", 0.07);
    line(at(x, 0.7, z), at(x, 0.95, z), 0.25, CREAM, 0.2);
  };
  /** A blocking sled: two skids and two padded uprights. */
  const sled = (x: number, z: number) => {
    for (const dz of [-1.7, 1.7]) {
      line(at(x - 1.6, 0.15, z + dz), at(x + 1.7, 0.15, z + dz), 0.16, IRON);
      line(at(x + 0.9, 0.2, z + dz), at(x - 0.5, 2.9, z + dz), 0.14, IRON);
      line(at(x - 0.75, 1.9, z + dz), at(x - 0.75, 4.3, z + dz), 0.62, NAVY, 0.5, "cloth");
      line(at(x - 0.75, 2.9, z + dz), at(x - 0.75, 3.35, z + dz), 0.64, SUN, 0.64, "cloth");
    }
    line(at(x + 0.6, 0.8, z - 1.7), at(x + 0.6, 0.8, z + 1.7), 0.1, IRON);
  };
  /** A rack of basketballs, two shelves along the wall. */
  const rack = (x: number, z: number) => {
    for (const dz of [-1.9, 1.9]) for (const dx of [-0.5, 0.5]) line(at(x + dx, 0, z + dz), at(x + dx, 2.9, z + dz), 0.08, IRON);
    for (const y of [1.0, 2.35]) {
      for (const dx of [-0.45, 0.45]) line(at(x + dx, y, z - 1.9), at(x + dx, y, z + 1.9), 0.07, IRON);
      for (let i = 0; i < 4; i++) if (!(y > 2 && i === 2)) basketball(x, y + 0.42, z - 1.4 + i * 0.93);
    }
  };
  const bench = (x: number, z: number, face: 1 | -1, wood = WOOD) => {
    for (const dz of [-2.4, 2.4]) block(x, z + dz, 1.3, 0.3, 0, 1.4, IRON);
    block(x, z, 1.6, 5.8, 1.4, 1.62, wood);
    block(x - face * 0.8, z, 0.16, 5.8, 2.2, 3.1, wood);
    for (const dz of [-2.4, 2.4]) line(at(x - face * 0.7, 1.5, z + dz), at(x - face * 0.82, 2.3, z + dz), 0.08, IRON);
  };
  /** A bike leaned along the wall. */
  const bike = (x: number, z: number, paint = CORAL) => {
    const wheel = (cz: number) => {
      for (let i = 0; i < 10; i++) {
        const [a, b] = [(i / 10) * Math.PI * 2, ((i + 1) / 10) * Math.PI * 2];
        line(at(x, 1.1 + 1.05 * Math.sin(a), cz + 1.05 * Math.cos(a)), at(x, 1.1 + 1.05 * Math.sin(b), cz + 1.05 * Math.cos(b)), 0.09, "#1e2024");
      }
      dot(x, 1.1, cz, 0.14, "#c9cdd2");
    };
    wheel(z - 1.5);
    wheel(z + 1.5);
    const [pedal, seat, head]: V3[] = [at(x, 1.0, z - 0.1), at(x, 2.55, z - 0.55), at(x, 2.6, z + 1.0)];
    for (const [a, b] of [[at(x, 1.1, z - 1.5), pedal], [pedal, seat], [pedal, head!], [seat!, head!], [at(x, 1.1, z - 1.5), seat!], [head!, at(x, 1.1, z + 1.5)]] as [V3, V3][]) line(a, b, 0.08, paint);
    line(head!, at(x, 3.05, z + 0.9), 0.07, IRON);
    line(at(x - 0.45, 3.05, z + 0.9), at(x + 0.45, 3.05, z + 0.9), 0.08, IRON);
    block(x, z - 0.6, 0.3, 0.8, 2.6, 2.8, "#1e2024");
  };
  const bush = (x: number, z: number, k = 1, y = 0) => {
    const greens = ["#3f7a3a", "#4f9444", "#2f6634", "#5fa24c"];
    [[0, 0.7, 0, 0.85], [0.55, 0.55, 0.6, 0.62], [-0.5, 0.6, -0.55, 0.66], [0.1, 1.25, 0.25, 0.55], [-0.35, 0.45, 0.75, 0.5], [0.4, 0.5, -0.7, 0.52]].forEach(([dx, dy, dz, r], i) => dot(x + dx! * k, y + dy! * k, z + dz! * k, r! * k, greens[i % 4]!));
  };
  /** A long planter with bushes and a few flowers. */
  const planter = (x: number, z: number, long = 5, box = "#a5533c") => {
    block(x, z, 1.7, long, 0, 1.1, box);
    block(x, z, 1.85, long + 0.15, 1.1, 1.28, CREAM);
    for (let d = -long / 2 + 0.9, i = 0; d <= long / 2 - 0.8; d += 1.5, i++) {
      bush(x, z + d, 0.8, 1.0);
      dot(x + 0.35, 2.3, z + d + 0.3, 0.16, i % 2 ? SUN : CORAL);
    }
  };
  /** A line of jerseys pegged up along the wall from z0 to z1. */
  const jerseys = (x: number, y: number, z0: number, z1: number, shirts: readonly string[]) => {
    const mid = (z0 + z1) / 2;
    const sag = (z: number) => y - 0.6 * (1 - ((z - mid) / ((z1 - z0) / 2)) ** 2);
    for (let i = 0; i < 8; i++) {
      const [a, b] = [z0 + ((z1 - z0) * i) / 8, z0 + ((z1 - z0) * (i + 1)) / 8];
      line(at(x, sag(a), a), at(x, sag(b), b), 0.04, "#575b66");
    }
    shirts.forEach((c, i) => {
      const z = z0 + ((z1 - z0) * (i + 0.5)) / shirts.length, top = sag(z);
      block(x, z, 0.12, 1.5, top - 2.1, top - 0.1, c);
      for (const dz of [-1.02, 1.02]) block(x, z + dz, 0.12, 0.6, top - 0.95, top - 0.15, c);
      block(x + 0.08 * Math.sign(-x), z, 0.06, 0.55, top - 1.5, top - 0.7, CREAM);
    });
  };
  const duffel = (x: number, z: number, c = NAVY) => {
    line(at(x, 0.55, z - 1), at(x, 0.55, z + 1), 0.55, c, 0.55, "cloth");
    line(at(x, 0.95, z - 0.45), at(x, 1.35, z), 0.07, CREAM);
    line(at(x, 1.35, z), at(x, 0.95, z + 0.45), 0.07, CREAM);
  };
  return { football, basketball, chair, cooler, grill, cone, sled, rack, bench, bike, bush, planter, jerseys, duffel };
}

/** Field Street: a tailgate by the cars, the team's gear along the long wall, green along the Lot's fence. */
export async function fieldThings(s: Shapes, rest: () => Promise<void> | void = () => undefined) {
  const t = things(s);
  // The tailgate, at the mouth of the cars' lot.
  await rest();
  t.chair(-21.6, -35, 1, "#c8503f");
  await rest();
  t.chair(-21.2, -40.5, 1);
  await rest();
  t.cooler(-18.6, -38);
  await rest();
  t.grill(-21, -46);
  await rest();
  t.cooler(-20.4, -50, TEAL);
  await rest();
  t.football(-18.6, 1.95, -38);
  // By the houses: their green, a bike, the wash of the whole team.
  await rest();
  t.planter(-22.6, 6, 6);
  await rest();
  t.bike(-22.8, -8);
  await rest();
  t.jerseys(-22.8, 9.5, -12, -27, ["#c8503f", "#27324f", "#f3e6cc", "#c8503f", "#1f8f95"]);
  await rest();
  t.planter(-22.6, -26, 4, "#1f6f6b");
  await rest();
  t.bench(-22.4, -116, 1);
  // The long wall: a sled, cones, somebody's bags, a ball left out.
  await rest();
  t.planter(22.4, 4, 5);
  await rest();
  t.sled(21, -10);
  await rest();
  for (let z = -18; z >= -30; z -= 3) t.cone(19.2 + (z % 2 ? 0.8 : 0), z);
  await rest();
  t.duffel(22.6, -20);
  await rest();
  t.duffel(22.4, -24.5, "#c8503f");
  await rest();
  t.bench(22.6, -34, -1, "#c9cdd2");
  await rest();
  t.football(19.4, 0.3, -35.5);
  await rest();
  t.cooler(22.6, -40, "#f0b84a");
  await rest();
  t.bike(22.8, -48, "#1f8f95");
  // Along the Lot's fence.
  await rest();
  for (const z of [-62, -86, -96, -144, -156]) t.bush(23.2, z, 1.25);
  await rest();
  t.planter(22.8, -68, 5);
  await rest();
  t.bench(22.4, -90, -1);
  await rest();
  for (const z of [-30, -96]) t.bush(-23, z, 1.2);
}

/** Hoops Street: balls racked, the wash, seats along the wall, green. */
export async function hoopsThings(s: Shapes, rest: () => Promise<void> | void = () => undefined) {
  const t = things(s);
  await rest();
  t.planter(-22.6, 8, 6);
  await rest();
  t.bike(-22.8, -2);
  await rest();
  t.jerseys(-22.8, 9.5, -20, -34, ["#e8803a", "#27324f", "#e8803a", "#f3e6cc", "#e8803a"]);
  await rest();
  t.bench(-22.4, -28, 1);
  await rest();
  t.duffel(-21.6, -33.5, "#e8803a");
  await rest();
  t.rack(-22.4, -44);
  await rest();
  t.planter(-22.6, -88, 5, "#1f6f6b");
  await rest();
  t.chair(-21.6, -94, 1, "#c8503f");
  await rest();
  t.cooler(-19.8, -97);
  await rest();
  t.planter(22.4, 4, 5);
  await rest();
  t.rack(22.4, -28);
  await rest();
  t.bench(22.4, -40, -1);
  await rest();
  t.basketball(22.6, 0.42, -36.2); // (Against the bench: out on the pavement one got caught between the two.)
  await rest();
  t.bush(22.8, -49.2, 1.2); // (A body's room and more to the bench.)
  await rest();
  t.chair(21.6, -120, -1);
  await rest();
  t.cooler(21.8, -124, "#f0b84a");
  await rest();
  t.bike(-22.8, -130, "#f0b84a");
}

/** Gym Street: outside the Old Gym and Shootaround. */
export function gymThings(s: Shapes) {
  const t = things(s);
  t.planter(-22.6, -6, 5, "#1f6f6b");
  t.bike(-22.8, -16);
  t.bench(-22.4, -26, 1);
  t.duffel(-21.4, -31, "#c8503f");
  t.jerseys(-22.8, 10, -58, -74, ["#1f8f95", "#f3e6cc", "#27324f", "#1f8f95", "#e8735a"]);
  t.rack(-22.4, -66);
  t.planter(-22.6, -80, 5);
  t.rack(22.4, -8);
  t.bench(22.4, -18, -1, "#c9cdd2");
  t.duffel(20.8, -23);
  t.basketball(20, 0.42, -14);
  t.planter(22.4, -62, 5);
  t.bike(22.8, -96, "#f0b84a");
  t.chair(21.6, -106, -1);
  t.cooler(20, -109);
  t.bush(22.8, -122, 1.2);
}
