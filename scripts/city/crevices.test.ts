// No ground where one gets stuck: from every free spot a thumb held some way takes him off, (The things that stand about are only known to the built
// scene; these are the streets' own walls and posts. Planters in the dead ends between things: street-front.ts.)
import { describe, expect, it } from "vitest";
import { FIELD_GROUND } from "./football-map";
import { GYM_ST, HOOPS_ST } from "./hoops-walk";
import { free, press, pressing, STREET, walk, type Ground } from "./walk-map";

/** The spots from which no thumb, held any of eight ways, gets him 8 ft. */
function stuck(g: Ground, cell = 1.5): string[] {
  const out: string[] = [];
  for (let x = g.bounds.x0 + 1; x < g.bounds.x1 - 1; x += cell)
    for (let z = g.bounds.z0 + 1; z < g.bounds.z1 - 1; z += cell) {
      if (!free(x, z, [], g)) continue;
      let best = 0;
      for (let n = 0; n < 8 && best < 8; n++) {
        const k = pressing();
        let [a, b] = [x, z];
        for (let i = 0; i < 60 && best < 8; i++) {
          [a, b] = press(k, a, b, (n * Math.PI) / 4, 9, 0.05, (px, pz, dx, dz, keep) => walk(px, pz, dx, dz, [], keep, g));
          best = Math.max(best, Math.hypot(a - x, b - z));
        }
      }
      if (best < 8) out.push(`${x.toFixed(1)},${z.toFixed(1)}`);
    }
  return out;
}

describe("nowhere to get stuck", () => {
  for (const [name, g] of [["Coral", STREET], ["Hoops", HOOPS_ST], ["Gym Street", GYM_ST], ["the Field", FIELD_GROUND]] as const) {
    it(`${name}: from every free spot he gets away`, () => expect(stuck(g)).toEqual([]), 60_000);
  }
});
