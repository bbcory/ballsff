import { describe, expect, it } from "vitest";
import { leanOn, POST_GAP } from "./post-contact";

const rim = { x: 0, z: -1 };
const after = (held: { x: number; z: number }, other: { x: number; z: number }) => {
  const by = leanOn(held, other, rim)!;
  return Math.hypot(other.x + by.x - held.x, other.z + by.z - held.z);
};

describe("two bodies leaning on each other", () => {
  it("draws the second man back to chest, whether the game has him inside the first or a step off", () => {
    for (const other of [{ x: 0.3, z: 0.4 }, { x: 3, z: 1 }, { x: -1.9, z: 0 }]) expect(after({ x: 0, z: 0 }, other)).toBeCloseTo(POST_GAP);
  });
  it("has a side to go to when they are in one spot", () => {
    expect(after({ x: 2, z: 3 }, { x: 2, z: 3 })).toBeCloseTo(POST_GAP);
  });
  it("leaves a man who is nowhere near", () => {
    expect(leanOn({ x: 0, z: 0 }, { x: 8, z: 0 }, rim)).toBeNull();
  });
});
