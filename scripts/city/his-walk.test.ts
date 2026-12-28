import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { goesOut } from "./drip-shop";
import { DEEP, HOME_IN, groundOf, tappedSpot } from "./his-walk";
import { free, walk } from "./walk-map";

describe("YOUR PLACE walked in", () => {
  const ground = groundOf({ bounds: { x0: -7.65, x1: 7.65, z0: -6.4, z1: 6.4 }, boxes: [{ x0: 7, x1: 8.25, z0: -4.5, z1: 2.5 }] });
  it("lets him come in, is stopped by its furniture, and is left by the door", () => {
    expect(free(HOME_IN[0], HOME_IN[1], [], ground)).toBe(true);
    expect(free(7.6, -8, [], ground)).toBe(false);
    const [x, z] = walk(0, -1.4, 0, 1.6, [], { side: 0 }, ground);
    expect(goesOut(x, z, 0, true)).toBe(true);
  });
  it("finds the thing a tap points at, and nothing beside it", () => {
    const window_ = { x: 5, y: 5.4, z: -4.6 }, from = new THREE.Vector3(0, 9.4, DEEP + 12.6);
    const ray = (to: [number, number, number]) => new THREE.Ray(from, new THREE.Vector3(...to).sub(from).normalize());
    expect(tappedSpot(ray([5, 5.4, -7]), [window_])).toBe(window_);
    expect(tappedSpot(ray([0, 5.4, -7]), [window_])).toBeNull();
  });
});
