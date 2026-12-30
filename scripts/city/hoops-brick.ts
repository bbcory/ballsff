/**
 * City · Hoops Street's own kind of house (Jarvis, Dec 30): brick, with iron fire stairs zigzagging down the front.
 * The house along the left pavement: wall at x = -24, street toward +x, floors at 13.5, 24 and 34.5.
 */
import * as THREE from "three";
import { col } from "@/components/park/courts/kit";
import { litPane, type Panes } from "./lit-pane";

type V3 = [number, number, number];
export interface Stairs extends Panes {
  night: boolean;
  bar(a: V3, b: V3, r: number, c: THREE.Color): void;
}

export function fireStairs(k: Stairs): void {
  const { slab, bar, night } = k;
  // (Most of the flats are at home after dark: six bays from z 40 to -24, three floors.)
  if (night)
    (["warm", "rose", "warm", "dark", "who", "warm", "set", "warm", "dark", "warm", "warm", "rose", "warm", "who", "warm", "dark", "warm", "set"] as const).forEach((how, i) => {
      const bay = (64 / 6), z = 40 - (i % 6) * bay, y = 13.5 + Math.floor(i / 6) * 10.5;
      if (how !== "dark") litPane(k, z - bay * 0.292, z - bay * 0.708, y + 10.5 * 0.238, y + 10.5 * 0.794 + 0.6, how);
    });
  const iron = col("#161a1e"), red = col("#8c2f22"), W = -24, out = -19.8;
  // (Two runs: one by the posters where one arrives, one further back up the street.)
  for (const [z0, z1] of [[-2, -19], [33, 17]] as const) {
    const floors = [14.3, 24.8, 35.3];
    floors.forEach((y, f) => {
      slab(W, out, y - 0.4, y, z1, z0, iron);
      slab(out - 0.15, out, y - 0.75, y - 0.4, z1, z0, red);
      for (const z of [z0 - 0.2, z1 + 0.2]) bar([W, y - 3, z], [out, y - 0.4, z], 0.13, iron);
      bar([out, y + 3.4, z0], [out, y + 3.4, z1], 0.17, iron);
      for (const z of [z0, z1]) bar([W, y + 3.4, z], [out, y + 3.4, z], 0.17, iron);
      for (let z = z0; z >= z1 - 0.01; z -= (z0 - z1) / 9) bar([out, y, z], [out, y + 3.4, z], 0.09, iron);
      // The stair up to the next landing, one way and then the other.
      if (f === floors.length - 1) return;
      const up = floors[f + 1]!, [a, b] = f % 2 ? [z1 + 2.5, z0 - 2.5] : [z0 - 2.5, z1 + 2.5];
      for (const x of [out - 0.4, out - 2.2]) {
        bar([x, y, a], [x, up - 0.4, b], 0.2, iron);
        bar([x, y + 3, a], [x, up + 2.6, b], 0.11, iron);
      }
      for (let i = 1; i < 11; i++) {
        const z = a + ((b - a) * i) / 11, at = y + ((up - y) * i) / 11;
        slab(out - 2.2, out - 0.4, at - 0.16, at, z - 0.4, z + 0.4, iron);
      }
    });
    // The last ladder, drawn up out of reach.
    const low = z0 - 3;
    for (const z of [low, low - 1.6]) bar([out - 0.1, 8.2, z], [out - 0.1, 14, z], 0.13, iron);
    for (let y = 8.6; y < 14; y += 0.9) bar([out - 0.1, y, low], [out - 0.1, y, low - 1.6], 0.08, iron);
  }
}
