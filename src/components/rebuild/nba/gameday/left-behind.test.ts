import { describe, expect, test } from "vitest";
import { allOfIt, leftBehind, type Point } from "./left-behind";

const TAN = 0.215;
const down = (from: Point, to: Point) => Math.atan2(from.y - to.y, from.z - to.z);
const cam = { y: 29, z: 96 };
const look = { y: 4.5, z: 30 };
const rim = { y: 12.4, z: 5 };
const ball = { y: 4, z: 16 };

describe("left far behind the play", () => {
  test("up with the play: nothing changes", () =>
    expect(leftBehind({ y: 20, z: 72 }, look, { y: 0, z: 26 }, TAN)).toBe(0));
  test("far behind: he, the ball and the basket are all in, from inside the building", () => {
    const feet = { y: 0, z: 88 };
    expect(leftBehind(cam, look, feet, TAN)).toBe(1);
    const to = allOfIt(cam, feet, [{ y: 6.9, z: 88 }, ball, rim], 24);
    const half = (to.fov * Math.PI) / 360;
    const axis = down(to.at, to.look);
    for (const p of [feet, { y: 6.9, z: 88 }, ball, rim])
      expect(Math.abs(down(to.at, p) - axis)).toBeLessThan(half);
    expect(to.at.z).toBeLessThanOrEqual(116);
    expect(to.fov).toBeLessThan(70);
  });
  test("it starts from nothing, with no jump", () => {
    const edge = down(cam, look) + Math.atan(0.8 * TAN);
    const feet = (angle: number) => ({ y: 0, z: cam.z - cam.y / Math.tan(angle) });
    expect(leftBehind(cam, look, feet(edge - 0.001), TAN)).toBe(0);
    expect(leftBehind(cam, look, feet(edge + 0.001), TAN)).toBeLessThan(0.01);
  });
});
