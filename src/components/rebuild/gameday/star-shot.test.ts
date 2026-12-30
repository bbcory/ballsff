import { describe, expect, it } from "vitest";
import { starShot } from "./play-field";

/** Where the camera stands for a shot, in field yards (stage3d.ts). */
const lens = (s: ReturnType<typeof starShot>) => ({ x: s.fx + Math.sin(s.orbit!) * s.back, y: s.fy - Math.cos(s.orbit!) * s.back });
const him = { x: 15, y: 0, role: "WR" };

describe("the close-up as a takeover comes on", () => {
  it("stands farther off and looks higher in a sideways picture, so arms up are in it", () => {
    const [wide, tall] = [starShot(him, false, true, true), starShot(him, false, true, false)];
    expect(wide.back).toBeGreaterThan(tall.back);
    expect(wide.lookUp!).toBeGreaterThan(tall.lookUp!);
  });
  it("goes round him when a teammate would show beside him, and does not change as it creeps in", () => {
    const clear = starShot(him, false, false, true);
    const a = lens(clear);
    // (A man past him, a little to one side of the first choice's line of sight.)
    const [dx, dy] = [(him.x - a.x) / clear.back, (him.y - a.y) / clear.back];
    const mate = { x: him.x + dx * 2 + dy * 1.6, y: him.y + dy * 2 - dx * 1.6 };
    const moved = starShot(him, false, false, true, [mate]);
    expect(moved.orbit).not.toBe(clear.orbit);
    expect(starShot(him, false, true, true, [mate]).orbit).toBe(moved.orbit);
    expect([moved.fx, moved.fy]).toEqual([him.x, him.y]);
  });
});
