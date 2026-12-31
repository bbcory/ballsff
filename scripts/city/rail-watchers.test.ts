// Those who stand along the sea rail (hoops-scene.ts) and the rail behind them leave no spot one can get to and not walk out of.
import { readFileSync } from "node:fs";
import { expect, it } from "vitest";
import { GYM_ST, walksOn } from "./hoops-walk";
import { press, pressing, type Post } from "./walk-map";

const AT = [-22, -17, -13, 10, 14.6, 19, 24, 29];
const WATCHERS: Post[] = AT.map((x) => ({ name: "watcher", x, z: -141.4, r: 1.25 }));

it("from every free spot at the sea rail one can walk away", () => {
  expect(readFileSync("scripts/city/hoops-scene.ts", "utf8")).toContain(`[${AT.join(", ")}].map((x, i) => who(x, 0.5, -141.4,`);
  const w = walksOn(GYM_ST), step = (x: number, z: number, dx: number, dz: number, keep: { side: number; clear?: number }) => w.walk(x, z, dx, dz, WATCHERS, keep);
  const bad: string[] = [];
  let tried = 0;
  for (let x = -23; x <= 27; x += 0.2)
    for (let z = -141.85; z <= -139; z += 0.15) {
      if (!w.free(x, z, WATCHERS)) continue;
      tried++;
      const far = [0, Math.PI / 2, -Math.PI / 2, 0.7, -0.7].some((way) => {
        let [px, pz] = [x, z];
        const k = pressing();
        for (let i = 0; i < 90; i++) {
          [px, pz] = press(k, px, pz, way, 17, 1 / 30, step);
          if (Math.hypot(px - x, pz - z) > 6) return true;
        }
        return false;
      });
      if (!far) bad.push(`${x.toFixed(1)},${z.toFixed(2)}`);
    }
  expect(tried).toBeGreaterThan(100);
  expect(bad.slice(0, 8), `${bad.length} of ${tried}`).toEqual([]);
});
