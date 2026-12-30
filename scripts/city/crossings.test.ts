import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import * as THREE from "three";
import { comesOut, LONG, MEET, waiter, waitSays } from "./town";
import { SEAT } from "./walk-map";
import { backOf, camOf } from "./you-walk";

const src = (f: string) => readFileSync(new URL(f, import.meta.url), "utf8");

describe("every crossing waits for the street beyond (town.ts waiter)", () => {
  it("lets him over at once when the street stands, and holds him while it does not", () => {
    const at = waiter();
    expect(at(true, 0)).toBe("over");
    expect(at(false, 100)).toBe("wait");
    expect(at(false, 2000)).toBe("wait");
    expect(at(true, 2016)).toBe("over");
  });
  it("after long, or a street that failed, says he can turn back; having gone, the clock begins again", () => {
    const at = waiter();
    for (let t = 0; t < LONG; t += 500) expect(at(false, t)).toBe("wait");
    expect(at(false, LONG)).toBe("long");
    expect(at(false, LONG + 5000)).toBe("wait");
    expect(waitSays("coral", "wait")).toBe("CORAL STREET · one moment");
    expect(waitSays("gym", "long")).toBe("GYM STREET · not ready yet, you can turn back");
    expect(waitSays("street", "wait")).toBe("HOOPS STREET · one moment");
  });
  // (The walking itself needs a browser: here, that each crossing asks the one rule before it goes over.)
  for (const [name, file, asks, goes] of [
    ["Coral to Hoops or Football", "./corner.ts", /atEnd\(!!town\.come\[beyond\] && town\.there\[beyond\]\?\.\(\) !== false/, /town\.cross\(over,/],
    ["Football to Coral", "./football.ts", /atEnd\(town\.there\.coral\?\.\(\) !== false/, /town\.cross\("coral"/],
    ["Hoops to Coral", "./hoops.ts", /atEnd\(town\.there\.coral\?\.\(\) !== false/, /else leave\(\);/],
    ["Hoops to Gym and Gym to Hoops", "./hoops.ts", /atCorner\(next\?\.id === out\.to && !building/, /if \(how === "over"\) corner\(out\);/],
  ] as const)
    it(name, () => {
      const s = src(file);
      expect(s).toMatch(asks);
      expect(s).toMatch(goes);
      expect(s.search(asks)).toBeLessThan(s.search(goes));
    });
  it("a street that failed to be built is let go and tried again later", () => {
    const s = src("./hoops.ts");
    expect(s.match(/finally \{\s*building = null;/g)).toHaveLength(2);
    expect(s.match(/performance\.now\(\) - failed < 3000/g)).toHaveLength(2);
  });
});

describe("arriving on Coral Street, no post of the arch stands in the picture (town.ts comesOut)", () => {
  for (const [w, h] of [[375, 667], [390, 844], [430, 932]] as const)
    it(`${w} by ${h}`, () => {
      for (const from of ["hoops", "field"] as const)
        for (let out = -24; out <= 26; out += 0.5) {
          const x = comesOut(from, "coral", out), z = MEET.coral.into, shape = w / h;
          const c = camOf(x, 0, z, Math.PI, 0.13, backOf(x, z, Math.PI, SEAT, [], shape), SEAT, shape);
          const cam = new THREE.PerspectiveCamera(62, shape, 0.5, 9000);
          cam.position.set(...c.from);
          cam.lookAt(...c.to);
          cam.updateMatrixWorld();
          // The posts' feet (ends.ts): 10.5 to 12.9 either side, from z 32 to 34.
          for (const s of [-1, 1])
            for (const [px, pz] of [[10.5, 32], [10.5, 34], [12.9, 32], [12.9, 34]] as const) {
              const seen = new THREE.Vector3(s * px, c.from[1] - 1, pz);
              if (seen.clone().applyMatrix4(cam.matrixWorldInverse).z < -0.5) expect(Math.abs(seen.project(cam).x), `from ${from}, ${out}`).toBeGreaterThan(1);
            }
        }
    });
});
