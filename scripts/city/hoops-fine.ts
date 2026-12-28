/**
 * City · Hoops Street's ground floors in the kit's materials (surface.ts): brick, coral plaster and cut sandstone that one can see
 * grain by grain, a finger in front of the painted walls and behind the shop fronts (street-doors.ts); and in the shop windows that have
 * shelves, the shelves and their wares standing out. No windows are covered: only the floor one walks past. Feet.
 */
import { WALLS } from "./walls";
import * as THREE from "three";
import { col } from "@/components/park/courts/kit";
import { type Door, GYM_DOORS, HOOPS_DOORS } from "./street-doors";
import type { Surfaces } from "./surface";

function kit(U: Surfaces) {
  const brick = col("#fff2ee").multiplyScalar(1.15);
  const coral = col("#e58a6e").multiply(new THREE.Color(1.2, 1.24, 1.42));
  const sand = col("#e9c49a").multiply(new THREE.Color(1.08, 1.09, 1.1));
  type S = "brick" | "plaster" | "stone";
  /** From `a` to `b`, left to right as you face it. */
  const skin = (ax: number, az: number, bx: number, bz: number, y0: number, y1: number, s: S, c: THREE.Color) => U.wall([ax, y0, az], [bx, y0, bz], y1 - y0, s, c, { cell: 3, foot: 0.5 });
  return { brick, coral, sand, skin };
}

export function hoopsFine(U: Surfaces): void {
  const { brick, coral, sand, skin } = kit(U);
  // Left: the coral flats, then the brick under and over the painted wall, and its two sides.
  skin(-23.94, 40, -23.94, -24, 0.5, 13.1, "plaster", coral);
  skin(-23.94, -31, -23.94, -97, 0.5, 3, "brick", brick);
  skin(-23.94, -31, -23.94, -97, 29, 34, "brick", brick);
  skin(-70, -29.94, -24, -29.94, 0.5, 34, "brick", brick);
  skin(-24, -97.06, -70, -97.06, 0.5, 34, "brick", brick);
  // The sandstone house past Gym Street.
  skin(-23.94, -132, -23.94, -200, 0.5, 13.1, "stone", sand);
  skin(-70, -131.94, -24, -131.94, 0.5, 13.1, "stone", sand);
  // Right: the brick house with three shops.
  skin(29.94, -8, 29.94, 40, 0.5, 13.1, "brick", brick);
  for (const d of HOOPS_DOORS) shelves(U, d);
}

/** Gym Street's the same way: the brick flats, the coral houses, the cream one. (The Old Gym and the open shed keep their own.) */
export function gymFine(U: Surfaces): void {
  const { brick, coral, sand, skin } = kit(U);
  if (WALLS) skin(-23.94, 40, -23.94, -20, 0.5, 13, "stone", sand);
  else skin(-23.94, 40, -23.94, -20, 0.5, 13, "brick", brick);
  skin(-23.94, -70, -23.94, -132, 0.5, 13, "plaster", coral);
  skin(-60, -69.94, -24, -69.94, 0.5, 34, "plaster", coral);
  skin(25.94, 2, 25.94, 40, 0.5, 13, "stone", sand);
  skin(27.94, -132, 27.94, -110, 0.5, 14, "plaster", coral);
  for (const d of GYM_DOORS) shelves(U, d);
}

/** A house on Field Street's ground floor, from z0 down to z1, and the side seen from its gap. */
export function fieldFine(U: Surfaces, z0: number, z1: number, look: "brick" | "cream" | "coral", side?: number): void {
  const { brick, coral, sand, skin } = kit(U);
  const [s, c] = look === "brick" ? (["brick", brick] as const) : look === "coral" ? (["plaster", coral] as const) : (["stone", sand] as const);
  skin(-23.94, z0, -23.94, z1, 0.5, 12, s, c);
  if (side !== undefined) skin(...((side === z1 ? [-24, side - 0.06, -60, side - 0.06] : [-60, side + 0.06, -24, side + 0.06]) as [number, number, number, number]), 0.5, 12, s, c);
}

const TONES = ["#e8735a", "#1f8f95", "#f4f4f0", "#f0b84a", "#27324f"];
/** The window of a shop front (its place in the picture: 4.5 feet wide from just right of the door), with what is in it standing out. */
export function shelves(U: Surfaces, d: Door) {
  const shoes = d.shop === "soles" || d.shop === "cleats";
  if (!shoes && d.shop !== "joy" && d.shop !== "cafe") return;
  const M = new THREE.Matrix4();
  const add = (g: THREE.BufferGeometry, along: number, y: number, deep: number, c: string, s: "wood" | "metal" = "metal") => {
    U.add(g, s, col(c), M.makeTranslation(d.x + d.out * deep, y, d.z - d.out * along));
    g.dispose();
  };
  const rows = d.shop === "cafe" ? [4.2] : d.shop === "joy" ? [3.9, 5.9] : [3.4, 4.9, 6.4];
  rows.forEach((y, r) => {
    add(new THREE.BoxGeometry(0.6, 0.16, 4.4), 1.95, y, 0.45, "#8a5a3a", "wood");
    for (let i = 0; i < 4; i++) {
      const along = 0.35 + i * 1.06, tone = TONES[(i + r * 2) % TONES.length]!;
      if (shoes) {
        add(new THREE.BoxGeometry(0.42, 0.26, 0.85), along, y + 0.22, 0.45, tone);
        add(new THREE.BoxGeometry(0.4, 0.26, 0.42), along - 0.2, y + 0.46, 0.45, tone);
      } else {
        add(new THREE.CylinderGeometry(0.24, 0.27, d.shop === "cafe" ? 0.5 : 0.85, 8), along, y + (d.shop === "cafe" ? 0.33 : 0.5), 0.45, d.shop === "cafe" ? "#f4f4f0" : tone);
        if (d.shop === "joy") add(new THREE.CylinderGeometry(0.2, 0.2, 0.12, 8), along, y + 0.98, 0.45, "#d9a441");
      }
    }
  });
}
