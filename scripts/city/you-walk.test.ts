import { describe, expect, it } from "vitest";
import { backOf, brakes, camOf, dragged, LOOK, quicken, turned, type Seat } from "./you-walk";
import { CAM, paceOf, STICK } from "./walk-map";

const open: Seat = { hold: (x, z) => [x, z], tall: () => false, posts: [] };
describe("walking the City", () => {
  it("walks for a small push and runs from half way", () => {
    expect(paceOf(0)).toBe(0);
    expect(paceOf(0.3)).toBeLessThanOrEqual(STICK.walk);
    expect(paceOf(0.5)).toBe(STICK.run);
    expect(paceOf(1)).toBe(17);
  });
  it("is at full speed in a quarter of a second and stands in a fifth", () => {
    let v = 0;
    for (let i = 0; i < 15; i++) v = quicken(v, 17, 1 / 60);
    expect(v).toBeCloseTo(17, 5);
    for (let i = 0; i < 12; i++) v = quicken(v, 0, 1 / 60);
    expect(v).toBeCloseTo(0, 5);
  });
  it("turns like a person, and brakes before going back at a run", () => {
    expect(turned(0, Math.PI / 2, 17, 1 / 60)).toBeCloseTo(11 / 60, 5);
    expect(turned(0, Math.PI / 2, 6, 1 / 60)).toBeCloseTo(7 / 60, 5);
    expect([brakes(Math.PI, 17), brakes(Math.PI, 6), brakes(1, 17)]).toEqual([true, false, false]);
  });
  it("turns the camera only by the right thumb, and not past its pitch", () => {
    const [yaw, pitch] = dragged(Math.PI, 0, 60, 1000);
    expect(yaw).toBeCloseTo(Math.PI - Math.PI / 4, 5);
    expect(pitch).toBe(LOOK.high);
    expect(dragged(0, 0, 0, -1000)[1]).toBe(LOOK.low);
  });
  it("stands behind him whichever way it looks, and comes nearer at a wall without turning", () => {
    for (let yaw = 0; yaw < 6.3; yaw += 0.5) {
      const c = camOf(0, 0, 0, yaw, 0, CAM.back, open);
      expect(Math.sin(yaw) * -c.from[0] + Math.cos(yaw) * -c.from[2]).toBeCloseTo(CAM.back, 5);
    }
    // A wall behind it: it slides along the wall, never nearer than all of him fits, and the picture still has him in it.
    const wall: Seat = { ...open, hold: (x, z) => [Math.max(-8, x), z] };
    const c = camOf(0, 0, 0, Math.PI / 2, 0, backOf(0, 0, Math.PI / 2, wall), wall);
    expect(c.from[0]).toBeGreaterThanOrEqual(-8);
    expect(Math.hypot(c.from[0], c.from[2])).toBeGreaterThanOrEqual(10.9);
    expect(Math.abs(Math.atan2(-c.from[0], -c.from[2]) - c.seen)).toBeLessThan(0.1);
  });
  it("has his feet in the picture, near or far", () => {
    for (const back of [CAM.back, 15, 12.5]) {
      const c = camOf(0, 0, 0, Math.PI, 0, back, open);
      const look = Math.atan2(c.from[1] - c.to[1], Math.hypot(c.to[0] - c.from[0], c.to[2] - c.from[2]));
      const feet = Math.atan2(c.from[1], c.from[2]);
      expect((feet - look) * (180 / Math.PI)).toBeLessThan(19);
    }
  });
  it("goes up, not in, when a wall will not have it behind him", () => {
    const wall: Seat = { ...open, hold: (x, z) => [x, Math.min(3, z)] };
    const c = camOf(0, 0, 0, Math.PI, 0, backOf(0, 0, Math.PI, wall), wall);
    expect(c.from[2]).toBeLessThanOrEqual(3);
    expect(Math.hypot(c.from[0], c.from[1] - 3.3, c.from[2])).toBeGreaterThanOrEqual(10.9);
  });
  it("never leaves somebody at the lens", () => {
    const c = camOf(0, 0, 0, Math.PI, 0, CAM.back, open).from;
    const who = [{ name: "somebody", x: c[0] + 2, z: c[2], r: 0.9 }];
    const back = backOf(0, 0, Math.PI, open, who);
    const lens = camOf(0, 0, 0, Math.PI, 0, back, open).from;
    expect(Math.hypot(who[0]!.x - lens[0], who[0]!.z - lens[2]) - 0.9).toBeGreaterThanOrEqual(3);
  });
  it("comes in front of somebody who stands between", () => {
    expect(backOf(0, 0, Math.PI, open)).toBe(CAM.back);
    expect(backOf(0, 0, Math.PI, open, [{ name: "somebody", x: 1.6, z: 9, r: 0.9 }])).toBeGreaterThanOrEqual(12.5);
  });
});
