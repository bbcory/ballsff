import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { goesOut } from "./drip-shop";
import { AT, HOME_GROUND, HOME_IN, STANDS, tappedThing } from "./his-walk";
import { free, walk } from "./walk-map";

describe("YOUR PLACE walked in", () => {
  it("lets him come in, stand by each piece and leave by the door", () => {
    expect(free(HOME_IN[0], HOME_IN[1], [], HOME_GROUND)).toBe(true);
    for (const [x] of AT) expect(free(x, -11, [], HOME_GROUND)).toBe(true);
    const [x, z] = walk(0, -1.4, 0, 1.6, [], { side: 0 }, HOME_GROUND);
    expect(goesOut(x, z, 0, true)).toBe(true);
  });
  it("has two places for a second person, clear of everything", () => {
    for (const [x, z] of STANDS) expect(free(x, z, [], HOME_GROUND)).toBe(true);
  });
  it("finds the thing a tap points at, and nothing beside it", () => {
    const piece = { things: [{ x: 0, y: 2, w: 2, h: 2, says: ["Cup", "1"] as [string, string] }] };
    const from = new THREE.Vector3(0, 8, 10), ray = (to: [number, number, number]) => new THREE.Ray(from, new THREE.Vector3(...to).sub(from).normalize());
    expect(tappedThing(ray([0, 2, -13]), [piece], [{ x: 0, y: 0, z: -13.8 }])?.says[0]).toBe("Cup");
    expect(tappedThing(ray([4, 2, -13]), [piece], [{ x: 0, y: 0, z: -13.8 }])).toBeNull();
  });
});
